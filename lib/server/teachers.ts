import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import type { TeacherInfo } from '../types';
import { signPayload } from './auth';
import { json, serverError } from './http';
import { readHash, sameText, saveSecret, secretMatches } from './secret';
import { db } from './supabase';

const COOKIE = 'nishmat_teacher';
const DAYS = 365;
const PEOPLE = 'calendar_teachers';
const PASSWORD = 'calendar_teacher_password' as const;

interface Row {
  id: string;
  name: string;
  created_at: string;
  last_event_at: string | null;
  events_added: number;
  sign_ins: number;
  revoked: boolean;
}

export const cleanName = (raw: unknown) => String(raw ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
/** Same person with different spacing or quote marks is still the same name. */
const nameKey = (name: string) => name.replace(/[\s'"׳״.\-־]/g, '').toLowerCase();
export const validName = (name: string) => name.length >= 2 && nameKey(name).length >= 2;

export const setPassword = (password: string) => saveSecret(PASSWORD, password);
export const hasPassword = async () => !!(await readHash(PASSWORD));
export const passwordMatches = async (input: string) => secretMatches(await readHash(PASSWORD), input);

async function find(column: 'id' | 'name_key', value: string): Promise<Row | null> {
  const { data, error } = await db().from(PEOPLE).select('*').eq(column, value).limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0] as Row) ?? null;
}
async function patch(id: string, values: Partial<Row>): Promise<void> {
  const { error } = await db().from(PEOPLE).update(values).eq('id', id);
  if (error) throw new Error(error.message);
}

/** First sign-in records the name; the same name on another phone joins the same record. Null when access was removed. */
export async function signIn(name: string): Promise<{ id: string; name: string } | null> {
  const key = nameKey(name);
  let row = await find('name_key', key);
  if (!row) {
    const id = randomUUID();
    const { error } = await db().from(PEOPLE).insert([{ id, name, name_key: key }]);
    if (!error) return { id, name };
    row = await find('name_key', key); // signed in twice at the same moment
    if (!row) throw new Error(error.message);
  }
  if (row.revoked) return null;
  await patch(row.id, { sign_ins: row.sign_ins + 1 });
  return { id: row.id, name: row.name };
}

const sign = (id: string, exp: string) => signPayload(`teacher:${id}.${exp}`);
export function setTeacherCookie(res: NextResponse, id: string): void {
  const exp = String(Date.now() + DAYS * 864e5);
  res.cookies.set(COOKIE, `${id}.${exp}.${sign(id, exp)}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: DAYS * 86400 });
}
export function clearTeacherCookie(res: NextResponse): void {
  res.cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}
/** The signed-in teacher, checked against the list every time so removing someone works at once. */
export async function currentTeacher(): Promise<Row | null> {
  const [id, exp, sig, extra] = ((await cookies()).get(COOKIE)?.value || '').split('.');
  if (!id || !exp || !sig || extra !== undefined || !(Number(exp) > Date.now())) return null;
  if (!sameText(sig, sign(id, exp))) return null;
  const row = await find('id', id);
  return row && !row.revoked ? row : null;
}
export const countEvent = (t: Row) => patch(t.id, { events_added: t.events_added + 1, last_event_at: new Date().toISOString() });

export async function listTeachers(): Promise<TeacherInfo[]> {
  const { data, error } = await db().from(PEOPLE).select('*').order('created_at', { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  return (data as Row[]).map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, lastEventAt: r.last_event_at, eventsAdded: r.events_added, signIns: r.sign_ins, revoked: r.revoked }));
}
export const setRevoked = (id: string, revoked: boolean) => patch(id, { revoked });

export interface TeacherEvent {
  id: string;
  title: string;
  startDate: string;
  targetClass: string;
}
/** Teacher-only events, newest date first: the student board can't show them, so the owner manages them here. */
export async function listTeacherEvents(): Promise<TeacherEvent[]> {
  const { data, error } = await db().from('calendar_events').select('id, title, start_date, target_class, teachers_only').eq('teachers_only', true).order('start_date', { ascending: false }).limit(1000);
  if (error) throw new Error(error.message);
  return (data as { id: string; title: string; start_date: string; target_class: string }[]).map((r) => ({ id: r.id, title: r.title, startDate: r.start_date, targetClass: r.target_class }));
}
export async function deleteTeacherEvent(id: string): Promise<void> {
  const { error } = await db().from('calendar_events').delete().eq('id', id).eq('teachers_only', true);
  if (error) throw new Error(error.message);
}

/** Until the SQL files have been run, say so instead of a general server error. */
export function teacherError(e: unknown): NextResponse {
  if (/calendar_teacher|calendar_owner|calendar_admin_code|teachers_only/.test(e instanceof Error ? e.message : '')) return json({ error: 'הוספת אירועים למורים עדיין לא הופעלה', setup: true }, 503);
  return serverError(e);
}
