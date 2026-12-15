import type { CustomSlideDesign, Slide } from './types';

export const POSTER_TEMPLATES: { id: string; label: string; defaultDesign: CustomSlideDesign }[] = [
  {
    id: 'announcement',
    label: 'הודעה חשובה',
    defaultDesign: {
      templateId: 'announcement',
      badgeText: 'הודעה חשובה לתלמידים',
      title: 'סדר לימוד מיוחד בהיכל בית המדרש',
      subtitle: 'בהשתתפות ראש הישיבה וצוות הר״מים שליט״א',
      bodyLines: ['סדר הכנה מרכזי יתקיים היום בשעה 19:30 בהיכל הישיבה', 'לאחר הסדר תתקיים שיחת חיזוק מרכזית לכלל השיעורים', 'נא להקפיד על הגעה בזמן ועם ספרי הלימוד'],
      footerText: 'ישיבת נשמת התורה · הנהלת הישיבה',
      bgTheme: 'royal_navy',
      showLogo: true,
      fontScalePercent: 100,
    },
  },
  {
    id: 'mazal_tov',
    label: 'ברכת מזל טוב',
    defaultDesign: {
      templateId: 'mazal_tov',
      badgeText: 'קול ששון וקול שמחה',
      title: 'ברכת מזל טוב חמה ולבבית',
      subtitle: 'לרגל השמחה הגדולה במשפחת הישיבה',
      bodyLines: ['יהי רצון שיזכו לבנות בית נאמן בישראל על אדני התורה והיראה', 'מתוך נחת, שמחה, בריאות והרחבת הדעת לאורך ימים ושנים טובות'],
      footerText: 'מאחלים באהבה · רבני ותלמידי ישיבת נשמת התורה',
      bgTheme: 'jerusalem_gold',
      showLogo: true,
      fontScalePercent: 105,
    },
  },
  {
    id: 'shiur',
    label: 'שיעור תורה / כינוס',
    defaultDesign: {
      templateId: 'shiur',
      badgeText: 'שיעור כללי מרכזי',
      title: 'שיעור עיון והלכה בהיכל הישיבה',
      subtitle: 'עיונים בסוגיות הנלמדות והלכות אקטואליות',
      bodyLines: ['השיעור יתקיים בעז״ה ביום רביעי לאחר תפילת מעריב', 'דפי מקורות יחולקו בכניסה להיכל בית המדרש'],
      footerText: 'ישיבת נשמת התורה · בית מדרש גבוה',
      bgTheme: 'beit_midrash',
      showLogo: true,
      fontScalePercent: 100,
    },
  },
  {
    id: 'shabbat',
    label: 'זמני שבת ותפילות',
    defaultDesign: {
      templateId: 'shabbat',
      badgeText: 'שבת קודש בישיבה',
      title: 'זמני תפילות וסדרי שבת קודש',
      subtitle: 'עונג שבת ודיבוק חברים בהיכל הישיבה',
      bodyLines: ['מנחה של ערב שבת וקבלת שבת: 20 דקות לאחר הדלקת נרות', 'שחרית של שבת קודש: 08:00 · סעודת שבת מרכזית לאחר התפילה', 'מנחה וסעודה שלישית ברוב עם · מעריב בצאת השבת'],
      footerText: 'שבת שלום ומבורך · ישיבת נשמת התורה',
      bgTheme: 'shabbat_sky',
      showLogo: true,
      fontScalePercent: 100,
    },
  },
  {
    id: 'schedule',
    label: 'לוח זמנים / מבחנים',
    defaultDesign: {
      templateId: 'schedule',
      badgeText: 'לוח זמנים מעודכן',
      title: 'מערכת סדרים ומבחני חזרה',
      subtitle: 'נא להיערך בהתאם לזמנים המפורטים',
      bodyLines: ['09:00 – סדר א׳ עיון בהיכל הישיבה', '13:15 – תפילת מנחה וארוחת צהריים', '15:30 – סדר ב׳ ומבחן מסכם לשיעורים'],
      footerText: 'בהצלחה רבה לכל התלמידים · נשמת התורה',
      bgTheme: 'emerald_torah',
      showLogo: true,
      fontScalePercent: 100,
    },
  },
];

