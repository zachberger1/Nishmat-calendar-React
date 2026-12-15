import type { CalendarEvent, SlotOverride } from './types';
import type { EmptyCellsConfig } from './theme';
import { addDaysIso, hebrewDateLabel } from './hebrew';

/** Stable key for a slot (empty padding cell or a day) used by per-slot image overrides. */
export function slotKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'ev_item';
}

const sortOf = (e: CalendarEvent) => (typeof e.sortOrder === 'number' ? e.sortOrder : 0);

/** Map ISO date -> events on that day (multi-day events appear on every day, capped at 65). */
export function groupByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    const start = (e.startDate || '').trim().slice(0, 10);
    const end = (e.endDate || e.startDate || '').trim().slice(0, 10);
    if (!start) continue;
    const [y, m, d] = start.split('-').map(Number);
    const [y2, m2, d2] = end.split('-').map(Number);
    if (!y || !m || !d) continue;
    if (start === end || !y2 || !m2 || !d2) {
      (map.get(start) ?? map.set(start, []).get(start)!).push(e);
      continue;
    }
    const cur = new Date(Date.UTC(y, m - 1, d));
    const last = new Date(Date.UTC(y2, m2 - 1, d2));
    for (let i = 0; cur <= last && i < 65; i++) {
      const k = cur.toISOString().slice(0, 10);
      (map.get(k) ?? map.set(k, []).get(k)!).push(e);
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }
  for (const list of map.values()) list.sort((a, b) => sortOf(a) - sortOf(b));
  return map;
}

export function matchesClass(targetClass: string, selected: string): boolean {
  if (selected === 'הכול') return true;
  if (selected === 'כלל הישיבה') return targetClass.includes('כלל הישיבה');
  return targetClass.includes(selected) || targetClass.includes('כלל הישיבה');
}

export function eventSizing(count: number, titleLen: number, scalePercent: number) {
  let base = 12.5;
  let paddingClass = 'px-1.5 py-1';
  if (count >= 5) {
    base = 9.5;
    paddingClass = 'px-1 py-[1.5px]';
  } else if (count === 4) {
    base = 10.5;
    paddingClass = 'px-1 py-[2px]';
  } else if (count === 3) {
    base = 11.2;
    paddingClass = 'px-1.5 py-[2.5px]';
  } else if (count === 2) {
    base = 12;
    paddingClass = 'px-1.5 py-0.5';
  }
  if (titleLen > 34) base = Math.max(9, base - 1);
  else if (titleLen > 24) base = Math.max(9.5, base - 0.5);
  const fontPx = Math.max(8.5, Math.min(20, Number(((base * scalePercent) / 100).toFixed(1))));
  return { fontPx, badgePx: Math.max(8, Number((fontPx * 0.84).toFixed(1))), paddingClass };
}

export function daysBetween(a: string, b: string): number {
  const [y, m, d] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y, m - 1, d)) / 864e5);
}

export interface SlotImage {
  src: string | null;
  fitMode: 'contain' | 'cover';
  opacity: number; // 0..1
  scale: number; // 1 = 100%
  blend: boolean;
}

/** Image to show in an empty (padding) cell. */
export function emptyCellImage(cfg: EmptyCellsConfig, override: SlotOverride | undefined | null, logo: string): SlotImage {
  let src: string | null = null;
  let fitMode = cfg.fitMode;
  let opacity = cfg.opacityPercent;
  let scale = cfg.scalePercent || 100;
  let blend = cfg.blendLogoBg !== false;
  if (override) {
    if (override.mode === 'blank') src = null;
    else if (override.mode === 'official_logo') src = logo;
    else if (override.mode === 'custom_image' && override.imageDataUrl) src = override.imageDataUrl;
    if (override.mode !== 'blank') {
      fitMode = override.fitMode;
      opacity = override.opacityPercent;
      scale = override.scalePercent;
      blend = override.blendLogoBg !== false;
    }
  } else if (cfg.mode === 'official_logo') src = logo;
  else if (cfg.mode === 'custom_image' && cfg.customImageDataUrl) src = cfg.customImageDataUrl;
  return { src, fitMode, opacity: opacity / 100, scale: scale / 100, blend };
}

