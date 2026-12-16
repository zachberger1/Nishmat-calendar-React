// Theme constants and helpers, ported from the live site (nishmat.ai.studio).

export const CATEGORIES = [
  'ימים מיוחדים',
  'ימי שנה',
  'אירועים',
  'חגים וחופשות',
  'פעילות אחרת',
  'יציאות וטיולים',
  'בגרויות /מבחן מעבר',
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface CategoryStyle {
  bg: string;
  text: string;
  badgeBg: string;
}

export const DEFAULT_CATEGORY_STYLES: Record<string, CategoryStyle> = {
  'ימים מיוחדים': { bg: '#F3E5AB', text: '#423308', badgeBg: '#DFCE8B' },
  'ימי שנה': { bg: '#F7DEC1', text: '#4A2C0F', badgeBg: '#E6C6A1' },
  'אירועים': { bg: '#F9D0BC', text: '#4E200D', badgeBg: '#E8B8A0' },
  'חגים וחופשות': { bg: '#C2DDFB', text: '#102E52', badgeBg: '#A4C7F0' },
  'פעילות אחרת': { bg: '#D5B8FC', text: '#2E1357', badgeBg: '#BD9BF0' },
  'יציאות וטיולים': { bg: '#CDF1AE', text: '#1B3D0A', badgeBg: '#B2DC8E' },
  'בגרויות /מבחן מעבר': { bg: '#F9B7C4', text: '#571222', badgeBg: '#E898A8' },
};

export const FONTS = [
  { id: 'Rubik', label: 'רוביק (Rubik)', subtitle: 'מודרני, מאוזן וברור (ברירת מחדל)', cssStack: "'Rubik', 'Heebo', sans-serif" },
  { id: 'Heebo', label: 'היבו (Heebo)', subtitle: 'נקי, חד וקריא מאוד למסכים', cssStack: "'Heebo', 'Rubik', sans-serif" },
  { id: 'Assistant', label: 'אסיסטנט (Assistant)', subtitle: 'אלגנטי, קליל ונעים לקריאה', cssStack: "'Assistant', 'Heebo', sans-serif" },
  { id: 'Frank Ruhl Libre', label: 'פרנק־ריהל (Frank Ruhl)', subtitle: 'סגנון תורני מכובד של בית מדרש וספרים', cssStack: "'Frank Ruhl Libre', serif" },
  { id: 'Secular One', label: 'סקולר (Secular One)', subtitle: 'בולט וכותרתי במיוחד לטלוויזיות מרחוק', cssStack: "'Secular One', 'Rubik', sans-serif" },
  { id: 'Varela Round', label: 'ורלה עגול (Varela Round)', subtitle: 'אותיות מעוגלות, רכות ומזמינות', cssStack: "'Varela Round', 'Rubik', sans-serif" },
  { id: 'Fredoka', label: 'פרדוקה (Fredoka)', subtitle: 'עגול, מודגש ועכשווי', cssStack: "'Fredoka', 'Rubik', sans-serif" },
  { id: 'Miriam Libre', label: 'מרים (Miriam Libre)', subtitle: 'קלאסי, רשמי וחד', cssStack: "'Miriam Libre', 'Heebo', sans-serif" },
];

export function fontStack(id: string | undefined): string {
  return FONTS.find((f) => f.id === id)?.cssStack ?? "'Rubik', 'Heebo', sans-serif";
}

export function fontWeightValue(w: string | undefined): number {
  return w === 'normal' ? 400 : w === 'medium' ? 500 : w === 'extrabold' ? 800 : 700;
}

export const DEFAULT_CLASSES = ['כלל הישיבה', 'שיעור א', 'שיעור ב', 'שיעור ג', 'שיעור ד', 'צוות הישיבה'];

export const DEFAULT_THEME = {
  boardFontFamily: 'Rubik',
  headingFontFamily: 'inherit',
  boardFontWeight: 'bold' as 'normal' | 'medium' | 'bold' | 'extrabold',
  globalFontScalePercent: 100,
  logoVisible: true,
  logoHeightPx: 78,
  customHeaderLogoUrl: '',
  headerTitleMode: 'default' as 'default' | 'custom' | 'month_only',
  headerCustomTitle: 'ישיבת נשמת התורה',
  headerSubtitle: '',
  showHeaderFilterBar: false,
  weekdayFormat: 'short' as 'short' | 'full' | 'letter',
  titleFontSizePx: 25,
  titleTextColor: '#0F172A',
  headerCardBgColor: '#FFFFFF',
  clockVisible: true,
  clockFontSizePx: 34,
  clockTextColor: '#0F172A',
  clockUse24Hour: true,
  clockShowSeconds: true,
  clockShowDate: true,
  clockShowWeekday: true,
  clockShowGregorian: true,
  eventFontScalePercent: 100,
  cellBorderRadiusPx: 12,
  gridGapPx: 6,
  eventCardStyle: 'clean_border' as 'clean_border' | 'solid_clean' | 'accent_side' | 'soft_rounded',
  cellShowGregorian: true,
  cellShowHolidays: true,
  cellShowOmer: true,
  cellShowShabbatZmanim: false,
  eventShowTimeBadge: true,
  eventShowClassBadge: false,
  parashaFontSizePx: 22,
  parashaTextColor: '#0F2942',
  parashaCentered: true,
  parashaShowPrefix: true,
  tickerVisible: true,
  tickerScrolling: true,
  tickerDirection: 'ltr' as 'ltr' | 'rtl',
  tickerShowBadge: true,
  tickerBadgeText: 'כרוז',
  tickerSeparator: '✦',
  tickerPauseOnHover: false,
  tickerFontSizePx: 18,
  tickerHeightPx: 42,
  tickerSpeedSeconds: 26,
  headerBarColor: '#0F172A',
  weekdayTextColor: '#FFFFFF',
  canvasBgColor: '#F1F5F9',
  dayCellBgColor: '#FFFFFF',
  todayBorderColor: '#2563EB',
  emptyCellBgColor: '#E8EEF5',
  tickerBgColor: '#0F172A',
  tickerTextColor: '#F8FAFC',
  tickerBorderColor: '#1E293B',
  colorFridayEnabled: false,
  fridayBgColor: '#FFFBEB',
  colorShabbatEnabled: true,
  shabbatBgColor: '#F0F7FF',
  pastelDayCells: true,
  eventHighlightColor: '#F59E0B',
  categoryColors: {
    'ימים מיוחדים': '#F3E5AB',
    'ימי שנה': '#F7DEC1',
    'אירועים': '#F9D0BC',
    'חגים וחופשות': '#C2DDFB',
    'פעילות אחרת': '#D5B8FC',
    'יציאות וטיולים': '#CDF1AE',
    'בגרויות /מבחן מעבר': '#F9B7C4',
  } as Record<string, string>,
  customClasses: [...DEFAULT_CLASSES],
  categoryLabels: {} as Record<string, string>,
  a11yHighContrast: false,
  a11yReducedMotion: false,
  a11yBoldBorders: false,
  a11yShowQuickButton: false,
  boardTransitionStyle: 'smooth' as 'smooth' | 'none',
  enableDayClickInspector: true,
  zmanimCity: 'jerusalem' as 'jerusalem' | 'bnei_brak',
};

export type ThemeSettings = typeof DEFAULT_THEME & Record<string, unknown>;

type ThemePatch = Partial<typeof DEFAULT_THEME>;

export const THEME_PRESETS: { id: string; name: string; subtitle: string; swatchColors: string[]; themePatch: ThemePatch }[] = [
  {
    id: 'modern_architectural',
    name: 'מודרני נקי (נשמת התורה)',
    subtitle: 'גווני צפחה עמוקים, משטח בהיר מאוזן ופס כרוז כהה וחד',
    swatchColors: ['#0F172A', '#F1F5F9', '#F0F7FF', '#2563EB'],
    themePatch: {
      headerCardBgColor: '#FFFFFF', titleTextColor: '#0F172A', clockTextColor: '#0F172A', headerBarColor: '#0F172A',
      weekdayTextColor: '#FFFFFF', canvasBgColor: '#F1F5F9', dayCellBgColor: '#FFFFFF', todayBorderColor: '#2563EB',
      emptyCellBgColor: '#E8EEF5', parashaTextColor: '#0F2942', tickerBgColor: '#0F172A', tickerTextColor: '#F8FAFC',
      tickerBorderColor: '#1E293B', colorFridayEnabled: false, fridayBgColor: '#FFFBEB', colorShabbatEnabled: true,
      shabbatBgColor: '#F0F7FF', categoryColors: { ...DEFAULT_THEME.categoryColors },
    },
  },
  {
    id: 'classic_nishmat',
    name: 'קלאסי נשמת התורה',
    subtitle: 'כחול נייבי נקי, רקע בהיר ופס הודעות חמים',
    swatchColors: ['#1C2738', '#F3F4F6', '#FEF6DF', '#1E3A5F'],
    themePatch: {
      headerBarColor: '#1C2738', canvasBgColor: '#F3F4F6', todayBorderColor: '#2563EB', emptyCellBgColor: '#E9ECEF',
      parashaTextColor: '#1E3A5F', tickerBgColor: '#FEF6DF', tickerTextColor: '#7A5213', tickerBorderColor: '#F3D999',
      colorFridayEnabled: false, fridayBgColor: '#FFFBEB', colorShabbatEnabled: false, shabbatBgColor: '#EFF6FF',
      categoryColors: { ...DEFAULT_THEME.categoryColors },
    },
  },
  {
    id: 'royal_shabbat',
    name: 'מלכותי כחול־זהב',
    subtitle: 'שבתות בתכלת מואר, ימי שישי בזהב עדין ופרשה מודגשת',
    swatchColors: ['#142A4F', '#EFF6FF', '#FFFBEB', '#D97706'],
    themePatch: {
      headerBarColor: '#142A4F', canvasBgColor: '#F4F6FA', todayBorderColor: '#1D4ED8', emptyCellBgColor: '#E2E8F0',
      parashaTextColor: '#0F2D5C', tickerBgColor: '#FFFBEB', tickerTextColor: '#78350F', tickerBorderColor: '#F59E0B',
      colorFridayEnabled: true, fridayBgColor: '#FFFBEB', colorShabbatEnabled: true, shabbatBgColor: '#EFF6FF',
      categoryColors: {
        'ימים מיוחדים': '#FDE68A', 'ימי שנה': '#FED7AA', 'אירועים': '#FECACA', 'חגים וחופשות': '#BFDBFE',
        'פעילות אחרת': '#DDD6FE', 'יציאות וטיולים': '#BBF7D0', 'בגרויות /מבחן מעבר': '#FBCFE8',
      },
    },
  },
  {
    id: 'jerusalem_stone',
    name: 'בית מדרש ירושלמי',
    subtitle: 'גווני אבן ירושלמית, קלף חם, חום־זהב מכובד ונעים לעין',
    swatchColors: ['#4A3320', '#F7F3EB', '#EDE4D3', '#6B4226'],
    themePatch: {
      headerBarColor: '#4A3320', canvasBgColor: '#F7F3EB', todayBorderColor: '#B45309', emptyCellBgColor: '#EAE2D3',
      parashaTextColor: '#5C3A1B', tickerBgColor: '#EFE6D5', tickerTextColor: '#4A2E14', tickerBorderColor: '#D4B88C',
      colorFridayEnabled: true, fridayBgColor: '#FCF8EE', colorShabbatEnabled: true, shabbatBgColor: '#F3EADF',
      categoryColors: {
        'ימים מיוחדים': '#F2DFB3', 'ימי שנה': '#EBD0B3', 'אירועים': '#F5C7B8', 'חגים וחופשות': '#C7DDF2',
        'פעילות אחרת': '#DFCCF5', 'יציאות וטיולים': '#CDE8BE', 'בגרויות /מבחן מעבר': '#F2C2CE',
      },
    },
  },
  {
    id: 'tv_high_contrast',
    name: 'תצוגת מסך חדה (TV)',
    subtitle: 'ניגודיות גבוהה במיוחד לקריאה מרחוק + פס הודעות כהה־זהב',
    swatchColors: ['#0F172A', '#E0F2FE', '#0F172A', '#FDE047'],
    themePatch: {
      headerBarColor: '#0F172A', canvasBgColor: '#EEF2F6', todayBorderColor: '#0284C7', emptyCellBgColor: '#DDE4EE',
      parashaTextColor: '#0C4A6E', tickerBgColor: '#0F172A', tickerTextColor: '#FEF08A', tickerBorderColor: '#EAB308',
      colorFridayEnabled: true, fridayBgColor: '#FEFCE8', colorShabbatEnabled: true, shabbatBgColor: '#E0F2FE',
      categoryColors: {
        'ימים מיוחדים': '#FEF08A', 'ימי שנה': '#FED7AA', 'אירועים': '#FDBA74', 'חגים וחופשות': '#BAE6FD',
        'פעילות אחרת': '#E9D5FF', 'יציאות וטיולים': '#A7F3D0', 'בגרויות /מבחן מעבר': '#FECDD3',
      },
    },
  },
  {
    id: 'olive_torah',
    name: 'ירוק זית והדר',
    subtitle: 'עיצוב ירוק עמוק, שבתות במנטה בהירה ואווירה רגועה',
    swatchColors: ['#1B3B2B', '#F1F5F2', '#ECFDF5', '#14532D'],
    themePatch: {
      headerBarColor: '#1B3B2B', canvasBgColor: '#F1F5F2', todayBorderColor: '#15803D', emptyCellBgColor: '#E1EAE4',
      parashaTextColor: '#14532D', tickerBgColor: '#ECFDF5', tickerTextColor: '#064E3B', tickerBorderColor: '#6EE7B7',
      colorFridayEnabled: true, fridayBgColor: '#FEFCE8', colorShabbatEnabled: true, shabbatBgColor: '#ECFDF5',
      categoryColors: {
        'ימים מיוחדים': '#FDE68A', 'ימי שנה': '#F5D0A9', 'אירועים': '#FBC4AB', 'חגים וחופשות': '#BAE6FD',
        'פעילות אחרת': '#DDD6FE', 'יציאות וטיולים': '#BBF7D0', 'בגרויות /מבחן מעבר': '#FBCFE8',
      },
    },
  },
  {
    id: 'indigo_crown',
    name: 'כתר התורה (אינדיגו)',
    subtitle: 'כחול־סגול מלכותי, שבתות בגוון פנינה והודעה בולטת',
    swatchColors: ['#272357', '#F3F4FA', '#EDE9FE', '#312E81'],
    themePatch: {
      headerBarColor: '#272357', canvasBgColor: '#F3F4FA', todayBorderColor: '#4F46E5', emptyCellBgColor: '#E4E6F2',
      parashaTextColor: '#312E81', tickerBgColor: '#272357', tickerTextColor: '#FDE68A', tickerBorderColor: '#818CF8',
      colorFridayEnabled: true, fridayBgColor: '#FFFBEB', colorShabbatEnabled: true, shabbatBgColor: '#EDE9FE',
      categoryColors: {
        'ימים מיוחדים': '#FDE68A', 'ימי שנה': '#FED7AA', 'אירועים': '#FECACA', 'חגים וחופשות': '#C7D2FE',
        'פעילות אחרת': '#E9D5FF', 'יציאות וטיולים': '#BBF7D0', 'בגרויות /מבחן מעבר': '#FBCFE8',
      },
    },
  },
];

export const DEFAULT_EMPTY_CELLS = {
  mode: 'clean' as 'clean' | 'official_logo' | 'custom_image',
  customImageDataUrl: null as string | null,
  fitMode: 'contain' as 'contain' | 'cover',
  scalePercent: 100,
  opacityPercent: 90,
  applyGlobalToEmptyDays: false,
  showLogoOnEmptyShabbat: false,
  blendLogoBg: true,
};
export type EmptyCellsConfig = typeof DEFAULT_EMPTY_CELLS;

export const DEFAULT_SLIDESHOW = {
  forceActive: false,
  globalStopped: false,
  commandTimestamp: 0,
  kioskHardReloadMinutes: 0,
  screenAutoFullscreen: false,
  screenRefreshMode: 'fullscreen_seamless',
  screenForceReloadTs: 0,
  screenHideCursor: false,
  scheduleEnabled: false,
  scheduleDaysMask: '1111110',
  scheduleStartTime: '08:00',
  scheduleEndTime: '22:00',
  transitionEffect: 'auto',
  defaultDurationSeconds: 10,
  showClockOverlay: true,
};
export type SlideshowConfig = typeof DEFAULT_SLIDESHOW;

/** Darken a hex colour by a factor. */
export function darken(hex: string, factor = 0.88): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return hex;
  const c = (i: number) => Math.max(0, Math.round(parseInt(h.slice(i, i + 2), 16) * factor)).toString(16).padStart(2, '0');
  return `#${c(0)}${c(2)}${c(4)}`;
}

