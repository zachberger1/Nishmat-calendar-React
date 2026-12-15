import 'server-only';
import { NextResponse } from 'next/server';
import { isConfigured } from './supabase';

export const NO_STORE = { 'Cache-Control': 'no-store, max-age=0' };

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function notConfigured(): NextResponse {
  return json({ error: 'השרת עדיין לא מחובר ל-Supabase (חסרים משתני סביבה)', configured: false }, 503);
}

export function serverError(err: unknown): NextResponse {
  const msg = err instanceof Error ? err.message : String(err);
  console.error('[api]', msg);
  return json({ error: 'שגיאת שרת', detail: msg.slice(0, 300) }, 500);
}

export async function readJson(req: Request, maxBytes = 3_000_000): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error('הבקשה גדולה מדי');
  if (!text) return {};
  const v = JSON.parse(text);
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

export { isConfigured };
