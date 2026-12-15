// Hebrew calendar helpers (port of the live site's @hebcal/core code).
import {
  CandleLightingEvent,
  HavdalahEvent,
  HDate,
  HebrewCalendar,
  Location,
  OmerEvent,
  flags,
  gematriya,
  getSedra,
  months,
} from '@hebcal/core';

export interface DayCell {
  isoDate: string;
  gregorianDisplay: string;
  hDayGematriya: string;
  hDayNumberOnly: string;
  fullHebrewDate: string;
  parashaName: string | null;
  holidayLabel: string | null;
  isMajorChag: boolean;
  omerLabel: string | null;
  candleLighting: string | null;
  havdalah: string | null;
  isFriday: boolean;
  isShabbat: boolean;
}

export type MonthCells = (DayCell | null)[];

const JERUSALEM =
  Location.lookup('Jerusalem') ?? new Location(31.76904, 35.21633, true, 'Asia/Jerusalem', 'ירושלים', 'IL', 281184, 754);
const BNEI_BRAK = new Location(32.0807, 34.8338, true, 'Asia/Jerusalem', 'בני ברק', 'IL', 295514, 30);

function cityInfo(city = 'jerusalem') {
  return city === 'bnei_brak'
    ? { location: BNEI_BRAK, cityLabel: 'בני ברק', candleMins: 40 }
    : { location: JERUSALEM, cityLabel: 'ירושלים', candleMins: 40 };
}

export const GREG_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

const HEB_MONTH_NAMES: Record<number, string> = {
  [months.NISAN]: 'ניסן',
  [months.IYYAR]: 'אייר',
  [months.SIVAN]: 'סיוון',
  [months.TAMUZ]: 'תמוז',
  [months.AV]: 'אב',
  [months.ELUL]: 'אלול',
  [months.TISHREI]: 'תשרי',
  [months.CHESHVAN]: 'חשוון',
  [months.KISLEV]: 'כסלו',
  [months.TEVET]: 'טבת',
  [months.SHVAT]: 'שבט',
  [months.ADAR_I]: 'אדר א׳',
  [months.ADAR_II]: 'אדר ב׳',
};

const PARSHA_HE: Record<string, string> = {
  Bereshit: 'בראשית', Noach: 'נח', 'Lech-Lecha': 'לך־לך', Vayera: 'וירא', 'Chayei Sara': 'חיי שרה', Toldot: 'תולדות',
  Vayetzei: 'ויצא', Vayishlach: 'וישלח', Vayeshev: 'וישב', Miketz: 'מקץ', Vayigash: 'ויגש', Vayechi: 'ויחי',
  Shemot: 'שמות', Vaera: 'וארא', Bo: 'בא', Beshalach: 'בשלח', Yitro: 'יתרו', Mishpatim: 'משפטים', Terumah: 'תרומה',
  Tetzaveh: 'תצוה', 'Ki Tisa': 'כי תשא', Vayakhel: 'ויקהל', Pekudei: 'פקודי', Vayikra: 'ויקרא', Tzav: 'צו',
  Shmini: 'שמיני', Tazria: 'תזריע', Metzora: 'מצורע', 'Achrei Mot': 'אחרי מות', Kedoshim: 'קדושים', Emor: 'אמור',
  Behar: 'בהר', Bechukotai: 'בחוקותי', Bamidbar: 'במדבר', Nasso: 'נשא', "Beha'alotcha": 'בהעלותך', "Sh'lach": 'שלח',
  Korach: 'קרח', Chukat: 'חקת', Balak: 'בלק', Pinchas: 'פינחס', Matot: 'מטות', Masei: 'מסעי', Devarim: 'דברים',
  Vaetchanan: 'ואתחנן', Eikev: 'עקב', "Re'eh": 'ראה', Shoftim: 'שופטים', 'Ki Teitzei': 'כי תצא', 'Ki Tavo': 'כי תבוא',
  Nitzavim: 'נצבים', Vayeilech: 'וילך', "Ha'azinu": 'האזינו', 'Vezot Haberakhah': 'וזאת הברכה',
};

function stripNikud(s: string): string {
  return s.replace(/[֑-ׇ]/g, '').trim();
}

