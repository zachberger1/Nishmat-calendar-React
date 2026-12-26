import { ALL_GRADES, GRADES } from './grades';
import { GREG_MONTHS, hebrewDateLabel, isoToDate } from './hebrew';
import type { CalendarEvent } from './types';

const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const TZ = 'Asia/Jerusalem';

/** Plain-letter grade codes, so subscription links survive every calendar app. */
export const GRADE_CODES: Record<string, string> = { all: ALL_GRADES, a1: GRADES[0], a2: GRADES[1], b: GRADES[2], c: GRADES[3], d: GRADES[4] };
export const gradeCode = (grade: string) => Object.keys(GRADE_CODES).find((k) => GRADE_CODES[k] === grade) || 'all';

export const shortDate = (iso: string) => {
  const d = isoToDate(iso);
  return `${d.getDate()} ב${GREG_MONTHS[d.getMonth()]}`;
};
export const dayTitle = (iso: string) => {
  const w = isoToDate(iso).getDay();
  return w === 6 ? 'שבת' : `יום ${WEEKDAYS[w]}`;
};
export const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const lastDay = (e: CalendarEvent) => (e.endDate > e.startDate ? e.endDate : e.startDate);
const isAllDayText = (t: string) => !t || t === 'כל היום';

/* ---------- WhatsApp ---------- */

const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
// WhatsApp uses * for bold, so a * inside a title would break the formatting.
const bold = (t: string) => `*${t.replace(/\*/g, '').replace(/\s+/g, ' ').trim()}*`;

export function eventWhatsapp(e: CalendarEvent): string {
  const end = lastDay(e);
  const date =
    end > e.startDate
      ? `${dayTitle(e.startDate)}, ${hebrewDateLabel(e.startDate)} (${shortDate(e.startDate)}) עד ${dayTitle(end)}, ${hebrewDateLabel(end)} (${shortDate(end)})`
      : `${dayTitle(e.startDate)}, ${hebrewDateLabel(e.startDate)} (${shortDate(e.startDate)})`;
  return whatsappUrl([bold(e.title), `תאריך: ${date}`, `שעה: ${e.timeOfDay || 'כל היום'}`, `עבור: ${e.targetClass || 'כלל הישיבה'}`, ...(e.teachersOnly ? ['למורים בלבד'] : [])].join('\n'));
}

/** The next 7 days, today included. Null when there is nothing to share. */
export function weekWhatsapp(events: CalendarEvent[], today: string, grade: string, pageUrl: string): string | null {
  const until = addDays(today, 6);
  const days = new Map<string, CalendarEvent[]>();
  for (const e of events) {
    if (lastDay(e) < today || e.startDate > until) continue;
    const day = e.startDate < today ? today : e.startDate;
    days.set(day, [...(days.get(day) || []), e]);
  }
  if (!days.size) return null;
  const out = [bold(`ישיבת נשמת התורה – השבוע הקרוב${grade === ALL_GRADES ? '' : ` (שיעור ${grade})`}`)];
  for (const [day, list] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    out.push('', bold(`${dayTitle(day)}, ${hebrewDateLabel(day)} (${shortDate(day)})`));
    for (const e of [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))) {
      const extra = [
        isAllDayText(e.timeOfDay) ? '' : e.timeOfDay,
        e.targetClass && e.targetClass !== 'כלל הישיבה' ? e.targetClass : '',
        lastDay(e) > day ? `עד ${dayTitle(lastDay(e))}, ${shortDate(lastDay(e))}` : '',
      ].filter(Boolean);
      out.push(`• ${e.title.trim()}${extra.length ? ` – ${extra.join(', ')}` : ''}`);
    }
  }
  return whatsappUrl([...out, '', `ללוח המלא: ${pageUrl}`].join('\n'));
}

/* ---------- Calendars ---------- */

/** Only a real clock time makes a timed event. "ערב" or "בוקר" stay all-day, with the word in the title. */
function calendarFields(e: CalendarEvent) {
  const text = (e.timeOfDay || '').trim();
  const times = [...text.matchAll(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/g)].map((m) => Number(m[1]) * 60 + Number(m[2]));
  const timed = times.length > 0 && lastDay(e) === e.startDate;
  const details = [`שעה: ${text || 'כל היום'}`, `עבור: ${e.targetClass || 'כלל הישיבה'}`, `תאריך עברי: ${hebrewDateLabel(e.startDate)}`].join('\n');
  if (!timed) return { title: isAllDayText(text) ? e.title : `${e.title} (${text})`, details, allDay: true as const, start: e.startDate, end: addDays(lastDay(e), 1) };
  const from = times[0];
  const to = times[1] > from ? times[1] : from + 60;
  const at = (min: number) => `${addDays(e.startDate, Math.floor(min / 1440))}T${String(Math.floor((min % 1440) / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`;
  return { title: e.title, details, allDay: false as const, start: at(from), end: at(to) };
}
const compact = (s: string) => s.replace(/[-:]/g, '');

export function googleEventUrl(e: CalendarEvent): string {
  const f = calendarFields(e);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: f.title, dates: `${compact(f.start)}/${compact(f.end)}`, details: f.details, ctz: TZ })}`;
}

/** Israel wall-clock time -> UTC stamp, summer time included. */
function toUtc(local: string): string {
  const guess = Date.parse(`${local}Z`);
  const offset = (ms: number) => Date.parse(`${new Date(ms).toLocaleString('sv-SE', { timeZone: TZ }).replace(' ', 'T')}Z`) - ms;
  const ms = guess - offset(guess - offset(guess));
  return `${compact(new Date(ms).toISOString().slice(0, 19))}Z`;
}
const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
/** iCalendar lines are limited to 75 bytes; Hebrew letters take two. */
function fold(line: string): string {
  const enc = new TextEncoder();
  let out = '';
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += n;
  }
  return out;
}

export function toIcs(events: CalendarEvent[], name: string, updatedAt: string | null): string {
  const time = updatedAt ? Date.parse(updatedAt) : NaN;
  const stamp = `${compact(new Date(Number.isNaN(time) ? Date.now() : time).toISOString().slice(0, 19))}Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nishmat HaTorah//Calendar//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`, `X-WR-TIMEZONE:${TZ}`, 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H'];
  for (const e of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.startDate)) continue;
    const f = calendarFields(e);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${esc(e.id)}@nishmat-calendar`,
      `DTSTAMP:${stamp}`,
      ...(f.allDay ? [`DTSTART;VALUE=DATE:${compact(f.start)}`, `DTEND;VALUE=DATE:${compact(f.end)}`] : [`DTSTART:${toUtc(f.start)}`, `DTEND:${toUtc(f.end)}`]),
      `SUMMARY:${esc(f.title)}`,
      `DESCRIPTION:${esc(f.details)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
