import { isConfigured, json, notConfigured, readJson } from '@/lib/server/http';
import { isOwner, ownerOnly } from '@/lib/server/owner';
import { deleteTeacherEvent, hasPassword, listTeacherEvents, listTeachers, setPassword, setRevoked, teacherError } from '@/lib/server/teachers';

export const dynamic = 'force-dynamic';

const overview = async () => {
  const [teachers, ready, events] = await Promise.all([listTeachers(), hasPassword(), listTeacherEvents()]);
  return json({ teachers, hasPassword: ready, events });
};

/** GET (private code): everyone who can add events, and the teacher-only events. */
export async function GET() {
  if (!isConfigured()) return notConfigured();
  try {
    if (!(await isOwner())) return ownerOnly();
    return await overview();
  } catch (e) {
    return teacherError(e);
  }
}

/** POST (private code) { password }, { id, revoked } or { deleteEvent } */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  try {
    if (!(await isOwner())) return ownerOnly();
    const b = await readJson(req, 2000);
    if (typeof b.password === 'string') {
      const password = b.password.trim();
      if (password.length < 6 || password.length > 100) return json({ error: 'הסיסמה צריכה להכיל לפחות 6 תווים' }, 400);
      await setPassword(password);
    } else if (typeof b.id === 'string' && /^[0-9a-f-]{36}$/.test(b.id) && typeof b.revoked === 'boolean') {
      await setRevoked(b.id, b.revoked);
    } else if (typeof b.deleteEvent === 'string') {
      await deleteTeacherEvent(b.deleteEvent);
    } else return json({ error: 'בקשה לא תקינה' }, 400);
    return await overview();
  } catch (e) {
    return teacherError(e);
  }
}