// Civil / non-Jewish / modern-state days the board deliberately hides.
const HIDDEN_DAY_PATTERNS = [/יצחק\s*רבין/i, /הזיכרון\s*לרבין/i, /רצח\s*רבין/i, /יום\s*רבין/i, /yitzhak\s*rabin/i, /rabin\s*memorial/i, /חג\s*המולד/i, /ערב\s*חג\s*המולד/i, /כריסמס/i, /\bchristmas\b/i, /\bxmas\b/i, /סילבסטר/i, /\bsilvester\b/i, /\bsylvester\b/i, /ראש\s*השנה\s*האזרחי/i, /שנה\s*אזרחית\s*חדשה/i, /ערב\s*השנה\s*האזרחית/i, /\bnew\s*year(?:'s)?(?:\s*day|\s*eve)?\b/i, /נובי\s*גוד/i, /\bnovy\s*god\b/i, /פסחא/i, /איסטר/i, /\beaster\b/i, /יום\s*שישי\s*הטוב/i, /\bgood\s*friday\b/i, /יום\s*ראשון\s*של\s*הדקלים/i, /\bpalm\s*sunday\b/i, /יום\s*רביעי\s*של\s*האפר/i, /\bash\s*wednesday\b/i, /האלווין/i, /ליל\s*כל\s*הקדושים/i, /יום\s*כל\s*הקדושים/i, /\bhalloween\b/i, /\ball\s*saints/i, /ולנטיין/i, /יום\s*האהבה/i, /\bvalentine/i, /סנט\s*פטריק/i, /\bst\.?\s*patrick/i, /חג\s*ההודיה/i, /\bthanksgiving\b/i, /אפיפניה/i, /חג\s*ההתגלות/i, /\bepiphany\b/i, /פנטקוסט/i, /\bpentecost\b/i, /יום\s*הקופסאות/i, /\bboxing\s*day\b/i, /רמדאן/i, /עיד\s*אל[\s־-]*(?:פיטר|אדחא)/i, /יום\s*בן[\s־-]*גוריון/i, /\bben[\s-]*gurion\s*day\b/i, /יום\s*הרצל/i, /\bherzl\s*day\b/i, /יום\s*ז['׳]?בוטינסקי/i, /\bjabotinsky\s*day\b/i, /רחבעם\s*זאבי/i, /יום\s*המשפחה/i, /\bfamily\s*day\b/i, /יום\s*האם(?=$|[\s,.;:!?()\-])/i, /יום\s*האישה/i, /יום\s*הפועלים/i, /אחד\s*במאי/i, /\bmay\s*day\b/i, /יום\s*העלייה/i, /\byom\s*haaliyah\b/i, /חג\s*הסיגד/i, /יום\s*הסיגד/i, /^סיגד$/i, /\bsigd\b/i, /יום\s*הלשון\s*העברית/i, /\bhebrew\s*language\s*day\b/i, /יום\s*העצמאות/i, /\byom\s*haatzma/i, /יום\s*הזיכרון\s*לחללי/i, /^יום\s*הזיכרון$/i, /\byom\s*hazikaron\b/i, /יום\s*השואה/i, /\byom\s*hashoah\b/i, /יום\s*ירושלים/i, /\byom\s*yerushalayim\b/i, /חרבות\s*ברזל/i, /\bswords\s*of\s*iron\b/i, /בלאק\s*פריידי/i, /\bblack\s*friday\b/i, /יום\s*כדור\s*הארץ/i, /\bchag\s*habanot\b/i, /חג\s*הבנות/i, /\brosh\s*hashana\s*labehemot\b/i, /ראש\s*השנה\s*לבהמות/i];

/** True for civil/christian/modern-state days that are not shown on the board. */
export function isHiddenDay(title: string): boolean {
  if (!title || typeof title !== 'string') return false;
  const t = stripNikud(title).replace(/[״"]/g, '"').replace(/[׳']/g, "'").trim();
  return t ? HIDDEN_DAY_PATTERNS.some((r) => r.test(t)) : false;
}

