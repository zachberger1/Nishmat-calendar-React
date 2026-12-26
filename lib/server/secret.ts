import 'server-only';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './supabase';

/** A shared password kept in its own one-row table: scrypt with a random salt, never the text itself. */
export type SecretTable = 'calendar_teacher_password' | 'calendar_owner_code' | 'calendar_admin_code';

export async function readHash(table: SecretTable): Promise<string | null> {
  const { data, error } = await db().from(table).select('hash').eq('id', 1).limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0]?.hash as string) ?? null;
}
export async function saveSecret(table: SecretTable, value: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = `${salt.toString('hex')}:${scryptSync(value, salt, 32).toString('hex')}`;
  const { error } = await db().from(table).upsert([{ id: 1, hash, updated_at: new Date().toISOString() }], { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return hash;
}
export function secretMatches(stored: string | null, input: string): boolean {
  const [salt, hash] = (stored || '').split(':');
  if (!salt || !hash) return false;
  return timingSafeEqual(scryptSync(input, Buffer.from(salt, 'hex'), 32), Buffer.from(hash, 'hex'));
}
export function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
