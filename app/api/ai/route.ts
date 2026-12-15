import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { isAdmin, unauthorized } from '@/lib/server/auth';
import { json, readJson } from '@/lib/server/http';
import { CATEGORIES } from '@/lib/theme';
import { fullHebrewDate } from '@/lib/hebrew';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const EventFields = z.object({
  title: z.string(),
  category: z.enum(CATEGORIES),
  startDate: z.string().describe('YYYY-MM-DD'),
  endDate: z.string().describe('YYYY-MM-DD, same as startDate for one-day events'),
  timeOfDay: z.string().describe('"כל היום", "בוקר", "צהרים", "אחה\\"צ", "ערב" or an exact time like 19:30'),
  targetClass: z.string().describe('"כלל הישיבה", a class name, or several joined with ", "'),
  isImportant: z.boolean(),
});

const Result = z.object({
  reply: z.string().describe('Short Hebrew summary for the admin of what will change'),
  operations: z.array(
    z.object({
      action: z.enum(['add', 'update', 'delete']),
      eventId: z.string().nullable().describe('Existing event id for update/delete, null for add'),
      event: EventFields.nullable().describe('Full new values for add/update, null for delete'),
    }),
  ),
  tickerMessage: z.string().nullable().describe('New ticker text only if the admin asked to change it, else null'),
  warnings: z.array(z.string()),
});

const SYSTEM = `You manage the Hebrew events calendar board of Yeshivat Nishmat HaTorah.
The admin writes in Hebrew (sometimes with a photo, PDF or table of a schedule). The request may only move, change or delete events, or change the ticker - it does not have to add anything. Turn the request into calendar operations.
Rules:
- Use only the categories given in the schema. Dates are Gregorian ISO (YYYY-MM-DD); convert Hebrew dates using the context you are given and the Israeli calendar.
- To change or delete an existing event, use its exact id from the event list. Never invent ids for update/delete.
- Do not add civil, Christian, or Israeli state memorial/independence days - the board deliberately leaves them out.
- When something is ambiguous, make the most sensible choice and mention it in warnings.
- Keep "reply" short (one or two Hebrew sentences).`;

const ImageAttachment = z.object({
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']),
  data: z.string().max(7_000_000),
});

export async function POST(req: Request) {
  if (!(await isAdmin())) return unauthorized();
  if (!process.env.ANTHROPIC_API_KEY) {
    return json({ error: 'עוזר ה-AI לא מוגדר (חסר ANTHROPIC_API_KEY בהגדרות השרת)' }, 503);
  }
  try {
    const body = await readJson(req, 10_000_000);
    const prompt = String(body.prompt ?? '').trim().slice(0, 6000);
    if (!prompt) return json({ error: 'נא לכתוב בקשה' }, 400);
    const events = Array.isArray(body.events) ? body.events.slice(0, 600) : [];
    const today = typeof body.todayIso === 'string' ? body.todayIso.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const selected = typeof body.selectedDateIso === 'string' ? body.selectedDateIso.slice(0, 10) : today;
    const attachments = (Array.isArray(body.attachments) ? body.attachments.slice(0, 4) : [])
      .map((a) => ImageAttachment.safeParse(a))
      .filter((r) => r.success)
      .map((r) => r.data!);

    const compactEvents = events.map((e: Record<string, unknown>) => ({
      id: e.id, title: e.title, category: e.category, startDate: e.startDate, endDate: e.endDate,
      timeOfDay: e.timeOfDay, targetClass: e.targetClass, isImportant: !!e.isImportant,
    }));
    const [y, m, d] = today.split('-').map(Number);
    const context = [
      `Today: ${today} (${fullHebrewDate(new Date(y, m - 1, d))}).`,
      `Date the admin has selected on the board: ${selected}.`,
      body.editingEventId ? `The admin opened this event for editing: ${String(body.editingEventId)}.` : '',
      `Current ticker: ${String(body.tickerMessage ?? '').slice(0, 1000)}`,
      `Existing events (JSON):\n${JSON.stringify(compactEvents)}`,
    ].filter(Boolean).join('\n');

    const content: Anthropic.Beta.BetaContentBlockParam[] = [
      ...attachments.map((a): Anthropic.Beta.BetaContentBlockParam =>
        a.mediaType === 'application/pdf'
          ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: a.data } }
          : { type: 'image', source: { type: 'base64', media_type: a.mediaType, data: a.data } },
      ),
      { type: 'text', text: `${context}\n\nAdmin request:\n${prompt}` },
    ];

    const client = new Anthropic();
    const response = await client.beta.messages.parse({
      model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(Result) },
      system: SYSTEM,
      messages: [{ role: 'user', content }],
    });

    if (response.stop_reason === 'refusal') return json({ error: 'הבקשה נדחתה על ידי מודל ה-AI' }, 422);
    if (response.stop_reason === 'max_tokens') return json({ error: 'הבקשה גדולה מדי - נסו לחלק אותה לכמה בקשות' }, 422);
    const out = response.parsed_output;
    if (!out) return json({ error: 'לא התקבלה תשובה תקינה מה-AI' }, 502);
    return json({ ok: true, ...out });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'יותר מדי בקשות ל-AI, נסו שוב בעוד דקה' }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'מפתח ה-AI אינו תקין' }, 503);
    if (e instanceof Anthropic.APIError) return json({ error: `שגיאת AI (${e.status})` }, 502);
    console.error('[ai]', e);
    return json({ error: 'שגיאה בעיבוד הבקשה' }, 500);
  }
}
