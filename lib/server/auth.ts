import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { readHash, secretMatches } from './secret';

export const SESSION_COOKIE = 'nishmat_admin';
const SESSION_DAYS = 30;

function secret(): string {
  const s = process.env.SESSION_SECRET || '';
  if (s.length >= 16) return s;
  // Fallback keeps local development working; production must set SESSION_SECRET.
  return `dev-only-secret:${process.env.SUPABASE_SERVICE_ROLE_KEY || 'nishmat'}`;
}

export function adminPin(): string {
  return (process.env.ADMIN_PIN || '9999').trim();
}

/** Turn Arabic-Indic / Persian digits into ASCII, drop anything else. */
export function normalizeDigits(s: string): string {
  return String(s || '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

/** Signature for other cookies (teachers); callers add their own prefix. */
export const signPayload = sign;

export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

/** The code changed from the private area (scrambled), or null while ADMIN_PIN is still the one in use. */
async function savedCode(): Promise<string | null> {
  try {
    return await readHash('calendar_admin_code');
  } catch (e) {
    // Only a table that was never created means "not changed yet". Any other failure must not bring the old code back.
    if (/does not exist|Could not find the table/.test(e instanceof Error ? e.message : '')) return null;
    throw e;
  }
}

export async function pinMatches(input: string): Promise<boolean> {
  const saved = await savedCode();
  if (saved) return secretMatches(saved, normalizeDigits(input));
  const a = Buffer.from(normalizeDigits(input));
  const b = Buffer.from(normalizeDigits(adminPin()));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Tokens include a fingerprint of the code, so changing it logs everyone out. */
async function pinTag(): Promise<string> {
  return sign(`pin:${(await savedCode()) ?? adminPin()}`).slice(0, 12);
}

export async function createSessionToken(): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = `${exp}.${await pinTag()}`;
  return `${payload}.${sign(payload)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [exp, tag, sig] = parts;
  const expected = sign(`${exp}.${tag}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  return Number(exp) > Date.now() && tag === (await pinTag());
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(res: NextResponse): Promise<void> {
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: 'נדרשת כניסת מנהל' }, { status: 401 });
}

/** Simple in-memory brute-force guard per IP (5 tries, then 30s lockout). */
const attempts = new Map<string, { count: number; until: number }>();
export function checkLockout(ip: string): number {
  const a = attempts.get(ip);
  if (a && a.until > Date.now()) return Math.ceil((a.until - Date.now()) / 1000);
  return 0;
}
export function recordFailure(ip: string): { remaining: number; lockSeconds: number } {
  const a = attempts.get(ip) ?? { count: 0, until: 0 };
  if (a.until && a.until <= Date.now()) {
    a.count = 0;
    a.until = 0;
  }
  a.count += 1;
  if (a.count >= 5) {
    a.until = Date.now() + 30_000;
    a.count = 0;
    attempts.set(ip, a);
    return { remaining: 0, lockSeconds: 30 };
  }
  attempts.set(ip, a);
  return { remaining: 5 - a.count, lockSeconds: 0 };
}
export function recordSuccess(ip: string): void {
  attempts.delete(ip);
}
