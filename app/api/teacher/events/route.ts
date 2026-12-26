import { randomUUID } from 'node:crypto';
import { cleanEvent, upsertEvents } from '@/lib/server/data';
import { isConfigured, json, notConfigured, readJson } from '@/lib/server/http';
import { countEvent, currentTeacher, teacherError } from '@/lib/server/teachers';

export const dynamic = 'force-dynamic';

/** POST { title, category, startDate, endDate, timeOfDay, targetClass, forEveryone }: a teacher adds one new event.
 *  Only teachers see it unless forEveryone is true.
 *  The id is always made here, so an existing event can never be overwritten. */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  try {
    const teacher = await currentTeacher();
    if (!teacher) return json({ error: 'יש להיכנס שוב עם שם וסיסמה' }, 401);
    const b = await readJson(req, 10_000);
    const event = {
      id: `tev_${randomUUID()}`,
      title: b.title,
      category: b.category,
      startDate: b.startDate,
      endDate: b.endDate,
      timeOfDay: b.timeOfDay,
      targetClass: b.targetClass,
    };
    if (!cleanEvent(event)) return json({ error: 'יש למלא שם אירוע ותאריך תקין' }, 400);
    await upsertEvents([event], b.forEveryone !== true);
    // The event is saved; a failed counter must not make the teacher add it twice.
    await countEvent(teacher).catch((e) => console.error('[teacher count]', e));
    return json({ ok: true });
  } catch (e) {
    return teacherError(e);
  }
}