function compactHolidayName(s: string): string {
  return stripNikud(s).replace(/^ראש חודש /, 'ר"ח ').replace(/\(חוה"מ\)/g, 'חוה״מ').replace(/חול המועד/g, 'חוה״מ');
}

function parshaName(p: string[] | undefined): string | null {
  if (!p || p.length === 0) return null;
  const t = p.map((x) => PARSHA_HE[x] || '').filter(Boolean);
  return t.length === 0 ? null : t.join('־');
}

export function monthName(hYear: number, hMonth: number): string {
  return hMonth === months.ADAR_I && !HDate.isLeapYear(hYear) ? 'אדר' : HEB_MONTH_NAMES[hMonth] || 'חשוון';
}

export function yearGematriya(y: number): string {
  return gematriya(y).replace(/^ה['׳]\s*/, '').replace(/״/g, '"').replace(/׳/g, "'");
}

export function numGematriya(n: number): string {
  return gematriya(n).replace(/״/g, '"').replace(/׳/g, "'");
}

export function monthLabel(hYear: number, hMonth: number): string {
  return `${monthName(hYear, hMonth)} ${yearGematriya(hYear)}`;
}

export function gregorianSpan(hYear: number, hMonth: number): string {
  try {
    const n = HDate.daysInMonth(hMonth, hYear);
    const a = new HDate(1, hMonth, hYear).greg();
    const b = new HDate(n, hMonth, hYear).greg();
    const ma = GREG_MONTHS[a.getMonth()] || '', mb = GREG_MONTHS[b.getMonth()] || '';
    const ya = a.getFullYear(), yb = b.getFullYear();
    return ya === yb ? (ma === mb ? `${ma} ${ya}` : `${ma}–${mb} ${ya}`) : `${ma} ${ya} – ${mb} ${yb}`;
  } catch {
    return '';
  }
}

/** Months of a Hebrew year in display order (Tishrei first). */
export function monthsOfYear(hYear: number): number[] {
  const m: number[] = [months.TISHREI, months.CHESHVAN, months.KISLEV, months.TEVET, months.SHVAT];
  if (HDate.isLeapYear(hYear)) m.push(months.ADAR_I, months.ADAR_II);
  else m.push(months.ADAR_I);
  m.push(months.NISAN, months.IYYAR, months.SIVAN, months.TAMUZ, months.AV, months.ELUL);
  return m;
}

export function stepMonth(hYear: number, hMonth: number, delta: number): { hYear: number; hMonth: number } {
  const list = monthsOfYear(hYear);
  const i = list.indexOf(hMonth);
  if (i === -1) return { hYear, hMonth: months.CHESHVAN };
  const j = i + delta;
  if (j >= 0 && j < list.length) return { hYear, hMonth: list[j] };
  if (j < 0) {
    const prev = monthsOfYear(hYear - 1);
    return { hYear: hYear - 1, hMonth: prev[prev.length - 1] };
  }
  return { hYear: hYear + 1, hMonth: monthsOfYear(hYear + 1)[0] };
}

export function monthOptions(hYear: number, extra?: number) {
  const ys = new Set([hYear - 1, hYear, hYear + 1]);
  if (typeof extra === 'number' && Number.isFinite(extra)) ys.add(extra);
  const out: { hYear: number; hMonth: number; label: string }[] = [];
  for (const y of Array.from(ys).sort((a, b) => a - b)) for (const m of monthsOfYear(y)) out.push({ hYear: y, hMonth: m, label: monthLabel(y, m) });
  return out;
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ddmm(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toIso(new Date(y, m - 1, d + n, 12, 0, 0));
}

export function hebrewOf(d: Date): { hYear: number; hMonth: number } {
  const h = new HDate(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
  return { hYear: h.getFullYear(), hMonth: h.getMonth() };
}

/** "day month" Hebrew label for an ISO date, e.g. "א' חשוון". */
export function hebrewDateLabel(iso: string): string {
  const p = iso.split('-').map(Number);
  if (p.length !== 3 || p.some(isNaN)) return '';
  const h = new HDate(new Date(p[0], p[1] - 1, p[2], 12, 0, 0));
  return `${numGematriya(h.getDate())} ${monthName(h.getFullYear(), h.getMonth())}`;
}

/** Full Hebrew date for today's clock, e.g. "כ"ה כסלו תשפ"ז". */
export function fullHebrewDate(d: Date): string {
  const h = new HDate(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
  return `${numGematriya(h.getDate())} ${monthName(h.getFullYear(), h.getMonth())} ${yearGematriya(h.getFullYear())}`;
}

interface DayInfo {
  holidays: string[];
  compactHoliday: string | null;
  isMajorChag: boolean;
  omerLabel: string | null;
  candleLighting: string | null;
  havdalah: string | null;
}

function dayInfoMap(start: Date, end: Date, city = 'jerusalem'): Map<string, DayInfo> {
  const map = new Map<string, DayInfo>();
  const { location, candleMins } = cityInfo(city);
  const get = (k: string) => {
    let v = map.get(k);
    if (!v) {
      v = { holidays: [], compactHoliday: null, isMajorChag: false, omerLabel: null, candleLighting: null, havdalah: null };
      map.set(k, v);
    }
    return v;
  };
  try {
    const evs = HebrewCalendar.calendar({
      start: new Date(start.getFullYear(), start.getMonth(), start.getDate()),
      end: new Date(end.getFullYear(), end.getMonth(), end.getDate()),
      il: true,
      noModern: true,
      location,
      candlelighting: true,
      candleLightingMins: candleMins,
      sedrot: false,
      omer: true,
    });
    for (const ev of evs) {
      const info = get(toIso(ev.greg()));
      const mask = ev.getFlags();
      if (ev instanceof CandleLightingEvent) {
        info.candleLighting = ev.eventTimeStr;
        continue;
      }
      if (ev instanceof HavdalahEvent) {
        info.havdalah = ev.eventTimeStr;
        continue;
      }
      if (ev instanceof OmerEvent) {
        const n = ev.omer;
        info.omerLabel = typeof n === 'number' && n >= 1 && n <= 49 ? `${numGematriya(n)} בעומר` : stripNikud(ev.renderBrief('he'));
        continue;
      }
      if (mask & (flags.LIGHT_CANDLES | flags.LIGHT_CANDLES_TZEIS | flags.YOM_TOV_ENDS | flags.MODERN_HOLIDAY)) continue;
      const desc = ev.getDesc();
      const he = stripNikud(ev.render('he'));
      if (!he || isHiddenDay(desc) || isHiddenDay(he)) continue;
      if (mask & (flags.CHAG | flags.MAJOR_FAST)) info.isMajorChag = true;
      if (!info.holidays.includes(he)) info.holidays.push(he);
    }
    for (const v of map.values()) if (v.holidays.length > 0) v.compactHoliday = compactHolidayName(v.holidays[0]);
  } catch {
    /* ignore */
  }
  return map;
}

type Sedra = ReturnType<typeof getSedra>;

function buildCell(hd: HDate, info: Map<string, DayInfo>, sedra: Sedra, forceMonthName: boolean): DayCell {
  const g = hd.greg();
  const d = new Date(g.getFullYear(), g.getMonth(), g.getDate(), 12, 0, 0);
  const iso = toIso(d);
  const dow = d.getDay();
  const hy = hd.getFullYear(), hm = hd.getMonth(), day = hd.getDate();
  const mName = monthName(hy, hm);
  const num = numGematriya(day);
  let parasha: string | null = null;
  if (dow === 6) {
    try {
      const r = sedra.lookup(hd);
      if (r && !r.chag && r.parsha && r.parsha.length > 0) parasha = parshaName(r.parsha);
    } catch {
      parasha = null;
    }
  }
  const b = info.get(iso);
  return {
    isoDate: iso,
    gregorianDisplay: ddmm(d),
    hDayGematriya: day === 1 || forceMonthName ? `${mName} ${num}` : num,
    hDayNumberOnly: num,
    fullHebrewDate: `${num} ב${mName} ${yearGematriya(hy)}`,
    parashaName: parasha,
    holidayLabel: b?.compactHoliday || null,
    isMajorChag: !!b?.isMajorChag,
    omerLabel: b?.omerLabel || null,
    candleLighting: b?.candleLighting || null,
    havdalah: b?.havdalah || null,
    isFriday: dow === 5,
    isShabbat: dow === 6,
  };
}

/** Cells for one Hebrew month (null padding before the 1st and after the last day). */
export function monthCells(hYear: number, hMonth: number, city = 'jerusalem'): MonthCells {
  const n = HDate.daysInMonth(hMonth, hYear);
  const first = new HDate(1, hMonth, hYear).greg();
  const last = new HDate(n, hMonth, hYear).greg();
  const info = dayInfoMap(first, last, city);
  const sedra = getSedra(hYear, true);
  const out: MonthCells = [];
  for (let i = 0; i < first.getDay(); i++) out.push(null);
  for (let d = 1; d <= n; d++) out.push(buildCell(new HDate(d, hMonth, hYear), info, sedra, false));
  while (out.length % 7 !== 0) out.push(null);
  return out;
}

/** Rolling four-week view starting this Sunday (or the previous one after mid-month). */
export function upcomingWeeks(date: Date, city = 'jerusalem') {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const hDay = new HDate(base).getDate();
  const start = new Date(base);
  start.setDate(base.getDate() - base.getDay() - (hDay > 13 ? 7 : 0));
  const end = new Date(start);
  end.setDate(start.getDate() + 27);
  const info = dayInfoMap(start, end, city);
  const hStart = new HDate(start);
  const sedraCache = new Map<number, Sedra>();
  const sedraFor = (y: number) => {
    let s = sedraCache.get(y);
    if (!s) {
      s = getSedra(y, true);
      sedraCache.set(y, s);
    }
    return s;
  };
  const cells: DayCell[] = [];
  for (let i = 0; i < 28; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const hd = new HDate(d);
    cells.push(buildCell(hd, info, sedraFor(hd.getFullYear()), i === 0));
  }
  const hEnd = new HDate(end);
  const a = monthName(hStart.getFullYear(), hStart.getMonth());
  const b = monthName(hEnd.getFullYear(), hEnd.getMonth());
  return {
    cells,
    title: a === b ? a : `${a} – ${b}`,
    yearTitle: `שנת ${yearGematriya(hStart.getFullYear())}`,
    startHYear: hStart.getFullYear(),
    startHMonth: hStart.getMonth(),
  };
}

export function yearGregorianSpan(hYear: number): string {
  try {
    const list = monthsOfYear(hYear);
    const a = new HDate(1, list[0], hYear).greg();
    const lm = list[list.length - 1];
    const b = new HDate(HDate.daysInMonth(lm, hYear), lm, hYear).greg();
    return a.getFullYear() === b.getFullYear() ? `${a.getFullYear()}` : `${a.getFullYear()}–${b.getFullYear()}`;
  } catch {
    return '';
  }
}

export function yearOptions(hYear: number, extra?: number) {
  const ys = new Set([hYear - 2, hYear - 1, hYear, hYear + 1, hYear + 2]);
  if (typeof extra === 'number' && Number.isFinite(extra)) ys.add(extra);
  return Array.from(ys)
    .sort((a, b) => a - b)
    .map((y) => ({ hYear: y, label: `שנת ${yearGematriya(y)}`, gregorianSpan: yearGregorianSpan(y) }));
}

export function yearMonths(hYear: number, city = 'jerusalem') {
  const list = monthsOfYear(hYear);
  const lm = list[list.length - 1];
  const info = dayInfoMap(new HDate(1, list[0], hYear).greg(), new HDate(HDate.daysInMonth(lm, hYear), lm, hYear).greg(), city);
  const sedra = getSedra(hYear, true);
  return list.map((m) => {
    const n = HDate.daysInMonth(m, hYear);
    const cells: MonthCells = [];
    for (let i = 0; i < new HDate(1, m, hYear).greg().getDay(); i++) cells.push(null);
    for (let d = 1; d <= n; d++) cells.push(buildCell(new HDate(d, m, hYear), info, sedra, false));
    while (cells.length % 7 !== 0) cells.push(null);
    return { hYear, hMonth: m, monthName: monthName(hYear, m), monthLabel: monthLabel(hYear, m), gregorianSpan: gregorianSpan(hYear, m), cells };
  });
}

const LETTER_VALUES: Record<string, number> = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30 };

function parseHebrewDay(s: string): number | null {
  const t = s.replace(/['"״׳]/g, '').trim();
  if (/^\d{1,2}$/.test(t)) {
    const n = parseInt(t, 10);
    return n >= 1 && n <= 30 ? n : null;
  }
  if (!t || t.length > 3) return null;
  let n = 0;
  for (const ch of t) {
    const v = LETTER_VALUES[ch];
    if (!v) return null;
    n += v;
  }
  return n >= 1 && n <= 30 ? n : null;
}

/** Parse "כ"ה כסלו" style text into an ISO date in the given Hebrew year. */
export function parseHebrewDate(text: string, hYear: number): string | null {
  const leap = HDate.isLeapYear(hYear);
  const pats: { p: RegExp; m: number }[] = [
    { p: /תשרי/, m: months.TISHREI },
    { p: /חשוון|חשון|מרחשוון/, m: months.CHESHVAN },
    { p: /כסלו|כסליו/, m: months.KISLEV },
    { p: /טבת/, m: months.TEVET },
    { p: /שבט/, m: months.SHVAT },
    { p: /אדר\s*ב['׳]?/, m: leap ? months.ADAR_II : months.ADAR_I },
    { p: /אדר\s*א['׳]?/, m: months.ADAR_I },
    { p: /אדר/, m: leap ? months.ADAR_II : months.ADAR_I },
    { p: /ניסן/, m: months.NISAN },
    { p: /אייר|איר/, m: months.IYYAR },
    { p: /סיוון|סיון/, m: months.SIVAN },
    { p: /תמוז/, m: months.TAMUZ },
    { p: /אב|מנחם\s*אב/, m: months.AV },
    { p: /אלול/, m: months.ELUL },
  ];
  for (const { p, m } of pats) {
    const r = text.match(new RegExp(`(?:^|[\\sלמב])([א-ל]{1,2}['"״׳]?[א-ט]?|\\d{1,2})\\s+ב?(${p.source})(?=$|[\\s,.;:!?])`));
    if (r) {
      const day = parseHebrewDay(r[1]);
      if (day) {
        try {
          const g = new HDate(Math.min(day, HDate.daysInMonth(m, hYear)), m, hYear).greg();
          return toIso(new Date(g.getFullYear(), g.getMonth(), g.getDate(), 12, 0, 0));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
