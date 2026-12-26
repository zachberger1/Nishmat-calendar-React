'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Copy,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Palette,
  Pencil,
  Play,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { CalendarEvent, Slide } from '@/lib/types';
import type { EmptyCellsConfig, SlideshowConfig, ThemeSettings } from '@/lib/theme';
import { categoryLabel, categoryStyle } from '@/lib/theme';
import { hebrewDateLabel } from '@/lib/hebrew';
import type { ControlTab, ViewMode } from './Header';
import DesignPanel, { DESIGN_ZONES, type DesignZone } from './DesignPanel';
import SlideshowManager from './SlideshowManager';
import { AdminCodeForm, OwnerGate, OwnerSettings } from './OwnerGate';
import TeacherAccess from './TeacherAccess';

const TABS: { id: ControlTab; label: string }[] = [
  { id: 'slideshow', label: 'מצגת שקופיות' },
  { id: 'poster', label: 'כרזה מעוצבת' },
  { id: 'events_ticker', label: 'אירועים וכרוז' },
  { id: 'design', label: 'פונט ועיצוב' },
  { id: 'sync_security', label: 'הרשאות ומסכים' },
];

const REFRESH_OPTIONS: [number, string][] = [
  [0, 'כבוי'],
  [5, '5 דק׳'],
  [15, '15 דק׳'],
  [30, '30 דק׳'],
  [60, 'שעה'],
  [120, 'שעתיים'],
  [240, '4 שעות'],
];

