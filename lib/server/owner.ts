import 'server-only';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { signPayload } from './auth';
import { json } from './http';
import { readHash, sameText } from './secret';

/** The private code above the shared admin code: permissions tab, teacher list, teachers' page button. */
const COOKIE = 'nishmat_owner';
const DAYS = 365;

/** The stored code is part of the signature, so changing the code signs out every other device. */
const sign = (exp: string, hash: string) => signPayload(`owner:${exp}:${hash}`);

export function setOwnerCookie(res: NextResponse, hash: string): void {
  const exp = String(Date.now() + DAYS * 864e5);
  res.cookies.set(COOKIE, `${exp}.${sign(exp, hash)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: DAYS * 86400 });
}
export function clearOwnerCookie(res: NextResponse): void {
  res.cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}
export async function isOwner(): Promise<boolean> {
  const [exp, sig, extra] = ((await cookies()).get(COOKIE)?.value || '').split('.');
  if (!exp || !sig || extra !== undefined || !(Number(exp) > Date.now())) return false;
  const hash = await readHash('calendar_owner_code');
  return !!hash && sameText(sig, sign(exp, hash));
}
export const ownerOnly = () => json({ error: 'נדרש הקוד הפרטי', owner: false }, 401);