export interface PosterTheme {
  label: string;
  bgCss: string;
  borderCss: string;
  accentGlow: string;
  kickerColor: string;
  titleColor: string;
  subtitleColor: string;
  bodyColor: string;
  cardSurface: string;
  swatch: string;
}

export const POSTER_THEMES: Record<string, PosterTheme> = {
  royal_navy: {
    label: 'כחול מלכותי (נשמת התורה)',
    bgCss: 'radial-gradient(circle at 22% 16%, #1e3a8a 0%, #0f172a 55%, #060a14 100%)',
    borderCss: 'rgba(250, 204, 21, 0.38)',
    accentGlow: 'rgba(59, 130, 246, 0.22)',
    kickerColor: '#fde047',
    titleColor: '#ffffff',
    subtitleColor: '#bfdbfe',
    bodyColor: '#f8fafc',
    cardSurface: 'rgba(15, 23, 42, 0.65)',
    swatch: '#0f172a',
  },
  jerusalem_gold: {
    label: 'זהב ואבן ירושלמית',
    bgCss: 'radial-gradient(circle at 80% 15%, #fef3c7 0%, #f5ebd6 52%, #e6d3b3 100%)',
    borderCss: 'rgba(146, 64, 14, 0.34)',
    accentGlow: 'rgba(217, 119, 6, 0.16)',
    kickerColor: '#92400e',
    titleColor: '#291809',
    subtitleColor: '#78350f',
    bodyColor: '#3b2310',
    cardSurface: 'rgba(255, 255, 255, 0.72)',
    swatch: '#d97706',
  },
  beit_midrash: {
    label: 'היכל התורה (חום־זהב עמוק)',
    bgCss: 'radial-gradient(circle at 50% 0%, #5c3419 0%, #2d180b 60%, #140a04 100%)',
    borderCss: 'rgba(251, 191, 36, 0.42)',
    accentGlow: 'rgba(245, 158, 11, 0.2)',
    kickerColor: '#fcd34d',
    titleColor: '#fffbeb',
    subtitleColor: '#fde68a',
    bodyColor: '#fef3c7',
    cardSurface: 'rgba(38, 19, 8, 0.66)',
    swatch: '#4a2c18',
  },
  shabbat_sky: {
    label: 'רקיע שבת מואר',
    bgCss: 'radial-gradient(circle at 50% 10%, #eff6ff 0%, #dbeafe 55%, #bfdbfe 100%)',
    borderCss: 'rgba(30, 58, 138, 0.25)',
    accentGlow: 'rgba(37, 99, 235, 0.14)',
    kickerColor: '#1d4ed8',
    titleColor: '#0f172a',
    subtitleColor: '#1e3a8a',
    bodyColor: '#1e293b',
    cardSurface: 'rgba(255, 255, 255, 0.78)',
    swatch: '#2563eb',
  },
  emerald_torah: {
    label: 'ירוק הדר וזית',
    bgCss: 'radial-gradient(circle at 25% 15%, #14532d 0%, #062e1e 60%, #031a11 100%)',
    borderCss: 'rgba(167, 243, 208, 0.35)',
    accentGlow: 'rgba(16, 185, 129, 0.2)',
    kickerColor: '#6ee7b7',
    titleColor: '#ffffff',
    subtitleColor: '#d1fae5',
    bodyColor: '#ecfdf5',
    cardSurface: 'rgba(6, 46, 30, 0.65)',
    swatch: '#14532d',
  },
};

export const TRANSITIONS: { id: string; label: string }[] = [
  { id: 'auto', label: 'מגוון אוטומטי' },
  { id: 'fade', label: 'עמעום' },
  { id: 'slide', label: 'החלקה' },
  { id: 'slide_up', label: 'החלקה למעלה' },
  { id: 'zoom3d', label: 'זום תלת־ממדי' },
  { id: 'curtain', label: 'וילון' },
  { id: 'flip', label: 'היפוך' },
  { id: 'wipe', label: 'מחיקה' },
  { id: 'kenburns', label: 'קן ברנס (תנועה איטית)' },
];