export interface ControlCenterProps {
  isOpen: boolean;
  initialTab: ControlTab;
  initialZone: DesignZone;
  onClose: () => void;
  todayIso: string;
  events: CalendarEvent[];
  onOpenNewEvent: () => void;
  onEditEvent: (e: CalendarEvent) => void;
  onDuplicateEvent: (e: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onExportCsv: () => void;
  tickerMessage: string;
  onChangeTickerMessage: (m: string) => void;
  theme: ThemeSettings;
  onPatchTheme: (p: Partial<ThemeSettings>) => void;
  onReplaceTheme: (t: ThemeSettings) => void;
  viewMode: ViewMode;
  onChangeViewMode: (v: ViewMode) => void;
  selectedClass: string;
  onChangeSelectedClass: (c: string) => void;
  categoryFilter: string;
  onChangeCategoryFilter: (c: string) => void;
  emptyCells: EmptyCellsConfig;
  slotOverridesCount: number;
  onPatchEmptyCells: (p: Partial<EmptyCellsConfig>) => void;
  onClearAllSlotOverrides: () => void;
  logoSrc: string;
  slides: Slide[];
  slideshowConfig: SlideshowConfig;
  isSlideshowActiveNow: boolean;
  onSaveSlides: (s: Slide[]) => void;
  onDeleteSlide: (id: string) => void;
  onPatchSlideshowConfig: (p: Partial<SlideshowConfig>) => void;
  onPreviewSlideshow: (slideId?: string) => void;
  onBroadcastStartAll: () => void;
  onBroadcastStopAll: () => void;
  autoRefreshMinutes: number;
  onChangeAutoRefreshMinutes: (m: number) => void;
  onSyncNow: () => void;
  isScreenDisplayMode: boolean;
  onToggleScreenDisplayMode: (on: boolean) => void;
  onTriggerRemoteF5: () => void;
  onTriggerLocalF5: () => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (f: File) => void;
  onLock: () => void;
  onError: (m: string) => void;
  onToast: (m: string) => void;
}

export default function ControlCenter(p: ControlCenterProps) {
  const [tab, setTab] = useState<ControlTab>(p.initialTab);
  const [zone, setZone] = useState<DesignZone>(p.initialZone);
  const [q, setQ] = useState('');
  const [showPast, setShowPast] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [customMinutes, setCustomMinutes] = useState('');
  const [owner, setOwner] = useState(false); // private code entered on this device

  useEffect(() => {
    if (p.isOpen) {
      setTab(p.initialTab);
      setZone(p.initialZone);
    }
  }, [p.isOpen, p.initialTab, p.initialZone]);

  const { onClose, isOpen } = p;
  useEffect(() => {
    if (!isOpen) return;
    let on = true;
    fetch('/api/owner', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => on && setOwner(d.owner === true))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const list = useMemo(() => {
    const term = q.trim();
    return [...p.events]
      .filter((e) => showPast || e.endDate >= p.todayIso)
      .filter((e) => !term || e.title.includes(term) || e.targetClass?.includes(term) || e.category.includes(term) || e.timeOfDay?.includes(term))
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [p.events, q, showPast, p.todayIso]);

  if (!p.isOpen) return null;
  const cfg = p.slideshowConfig;

  return (
    <div role="dialog" aria-modal="true" aria-label="הגדרות ועיצוב הלוח" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4 no-print" onClick={p.onClose}>
      <div dir="rtl" onClick={(e) => e.stopPropagation()} className="bg-slate-50 text-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-300 w-full sm:max-w-4xl h-[94dvh] sm:h-[88dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="bg-white border-b border-slate-200 px-4 pt-3 pb-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-blue-600" />
              <h2 className="text-base sm:text-lg font-extrabold">הגדרות ועיצוב הלוח</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={p.onOpenNewEvent} className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                <CalendarPlus className="w-4 h-4" />
                <span className="hidden sm:inline">אירוע חדש</span>
              </button>
              {p.isSlideshowActiveNow ? (
                <button type="button" onClick={p.onBroadcastStopAll} className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">עצור מצגת</span>
                </button>
              ) : (
                <button type="button" disabled={!p.slides.some((s) => s.enabled !== false)} onClick={p.onBroadcastStartAll} className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span className="hidden sm:inline">הפעל מצגת</span>
                </button>
              )}
              {owner && (
              <a href="/phone" target="_blank" rel="noopener" aria-label="לוח המורים (נפתח בחלון חדש)" title="לוח המורים" className="h-9 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">לוח המורים</span>
              </a>
              )}
              <button type="button" onClick={p.onClose} aria-label="סגור" className="h-9 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">סגור</span>
              </button>
            </div>
          </div>
          <div className="flex gap-1 mt-2.5 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`h-9 px-3.5 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer ${tab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                {t.label}
              </button>
            ))}
          </div>
          {tab === 'design' && (
            <div className="flex gap-1 mt-1.5 overflow-x-auto pb-0.5">
              {DESIGN_ZONES.map((z) => (
                <button key={z.id} type="button" onClick={() => setZone(z.id)} className={`h-7 px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${zone === z.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                  {z.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {tab === 'events_ticker' && (
            <div className="space-y-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">הודעת כרוז בתחתית המסך</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('design');
                      setZone('ticker');
                    }}
                    className="h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    עיצוב הכרוז
                  </button>
                </div>
                <textarea rows={2} defaultValue={p.tickerMessage} key={p.tickerMessage} onBlur={(e) => e.target.value !== p.tickerMessage && p.onChangeTickerMessage(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium" />
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש אירוע..." className="w-full h-9 rounded-lg border border-slate-300 pr-8 pl-2 text-sm" />
                  </div>
                  <label className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
                    הצג גם אירועים שעברו
                  </label>
                  <button type="button" onClick={p.onExportCsv} className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Download className="w-3.5 h-3.5" />
                    קובץ CSV
                  </button>
                  <button type="button" onClick={p.onOpenNewEvent} className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                    <CalendarPlus className="w-3.5 h-3.5" />
                    הוסף אירוע
                  </button>
                </div>
                {list.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">לא נמצאו אירועים.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {list.map((e) => {
                      const st = categoryStyle(e.category, p.theme.categoryColors);
                      return (
                        <li key={e.id} className="flex items-center gap-2 py-1.5">
                          <span style={{ backgroundColor: st.bg }} className="w-2 self-stretch rounded-full shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {e.isImportant && <span className="text-amber-600">★ </span>}
                              {e.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {hebrewDateLabel(e.startDate)}
                              {e.endDate !== e.startDate && ` – ${hebrewDateLabel(e.endDate)}`} <span className="text-slate-300">·</span> {e.timeOfDay} <span className="text-slate-300">·</span> {e.targetClass} <span className="text-slate-300">·</span>{' '}
                              <span style={{ color: st.text, backgroundColor: st.bg }} className="px-1 rounded">
                                {categoryLabel(e.category, p.theme)}
                              </span>
                            </div>
                          </div>
                          <button type="button" title="שכפל אירוע זה" onClick={() => p.onDuplicateEvent(e)} className="h-8 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                            <Copy className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">שכפל</span>
                          </button>
                          <button type="button" onClick={() => p.onEditEvent(e)} className="h-8 px-2 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                            <Pencil className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">ערוך</span>
                          </button>
                          {confirmDel === e.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                p.onDeleteEvent(e.id);
                                setConfirmDel(null);
                              }}
                              className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              אשר
                            </button>
                          ) : (
                            <button type="button" onClick={() => setConfirmDel(e.id)} aria-label="מחק" className="h-8 w-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 flex items-center justify-center cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}

          {(tab === 'slideshow' || tab === 'poster') && (
            <SlideshowManager
              view={tab === 'poster' ? 'poster' : 'slides'}
              onOpenPoster={() => setTab('poster')}
              slides={p.slides}
              config={cfg}
              isSlideshowActiveNow={p.isSlideshowActiveNow}
              logoUrl={p.theme.customHeaderLogoUrl || undefined}
              onSaveSlides={p.onSaveSlides}
              onDeleteSlide={p.onDeleteSlide}
              onPatchConfig={p.onPatchSlideshowConfig}
              onPreview={p.onPreviewSlideshow}
              onBroadcastStartAll={p.onBroadcastStartAll}
              onBroadcastStopAll={p.onBroadcastStopAll}
              onError={p.onError}
              onToast={p.onToast}
            />
          )}

          {tab === 'design' && (
            <DesignPanel
              zone={zone}
              theme={p.theme}
              emptyCells={p.emptyCells}
              slotOverridesCount={p.slotOverridesCount}
              tickerMessage={p.tickerMessage}
              logoSrc={p.logoSrc}
              viewMode={p.viewMode}
              selectedClass={p.selectedClass}
              categoryFilter={p.categoryFilter}
              onPatchTheme={p.onPatchTheme}
              onReplaceTheme={p.onReplaceTheme}
              onPatchEmptyCells={p.onPatchEmptyCells}
              onClearAllSlotOverrides={p.onClearAllSlotOverrides}
              onChangeTickerMessage={p.onChangeTickerMessage}
              onChangeViewMode={p.onChangeViewMode}
              onChangeSelectedClass={p.onChangeSelectedClass}
              onChangeCategoryFilter={p.onChangeCategoryFilter}
              onExportFullBackup={p.onExportFullBackup}
              onImportFullBackup={p.onImportFullBackup}
              onError={p.onError}
              onToast={p.onToast}
            />
          )}

          {tab === 'sync_security' && !owner && <OwnerGate onUnlock={() => setOwner(true)} />}
          {tab === 'sync_security' && owner && (
            <div className="space-y-3 text-xs">
              <TeacherAccess onToast={p.onToast} onError={p.onError} />
              <OwnerSettings onLocked={() => setOwner(false)} onToast={p.onToast} onError={p.onError} />

              <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  הרשאות ניהול (קוד כניסה משותף)
                </h3>
                <p className="text-slate-600 font-medium leading-relaxed">
                  כל מי שיודע את קוד הניהול יכול לערוך את הלוח מכל מכשיר — אין צורך להוסיף משתמשים אחד אחד. החלפת הקוד מנתקת מיד את כל מי שכבר נכנס, חוץ מהמכשיר הזה.
                </p>
                <AdminCodeForm onToast={p.onToast} onError={p.onError} />
                <button type="button" onClick={p.onLock} className="h-9 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <LogOut className="w-4 h-4" />
                  נעל עריכה במכשיר זה
                </button>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <Monitor className="w-4 h-4 text-blue-600" />
                  מצב מסך תצוגה קבוע (למסכים וטלוויזיות בלבד)
                </h3>
                <p className="text-slate-500 font-medium">כבוי כברירת מחדל · בשימוש רגיל השתמשו בכפתור &quot;מסך מלא&quot; הרגיל בראש הלוח</p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={p.isScreenDisplayMode} onChange={(e) => p.onToggleScreenDisplayMode(e.target.checked)} className="w-4 h-4" />
                  מסך זה הוא מסך תצוגה קבוע
                </label>
                <div className="flex gap-1.5 flex-wrap">
                  <button type="button" onClick={p.onTriggerRemoteF5} className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                    <RefreshCw className="w-4 h-4" />
                    בצע ריענון F5 במסכי התצוגה עכשיו
                  </button>
                  <button type="button" onClick={p.onTriggerLocalF5} className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
                    בדוק ריענון במסך זה
                  </button>
                </div>
                <span className="block font-bold text-slate-700">תדירות ריענון F5 אוטומטי (במכשירים שבהם מצב מסך פעיל):</span>
                <div className="flex gap-1 flex-wrap">
                  {REFRESH_OPTIONS.map(([m, l]) => (
                    <button key={m} type="button" onClick={() => p.onPatchSlideshowConfig({ kioskHardReloadMinutes: m })} className={`h-8 px-2.5 rounded-lg font-bold cursor-pointer ${cfg.kioskHardReloadMinutes === m ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}>
                      {l}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-600">או קבעו זמן מותאם אישית בדקות (0 = כבוי):</span>
                  <input type="number" min={0} max={1440} value={customMinutes} placeholder={String(cfg.kioskHardReloadMinutes)} onChange={(e) => setCustomMinutes(e.target.value)} className="w-20 h-8 rounded-lg border border-slate-300 px-2 tabular-nums" />
                  <span>דקות</span>
                  <button
                    type="button"
                    onClick={() => {
                      const n = Math.max(0, Math.min(1440, Math.round(Number(customMinutes) || 0)));
                      p.onPatchSlideshowConfig({ kioskHardReloadMinutes: n });
                      setCustomMinutes('');
                    }}
                    className="h-8 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
                  >
                    שמור
                  </button>
                </div>
                <span className="block font-bold text-slate-700">אופן ביצוע הריענון במצב מסך תצוגה:</span>
                {(
                  [
                    ['fullscreen_seamless', 'ריענון חלק בתוך מסך מלא (מומלץ)', 'מרענן את כל נתוני ותצוגת הלוח מבלי לצאת ממסך מלא'],
                    ['hard_reload', 'ריענון דפדפן קשיח (F5 מלא לדף)', 'טוען מחדש את כל כרטיסיית הדפדפן ומבקש חזרה למסך מלא'],
                  ] as const
                ).map(([v, l, h]) => (
                  <label key={v} className="flex items-start gap-2 cursor-pointer">
                    <input type="radio" name="refresh-mode" checked={cfg.screenRefreshMode === v} onChange={() => p.onPatchSlideshowConfig({ screenRefreshMode: v })} className="mt-0.5" />
                    <span>
                      <span className="block font-bold">{l}</span>
                      <span className="block text-slate-500">{h}</span>
                    </span>
                  </label>
                ))}
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={cfg.screenAutoFullscreen} onChange={(e) => p.onPatchSlideshowConfig({ screenAutoFullscreen: e.target.checked })} />
                  כניסה אוטומטית למסך מלא (במצב מסך תצוגה בלבד)
                </label>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={cfg.screenHideCursor} onChange={(e) => p.onPatchSlideshowConfig({ screenHideCursor: e.target.checked })} />
                  הסתרת סמן עכבר אוטומטית במצב מסך תצוגה
                </label>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2">
                <h3 className="text-sm font-extrabold">סנכרון נתונים שקט ברקע</h3>
                <p className="text-slate-500 font-medium">כל שינוי מגיע מיד לכל המסכים בזמן אמת (Supabase Realtime). בנוסף, בדיקת שינויים שוטפת:</p>
                <div className="flex gap-1 flex-wrap">
                  {(
                    [
                      [1, 'כל דקה'],
                      [2, 'כל 2 דקות'],
                      [5, 'כל 5 דקות'],
                      [10, 'כל 10 דקות'],
                    ] as const
                  ).map(([m, l]) => (
                    <button key={m} type="button" onClick={() => p.onChangeAutoRefreshMinutes(m)} className={`h-8 px-2.5 rounded-lg font-bold cursor-pointer ${p.autoRefreshMinutes === m ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200'}`}>
                      {l}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={p.onSyncNow} className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <RefreshCw className="w-4 h-4" />
                  סנכרן נתונים עכשיו
                </button>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
