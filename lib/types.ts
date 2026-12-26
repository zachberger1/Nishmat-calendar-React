import type { EmptyCellsConfig, SlideshowConfig, ThemeSettings } from './theme';

export interface CalendarEvent {
  id: string;
  category: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  hebrewDateLabel: string;
  timeOfDay: string;
  targetClass: string;
  sortOrder?: number;
  isImportant?: boolean;
  /** Never sent to the students' board; only the teachers' page gets these. */
  teachersOnly?: boolean;
}

export interface SlotOverride {
  mode: 'blank' | 'official_logo' | 'custom_image';
  imageDataUrl?: string | null;
  fitMode: 'contain' | 'cover';
  scalePercent: number;
  opacityPercent: number;
  blendLogoBg?: boolean;
}

export interface CustomSlideDesign {
  templateId: string;
  badgeText: string;
  title: string;
  subtitle: string;
  bodyLines: string[];
  footerText: string;
  bgTheme: string;
  showLogo: boolean;
  fontScalePercent: number;
  bgImageUrl?: string;
}

export type SlideType = 'image' | 'video' | 'website' | 'live_calendar' | 'custom_slide';

export interface Slide {
  id: string;
  type: SlideType;
  title?: string;
  subtitle?: string;
  imageDataUrl?: string;
  videoUrl?: string;
  videoMuted?: boolean;
  /** Video slides: stay on screen for the whole video (default true). */
  videoPlayFull?: boolean;
  websiteUrl?: string;
  calendarScope?: 'current_month' | 'next_month' | 'upcoming_weeks';
  customSlideData?: CustomSlideDesign;
  durationSeconds?: number;
  fitMode?: 'contain' | 'cover';
  transitionEffect?: string;
  enabled?: boolean;
  sortOrder?: number;
}

/** A teacher who signed in to add events (admin list). */
export interface TeacherInfo {
  id: string;
  name: string;
  createdAt: string;
  lastEventAt: string | null;
  eventsAdded: number;
  signIns: number;
  revoked: boolean;
}

export interface CalendarState {
  events: CalendarEvent[];
  slides: Slide[];
  tickerMessage: string;
  themeSettings: ThemeSettings;
  emptyCellsConfig: EmptyCellsConfig;
  perSlotOverrides: Record<string, SlotOverride>;
  slideshowConfig: SlideshowConfig;
  autoRefreshMinutes: number;
  revision: number;
  updatedAt: string | null;
}

/** Settings keys stored in the calendar_settings table. */
export const SETTING_KEYS = [
  'tickerMessage',
  'themeSettings',
  'emptyCellsConfig',
  'perSlotOverrides',
  'slideshowConfig',
  'autoRefreshMinutes',
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
