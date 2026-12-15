import { NextResponse } from 'next/server';
import {
  checkLockout, clearSessionCookie, isAdmin, pinMatches, recordFailure, recordSuccess, setSessionCookie,
} from '@/lib/server/auth';
import { NO_STORE, readJson } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

/** GET: is this browser unlocked? */
export async function GET() {
  return NextResponse.json({ admin: await isAdmin() }, { headers: NO_STORE });
}

/** POST { pin }: check the shared admin code and set the session cookie. */
export async function POST(req: Request) {
  const ip = clientIp(req);
  const wait = checkLockout(ip);
  if (wait > 0) return NextResponse.json({ ok: false, lockSeconds: wait }, { status: 429, headers: NO_STORE });
  let pin = '';
  try {
    pin = String((await readJson(req, 2000)).pin ?? '');
  } catch {
    /* empty */
  }
  if (!pinMatches(pin)) {
    const r = recordFailure(ip);
    return NextResponse.json({ ok: false, remaining: r.remaining, lockSeconds: r.lockSeconds }, { status: 401, headers: NO_STORE });
  }
  recordSuccess(ip);
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  setSessionCookie(res);
  return res;
}

/** DELETE: lock admin mode on this browser. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  clearSessionCookie(res);
  return res;
}
