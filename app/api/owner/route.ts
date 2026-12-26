import { checkLockout, clientIp, isAdmin, recordFailure, recordSuccess, setSessionCookie, unauthorized } from '@/lib/server/auth';
import { isConfigured, json, notConfigured, readJson } from '@/lib/server/http';
import { clearOwnerCookie, isOwner, ownerOnly, setOwnerCookie } from '@/lib/server/owner';
import { readHash, saveSecret, secretMatches } from '@/lib/server/secret';
import { teacherError } from '@/lib/server/teachers';

export const dynamic = 'force-dynamic';

/** GET: has the private code been entered on this device? */
export async function GET() {
  if (!isConfigured()) return notConfigured();
  try {
    return json({ owner: await isOwner() });
  } catch (e) {
    return teacherError(e);
  }
}

/** POST { code } to unlock this device, or (already unlocked) { newCode } to change the private code
 *  or { adminCode } to change the general admin code. */
export async function POST(req: Request) {
  if (!isConfigured()) return notConfigured();
  if (!(await isAdmin())) return unauthorized();
  const ip = `owner:${clientIp(req)}`;
  const wait = checkLockout(ip);
  if (wait > 0) return json({ error: `יותר מדי ניסיונות. נסו שוב בעוד ${wait} שניות` }, 429);
  try {
    const b = await readJson(req, 2000);
    if (typeof b.newCode === 'string') {
      if (!(await isOwner())) return ownerOnly();
      const code = b.newCode.trim();
      if (code.length < 6 || code.length > 100) return json({ error: 'הקוד צריך להכיל לפחות 6 תווים' }, 400);
      const res = json({ owner: true });
      setOwnerCookie(res, await saveSecret('calendar_owner_code', code));
      return res;
    }
    if (typeof b.adminCode === 'string') {
      if (!(await isOwner())) return ownerOnly();
      if (!/^\d{4}$/.test(b.adminCode)) return json({ error: 'קוד הניהול צריך להיות בדיוק 4 ספרות' }, 400);
      await saveSecret('calendar_admin_code', b.adminCode);
      const res = json({ owner: true });
      await setSessionCookie(res); // everyone else is signed out; this device stays in
      return res;
    }
    const hash = await readHash('calendar_owner_code');
    // Never let the first visitor choose the code: it is set directly in the database.
    if (!hash) return json({ error: 'הקוד הפרטי עדיין לא הוגדר ב-Supabase' }, 503);
    if (!secretMatches(hash, String(b.code ?? '').trim())) {
      recordFailure(ip);
      return json({ error: 'הקוד שגוי' }, 401);
    }
    recordSuccess(ip);
    const res = json({ owner: true });
    setOwnerCookie(res, hash);
    return res;
  } catch (e) {
    return teacherError(e);
  }
}

/** DELETE: lock this device again. */
export async function DELETE() {
  const res = json({ owner: false });
  clearOwnerCookie(res);
  return res;
}
