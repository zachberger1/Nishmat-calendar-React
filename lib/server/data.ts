import 'server-only';
import { db } from './supabase';
import { hebrewDateLabel, isHiddenDay } from '../hebrew';
import { DEFAULT_EMPTY_CELLS, DEFAULT_SLIDESHOW, mergeTheme, normalizeCategory, CATEGORIES } from '../theme';
import type { CalendarEvent, CalendarState, SettingKey, Slide } from '../types';
import { SETTING_KEYS } from '../types';

interface EventRow {
  id: string;
  category: string;
  title: string;
  start_date: string;
  end_date: string;
  hebrew_date_label: string;
  time_of_day: string;
  target_class: string;
  sort_order: number | null;
  is_important: boolean;
  teachers_only?: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function rowToEvent(r: EventRow): CalendarEvent {
  const e: CalendarEvent = {
    id: r.id,
    category: r.category,
    title: r.title,
    startDate: r.start_date,
    endDate: r.end_date,
    hebrewDateLabel: r.hebrew_date_label,
    timeOfDay: r.time_of_day,
    targetClass: r.target_class,
  };
  if (typeof r.sort_order === 'number') e.sortOrder = r.sort_order;
  if (r.is_important) e.isImportant = true;
  if (r.teachers_only) e.teachersOnly = true;
  return e;
}

function validDate(s: unknown): s is string {
  if (typeof s !== 'string' || !ISO.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Validate and normalise an event coming from the browser. Returns null when unusable. */
export function cleanEvent(raw: unknown): EventRow | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  const id = String(e.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const title = String(e.title ?? '').trim().slice(0, 300);
  const start = String(e.startDate ?? '').slice(0, 10);
  let end = String(e.endDate ?? start).slice(0, 10);
  if (!id || !title || !validDate(start) || isHiddenDay(title)) return null;
  if (!validDate(end) || end < start) end = start;
  const cat = String(e.category ?? '');
  const category = (CATEGORIES as readonly string[]).includes(cat) ? cat : normalizeCategory(cat);
  const sort = typeof e.sortOrder === 'number' && Number.isFinite(e.sortOrder) ? e.sortOrder : null;
  return {
    id,
    category,
    title,
    start_date: start,
    end_date: end,
    hebrew_date_label: hebrewDateLabel(start).slice(0, 60),
    time_of_day: (String(e.timeOfDay ?? '').trim() || 'כל היום').slice(0, 60),
    target_class: (String(e.targetClass ?? '').trim() || 'כלל הישיבה').slice(0, 120),
    sort_order: sort,
    is_important: !!e.isImportant,
  };
}

const SLIDE_TYPES = ['image', 'video', 'website', 'live_calendar', 'custom_slide'];

export function cleanSlide(raw: unknown): { id: string; sort_order: number; data: Slide } | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const id = String(s.id ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const type = String(s.type ?? '');
  if (!id || !SLIDE_TYPES.includes(type)) return null;
  const json = JSON.stringify(s);
  if (json.length > 2_000_000) return null; // keep big media in Storage, not in the row
  const sort = typeof s.sortOrder === 'number' && Number.isFinite(s.sortOrder) ? s.sortOrder : 0;
  return { id, sort_order: sort, data: { ...(s as unknown as Slide), id, sortOrder: sort } };
}

/** Teacher-only events are left out unless asked for, so nothing meant for students can include them by accident. */
export async function readState(forTeachers = false): Promise<CalendarState> {
  const sb = db();
  const [ev, sl, st, rv] = await Promise.all([
    sb.from('calendar_events').select('*').order('start_date').order('sort_order', { nullsFirst: true }).limit(5000),
    sb.from('calendar_slides').select('id, sort_order, data').order('sort_order').limit(500),
    sb.from('calendar_settings').select('key, value'),
    sb.from('calendar_revision').select('revision, updated_at').eq('id', 1).maybeSingle(),
  ]);
  for (const r of [ev, sl, st, rv]) if (r.error) throw new Error(r.error.message);
  const settings = Object.fromEntries((st.data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  return {
    events: (ev.data as EventRow[]).filter((r) => forTeachers || !r.teachers_only).map(rowToEvent),
    slides: (sl.data ?? []).map((r: { id: string; sort_order: number; data: Slide }) => ({ ...r.data, id: r.id, sortOrder: r.sort_order })),
    tickerMessage: typeof settings.tickerMessage === 'string' ? settings.tickerMessage : '',
    themeSettings: mergeTheme(settings.themeSettings),
    emptyCellsConfig: { ...DEFAULT_EMPTY_CELLS, ...((settings.emptyCellsConfig as object) || {}) },
    perSlotOverrides: (settings.perSlotOverrides as CalendarState['perSlotOverrides']) || {},
    slideshowConfig: { ...DEFAULT_SLIDESHOW, ...((settings.slideshowConfig as object) || {}) },
    autoRefreshMinutes: typeof settings.autoRefreshMinutes === 'number' ? settings.autoRefreshMinutes : 2,
    revision: Number(rv.data?.revision ?? 0),
    updatedAt: (rv.data?.updated_at as string) ?? null,
  };
}

export async function readRevision(): Promise<number> {
  const { data, error } = await db().from('calendar_revision').select('revision').eq('id', 1).maybeSingle();
  if (error) throw new Error(error.message);
  return Number(data?.revision ?? 0);
}

export async function upsertEvents(raw: unknown[], teachersOnly = false): Promise<number> {
  const rows = raw.map(cleanEvent).filter((r): r is EventRow => !!r);
  // De-duplicate ids within one request (last one wins).
  const byId = new Map(rows.map((r) => [r.id, r]));
  if (byId.size === 0) return 0;
  const { error } = await db()
    .from('calendar_events')
    .upsert(Array.from(byId.values()).map((r) => ({ ...r, ...(teachersOnly ? { teachers_only: true } : {}), updated_at: new Date().toISOString() })), { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return byId.size;
}

export async function deleteEvents(ids: unknown[]): Promise<number> {
  const list = ids.map((i) => String(i).slice(0, 120)).filter(Boolean);
  if (list.length === 0) return 0;
  const { error, count } = await db().from('calendar_events').delete({ count: 'exact' }).in('id', list);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function upsertSlides(raw: unknown[]): Promise<number> {
  const rows = raw.map(cleanSlide).filter((r): r is NonNullable<ReturnType<typeof cleanSlide>> => !!r);
  if (rows.length === 0) return 0;
  const { error } = await db()
    .from('calendar_slides')
    .upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: 'id' });
  if (error) throw new Error(error.message);
  return rows.length;
}

export async function deleteSlides(ids: unknown[]): Promise<number> {
  const list = ids.map((i) => String(i).slice(0, 120)).filter(Boolean);
  if (list.length === 0) return 0;
  const { error, count } = await db().from('calendar_slides').delete({ count: 'exact' }).in('id', list);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

const OBJECT_KEYS: SettingKey[] = ['themeSettings', 'emptyCellsConfig', 'perSlotOverrides', 'slideshowConfig'];

/**
 * Patch one setting. Object settings are merged key-by-key on the database,
 * so two admins changing different fields at the same time both keep their change.
 * Use replace=true to overwrite the whole value (e.g. removing a per-slot override).
 */
export async function patchSetting(key: string, value: unknown, replace = false): Promise<unknown> {
  if (!(SETTING_KEYS as readonly string[]).includes(key)) throw new Error(`Unknown setting: ${key}`);
  const k = key as SettingKey;
  let v: unknown = value;
  if (k === 'tickerMessage') v = String(value ?? '').slice(0, 4000);
  else if (k === 'autoRefreshMinutes') v = Math.min(120, Math.max(0, Math.round(Number(value) || 0)));
  else if (OBJECT_KEYS.includes(k)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${key} must be an object`);
    if (JSON.stringify(value).length > 1_500_000) throw new Error(`${key} is too large`);
  }
  const { data, error } = await db().rpc('calendar_patch_setting', {
    p_key: k,
    p_value: v,
    p_merge: OBJECT_KEYS.includes(k) && !replace,
  });
  if (error) throw new Error(error.message);
  return data;
}