/** Background image for a day cell (per-day override, or the global image on empty days). */
export function dayCellImage(
  cfg: EmptyCellsConfig,
  override: SlotOverride | undefined | null,
  logo: string,
  hasEvents: boolean,
  isCenteredParashaShabbat: boolean,
): SlotImage {
  let src: string | null = null;
  let fitMode = cfg.fitMode;
  let opacity = cfg.opacityPercent;
  let scale = cfg.scalePercent || 100;
  let blend = cfg.blendLogoBg !== false;
  if (override) {
    if (override.mode === 'official_logo') src = logo;
    else if (override.mode === 'custom_image' && override.imageDataUrl) src = override.imageDataUrl;
    fitMode = override.fitMode;
    opacity = override.opacityPercent;
    scale = override.scalePercent;
    blend = override.blendLogoBg !== false;
  } else if (cfg.applyGlobalToEmptyDays && !hasEvents && !(isCenteredParashaShabbat && !cfg.showLogoOnEmptyShabbat)) {
    if (cfg.mode === 'official_logo') src = logo;
    else if (cfg.mode === 'custom_image' && cfg.customImageDataUrl) src = cfg.customImageDataUrl;
  }
  return { src, fitMode, opacity: opacity / 100, scale: scale / 100, blend };
}

/** Move an event to another date, keeping its length, and append it at the end of that day. */
export function moveEventToDate(all: CalendarEvent[], id: string, date: string): CalendarEvent[] {
  const ev = all.find((e) => e.id === id);
  if (!ev) return [];
  const len = Math.max(0, daysBetween(ev.startDate, ev.endDate));
  const moved: CalendarEvent = { ...ev, startDate: date, endDate: addDaysIso(date, len), hebrewDateLabel: hebrewDateLabel(date) };
  const others = all.filter((e) => e.id !== id && date >= e.startDate && date <= e.endDate).sort((a, b) => sortOf(a) - sortOf(b));
  return [...others, moved].map((e, i) => ({ ...e, sortOrder: (i + 1) * 10 }));
}

/** Drop an event before/after another event on a date. Returns the changed events. */
export function dropEventRelative(all: CalendarEvent[], id: string, date: string, targetId: string, placement: 'before' | 'after'): CalendarEvent[] {
  const ev = all.find((e) => e.id === id);
  if (!ev) return [];
  const inRange = date >= ev.startDate && date <= ev.endDate;
  if (id === targetId && inRange) return [];
  const len = Math.max(0, daysBetween(ev.startDate, ev.endDate));
  const moved: CalendarEvent = inRange ? { ...ev } : { ...ev, startDate: date, endDate: addDaysIso(date, len), hebrewDateLabel: hebrewDateLabel(date) };
  const list = all.filter((e) => e.id !== id && date >= e.startDate && date <= e.endDate).sort((a, b) => sortOf(a) - sortOf(b));
  const idx = list.findIndex((e) => e.id === targetId);
  if (idx === -1) list.push(moved);
  else list.splice(placement === 'before' ? idx : idx + 1, 0, moved);
  return list.map((e, i) => ({ ...e, sortOrder: (i + 1) * 10 }));
}

/** Swap an event with its neighbour on a date. Returns the changed events. */
export function nudgeEvent(all: CalendarEvent[], visible: CalendarEvent[], date: string, id: string, dir: -1 | 1): CalendarEvent[] {
  const i = visible.findIndex((e) => e.id === id);
  const j = i + dir;
  if (i === -1 || j < 0 || j >= visible.length) return [];
  const list = all.filter((e) => date >= e.startDate && date <= e.endDate).sort((a, b) => sortOf(a) - sortOf(b));
  const a = list.findIndex((e) => e.id === visible[i].id);
  const b = list.findIndex((e) => e.id === visible[j].id);
  if (a === -1 || b === -1) return [];
  [list[a], list[b]] = [list[b], list[a]];
  return list.map((e, k) => ({ ...e, sortOrder: (k + 1) * 10 }));
}