/** Pick dark or white text for a background. */
export function contrastText(hex: string): string {
  const h = hex.replace('#', '');
  if (h.length !== 6) return '#1E293B';
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? '#1F2937' : '#FFFFFF';
}

export function normalizeCategory(cat: string): string {
  if (DEFAULT_CATEGORY_STYLES[cat]) return cat;
  const t = (cat || '').trim();
  if (t.includes('בגרויות') || t.includes('מבחן')) return 'בגרויות /מבחן מעבר';
  if (t.includes('יציאות') || t.includes('טיול')) return 'יציאות וטיולים';
  if (t.includes('פעילות')) return 'פעילות אחרת';
  if (t.includes('חגים') || t.includes('חופש')) return 'חגים וחופשות';
  if (t.includes('אירוע')) return 'אירועים';
  if (t.includes('שנה') || t.includes('פטירת')) return 'ימי שנה';
  return 'ימים מיוחדים';
}

export function categoryStyle(cat: string, custom?: Record<string, string>): CategoryStyle {
  const n = normalizeCategory(cat);
  const c = custom?.[n];
  const d = DEFAULT_CATEGORY_STYLES[n] ?? DEFAULT_CATEGORY_STYLES['ימים מיוחדים'];
  if (!c || c.toUpperCase() === d.bg.toUpperCase()) return d;
  return { bg: c, text: contrastText(c), badgeBg: darken(c, 0.86) };
}

