import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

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

export function pinMatches(input: string): boolean {
  const a = Buffer.from(normalizeDigits(input));
  const b = Buffer.from(normalizeDigits(adminPin()));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Tokens include a fingerprint of the PIN, so changing ADMIN_PIN logs everyone out. */
function pinTag(): string {
  return sign(`pin:${adminPin()}`).slice(0, 12);
}

export function createSessionToken(): string {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const payload = `${exp}.${pinTag()}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [exp, tag, sig] = parts;
  const expected = sign(`${exp}.${tag}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  if (tag !== pinTag()) return false;
  return Number(exp) > Date.now();
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export function setSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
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