const AUTO_CYCLE = ['kenburns', 'fade', 'slide', 'zoom3d', 'slide_up', 'curtain', 'flip', 'wipe'];

export function transitionFor(slide: Slide, global: string, index: number): string {
  if (slide.transitionEffect && slide.transitionEffect !== 'default' && slide.transitionEffect !== 'auto') return slide.transitionEffect;
  if (global === 'auto' || slide.transitionEffect === 'auto') return AUTO_CYCLE[index % AUTO_CYCLE.length];
  return global;
}

import type { TargetAndTransition, Transition } from 'framer-motion';

type Variant = { initial: TargetAndTransition; animate: TargetAndTransition; exit: TargetAndTransition; transition: Transition };
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function transitionVariant(kind: string, dir: number): Variant {
  switch (kind) {
    case 'slide':
      return { initial: { x: dir > 0 ? '100%' : '-100%', opacity: 0 }, animate: { x: '0%', opacity: 1 }, exit: { x: dir > 0 ? '-100%' : '100%', opacity: 0 }, transition: { duration: 0.52, ease: EASE } };
    case 'slide_up':
      return { initial: { y: dir > 0 ? '100%' : '-100%', opacity: 0 }, animate: { y: '0%', opacity: 1 }, exit: { y: dir > 0 ? '-100%' : '100%', opacity: 0 }, transition: { duration: 0.52, ease: EASE } };
    case 'zoom3d':
      return { initial: { scale: 1.08, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 0.94, opacity: 0 }, transition: { duration: 0.55, ease: EASE } };
    case 'curtain':
      return { initial: { clipPath: 'inset(0% 50% 0% 50%)', opacity: 0.4 }, animate: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.58, ease: EASE } };
    case 'flip':
      return { initial: { rotateY: dir > 0 ? 45 : -45, opacity: 0 }, animate: { rotateY: 0, opacity: 1 }, exit: { rotateY: dir > 0 ? -45 : 45, opacity: 0 }, transition: { duration: 0.55, ease: EASE } };
    case 'wipe':
      return { initial: { clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)', opacity: 0.7 }, animate: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.52, ease: EASE } };
    case 'kenburns':
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.65, ease: [0.25, 0.1, 0.25, 1] } };
    default:
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.5, ease: [0.25, 0.1, 0.25, 1] } };
  }
}

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && id.length >= 6 ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && v.length >= 6) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) return parts[1];
    }
  } catch {
    /* not a URL */
  }
  return null;
}

/** Is the slideshow schedule active right now? daysMask is Sunday..Saturday ('1' = on). windowKey changes per window. */
export function scheduleState(
  cfg: { globalStopped?: boolean; scheduleEnabled: boolean; scheduleDaysMask: string; scheduleStartTime: string; scheduleEndTime: string },
  now: Date,
): { active: boolean; windowKey: string } {
  if (cfg.globalStopped || !cfg.scheduleEnabled) return { active: false, windowKey: '' };
  const mask = /^[01]{7}$/.test(cfg.scheduleDaysMask || '') ? cfg.scheduleDaysMask : '1111110';
  const toMin = (s: string) => {
    const m = /^(\d{2}):(\d{2})$/.exec(s || '');
    return m ? Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2])) : 0;
  };
  const mins = now.getHours() * 60 + now.getMinutes();
  const a = toMin(cfg.scheduleStartTime || '08:00');
  const b = toMin(cfg.scheduleEndTime || '22:00');
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const today = mask[now.getDay()] === '1';
  if (a === b) return { active: today, windowKey: today ? `${day(now)}-${a}` : '' };
  if (a < b) {
    const on = today && mins >= a && mins < b;
    return { active: on, windowKey: on ? `${day(now)}-${a}` : '' };
  }
  if (today && mins >= a) return { active: true, windowKey: `${day(now)}-${a}` };
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (mask[y.getDay()] === '1' && mins < b) return { active: true, windowKey: `${day(y)}-${a}` };
  return { active: false, windowKey: '' };
}
