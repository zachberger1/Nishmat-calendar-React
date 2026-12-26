import { checkLockout, clientIp, recordFailure, recordSuccess } from '@/lib/server/auth';
import { isConfigured, json, notConfigured, readJson } from '@/lib/server/http';
import { cleanName, clearTeacherCookie, currentTeacher, hasPassword, passwordMatches, setTeacherCookie, signIn, teacherError, validName } from '@/lib/server/teachers';

export const dynamic = 'force-dynamic';

/** GET: who is signed in on this phone? */
export async function GET() {
  if (!isConfigured()) return notConfigured();
  try {
    return json({ name: (await currentTeacher())?.name ?? null });
  } catch (e) {
    return teacherError(e);
  }
}

/** POST { name, password }: one-time sign-in for adding events. */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  const ip = `teacher:${clientIp(req)}`;
  const wait = checkLockout(ip);
  if (wait > 0) return json({ error: `יותר מדי ניסיונות. נסו שוב בעוד ${wait} שניות` }, 429);
  try {
    const body = await readJson(req, 2000);
    const name = cleanName(body.name);
    if (!validName(name)) return json({ error: 'יש לכתוב שם מלא' }, 400);
    if (!(await hasPassword())) return json({ error: 'עדיין לא נקבעה סיסמה למורים' }, 503);
    if (!(await passwordMatches(String(body.password ?? '').trim()))) {
      recordFailure(ip);
      return json({ error: 'הסיסמה שגויה' }, 401);
    }
    recordSuccess(ip);
    const teacher = await signIn(name);
    if (!teacher) return json({ error: 'הגישה לשם הזה הוסרה' }, 403);
    const res = json({ name: teacher.name });
    setTeacherCookie(res, teacher.id);
    return res;
  } catch (e) {
    return teacherError(e);
  }
}

/** DELETE: sign out on this phone. */
export async function DELETE() {
  const res = json({ ok: true });
  clearTeacherCookie(res);
  return res;
}