export function classList(theme?: Partial<ThemeSettings>): string[] {
  const t = theme?.customClasses;
  if (!Array.isArray(t) || t.length === 0) return [...DEFAULT_CLASSES];
  const n = t.map((e) => (typeof e === 'string' ? e.trim().slice(0, 60) : '')).filter((e) => e.length > 0 && e !== 'הכול');
  return n.length > 0 ? Array.from(new Set(n)) : [...DEFAULT_CLASSES];
}

export function filterClassList(theme?: Partial<ThemeSettings>): string[] {
  return ['הכול', ...classList(theme)];
}

export function categoryLabel(cat: string, theme?: Partial<ThemeSettings>): string {
  const n = normalizeCategory(cat);
  const l = theme?.categoryLabels?.[n];
  return typeof l === 'string' && l.trim().length > 0 ? l.trim() : cat;
}

const WEEKDAYS_SHORT = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת קודש'];
const WEEKDAYS_FULL = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת קודש'];
const WEEKDAYS_LETTER = ['יום א׳', 'יום ב׳', 'יום ג׳', 'יום ד׳', 'יום ה׳', 'יום ו׳', 'שבת קודש'];

export function weekdayNames(format?: string): string[] {
  return format === 'full' ? WEEKDAYS_FULL : format === 'letter' ? WEEKDAYS_LETTER : WEEKDAYS_SHORT;
}

