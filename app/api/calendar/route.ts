import { ALL_GRADES, matchesGrade } from '@/lib/grades';
import { readState } from '@/lib/server/data';
import { isConfigured, json, notConfigured, serverError } from '@/lib/server/http';
import { GRADE_CODES, toIcs } from '@/lib/share';

export const dynamic = 'force-dynamic';

/** GET /api/calendar?grade=a1  -> live calendar feed for one grade (or grade=all)
 *  GET /api/calendar?id=ev_123 -> a single event */
export async function GET(req: Request) {
  if (!isConfigured()) return notConfigured();
  try {
    const q = new URL(req.url).searchParams;
    const id = q.get('id');
    const grade = GRADE_CODES[q.get('grade') || 'all'];
    if (!grade) return json({ error: 'כיתה לא מוכרת' }, 400);
    const s = await readState(true);
    const events = s.events.filter((e) => (id ? e.id === id : matchesGrade(e.targetClass, grade)));
    if (id && !events.length) return json({ error: 'האירוע לא נמצא' }, 404);
    const name = `ישיבת נשמת התורה${grade === ALL_GRADES ? '' : ` – שיעור ${grade}`}`;
    return new Response(toIcs(events, name, s.updatedAt), {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `inline; filename="${id ? 'event' : 'nishmat'}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    return serverError(e);
  }
}