export function mergeTheme(t: unknown): ThemeSettings {
  const o = (t && typeof t === 'object' ? t : {}) as Partial<ThemeSettings>;
  return {
    ...DEFAULT_THEME,
    ...o,
    categoryColors: { ...DEFAULT_THEME.categoryColors, ...(o.categoryColors || {}) },
    categoryLabels: { ...(o.categoryLabels || {}) },
    customClasses: classList(o),
  } as ThemeSettings;
}

/** Soft pastel colour for a day; neighbouring days (side by side and above/below) always differ. */
const PASTELS = ['#FDE2E4', '#FFF1C1', '#D8F3DC', '#DBEAFE', '#EDE9FE', '#FCE7F3', '#E0F2FE', '#FEF3C7', '#DCFCE7', '#F3E8FF', '#FFE4E6', '#ECFCCB', '#CFFAFE', '#FAE8FF', '#FEF9C3', '#E0E7FF', '#FFEDD5', '#D1FAE5', '#FBCFE8', '#DDD6FE', '#BBF7D0', '#FED7AA', '#BAE6FD', '#FECDD3', '#D9F99D', '#C7D2FE', '#FDE68A', '#A7F3D0', '#E9D5FF', '#FECACA', '#99F6E4', '#F5D0FE', '#BFDBFE', '#FEF08A', '#E2E8F0'];
export function pastelFor(iso: string): string {
  const day = Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
  return PASTELS[(((day * 11) % PASTELS.length) + PASTELS.length) % PASTELS.length];
}
