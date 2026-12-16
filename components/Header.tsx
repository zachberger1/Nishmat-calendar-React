'use client';

import {
  CalendarDays, CalendarRange, Check, ChevronLeft, ChevronRight, Eye, Funnel, LayoutGrid, List, Lock,
  Maximize2, Minimize2, Palette, Play, Plus, Presentation, RotateCw, Settings, ShieldCheck, Square, Type, X,
} from 'lucide-react';
import Logo from './Logo';
import type { ThemeSettings } from '@/lib/theme';
import { CATEGORIES, categoryLabel, categoryStyle, filterClassList } from '@/lib/theme';
import type { SaveState } from '@/lib/client/useCalendar';

export type ViewMode = 'month' | 'rolling' | 'list' | 'year';
export type ControlTab = 'events_ticker' | 'slideshow' | 'poster' | 'design' | 'sync_security';

const WEEKDAYS = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת קודש'];

function clockParts(d: Date, h24 = true) {
  const h = d.getHours();
  const hh = h24 ? String(h).padStart(2, '0') : String(h % 12 || 12);
  return {
    hm: `${hh}:${String(d.getMinutes()).padStart(2, '0')}`,
    sec: String(d.getSeconds()).padStart(2, '0'),
    ampm: h24 ? '' : h < 12 ? 'לפנה״צ' : 'אחה״צ',
    gregDate: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`,
    weekday: WEEKDAYS[d.getDay()] || '',
  };
}

export interface HeaderProps {
  now: Date;
  hebrewTodayLabel: string;
  monthTitle: string;
  yearTitle: string;
  viewMode: ViewMode;
  onChangeViewMode: (v: ViewMode) => void;
  viewHYear: number;
  viewHMonth: number;
  isCurrentRealMonth: boolean;
  isCurrentRealYear: boolean;
  dropdownMonths: { hYear: number; hMonth: number; label: string }[];
  dropdownYears: { hYear: number; label: string }[];
  theme: ThemeSettings;
  selectedClass: string;
  onChangeSelectedClass: (c: string) => void;
  categoryFilter: string | null;
  onChangeCategoryFilter: (c: string | null) => void;
  onClearFilters: () => void;
  onStepMonth: (d: number) => void;
  onSelectMonth: (y: number, m: number) => void;
  onStepYear: (d: number) => void;
  onSelectYear: (y: number) => void;
  onJumpToday: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onHiddenPinTrigger: () => void;
  slidesCount: number;
  activeSlidesCount: number;
  broadcastActive: boolean;
  onStartSlideshowLocal: () => void;
  onBroadcastStart: () => void;
  onBroadcastStop: () => void;
  onOpenControlCenter: (tab: ControlTab, section?: string) => void;
  isAdmin: boolean;
  onLock: () => void;
  saveState: SaveState;
  onOpenNewEvent: () => void;
}

export default function Header(p: HeaderProps) {
  const t = p.theme;
  const scale = (t.globalFontScalePercent || 100) / 100;
  const clock = clockParts(p.now, t.clockUse24Hour !== false);
  const clockPx = Math.round((t.clockFontSizePx || 34) * scale);
  const secPx = Math.max(13, Math.round(clockPx * 0.52));
  const classes = filterClassList(t);
  const filterActive = p.categoryFilter !== null || p.selectedClass !== 'הכול';
  const notOnToday = p.viewMode === 'year' ? !p.isCurrentRealYear : p.viewMode === 'rolling' ? false : !p.isCurrentRealMonth || p.viewMode !== 'month';
  const base = p.viewMode === 'month' || p.viewMode === 'rolling' ? p.monthTitle : p.viewMode === 'year' ? p.yearTitle : 'תצוגת רשימה כרונולוגית';
  const title =
    t.headerTitleMode === 'month_only'
      ? base
      : t.headerTitleMode === 'custom'
        ? `${(t.headerCustomTitle || 'ישיבת נשמת התורה').trim()} – ${base}`
        : p.viewMode === 'rolling'
          ? `שבועות קרובים – ${p.monthTitle}`
          : p.viewMode === 'month'
            ? `לוח שנה חודשי – ${p.monthTitle}`
            : p.viewMode === 'year'
              ? `לוח שנה שנתי – ${p.yearTitle}`
              : 'לוח שנה – תצוגת רשימה כרונולוגית';
  const clockColor = t.clockTextColor || '#0F172A';
  const cardBg = t.headerCardBgColor || '#FFFFFF';
  const titleColor = t.titleTextColor || '#0F172A';
  const logoAlt = (t.headerCustomTitle || 'ישיבת נשמת התורה').trim();

  const tab = (mode: ViewMode, label: string, Icon: typeof CalendarDays, title?: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={p.viewMode === mode}
      onClick={() => p.onChangeViewMode(mode)}
      title={title}
      className={`h-6 px-2.5 rounded-md text-[11.5px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${p.viewMode === mode ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/80' : 'text-slate-600 hover:text-slate-900'}`}
    >
      <Icon className="w-3 h-3" />
      {label}
    </button>
  );

  const stepper = (kind: 'month' | 'year', mobile = false) => {
    const prev = kind === 'month' ? () => p.onStepMonth(-1) : () => p.onStepYear(-1);
    const next = kind === 'month' ? () => p.onStepMonth(1) : () => p.onStepYear(1);
    const btn = mobile
      ? 'w-9 h-8 rounded-lg text-slate-700 active:bg-slate-200 flex items-center justify-center shrink-0'
      : 'w-6 h-6 rounded-md text-slate-600 hover:text-slate-900 hover:bg-white flex items-center justify-center transition-colors cursor-pointer';
    const sel = mobile
      ? 'font-board-heading flex-1 min-w-0 bg-transparent text-center text-[15px] font-extrabold text-slate-900 outline-none truncate'
      : 'h-6 rounded-md bg-transparent hover:bg-white px-2 text-xs font-bold text-slate-800 outline-none cursor-pointer transition-colors';
    const prevLabel = kind === 'month' ? 'חודש קודם' : 'שנה קודמת';
    const nextLabel = kind === 'month' ? 'חודש הבא' : 'שנה הבאה';
    return (
      <div className={mobile ? 'flex-1 min-w-0 flex items-center justify-between gap-1 bg-slate-50 border border-slate-200/90 rounded-xl h-10 px-1' : 'inline-flex items-center gap-1 bg-slate-50/90 border border-slate-200/90 rounded-lg p-0.5'}>
        <button type="button" onClick={prev} className={btn} aria-label={prevLabel} title={prevLabel}>
          <ChevronRight className="w-4 h-4" />
        </button>
        {kind === 'month' ? (
          <select
            aria-label="בחירת חודש עברי"
            value={`${p.viewHYear}-${p.viewHMonth}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              p.onSelectMonth(y, m);
            }}
            className={sel}
          >
            {p.dropdownMonths.map((o) => (
              <option key={`${o.hYear}-${o.hMonth}`} value={`${o.hYear}-${o.hMonth}`}>
                {o.label}
              </option>
            ))}
          </select>
        ) : (
          <select aria-label="בחירת שנה עברית" value={p.viewHYear} onChange={(e) => p.onSelectYear(Number(e.target.value))} className={sel}>
            {p.dropdownYears.map((o) => (
              <option key={o.hYear} value={o.hYear}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <button type="button" onClick={next} className={btn} aria-label={nextLabel} title={nextLabel}>
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-1.5 shrink-0">
      {/* Desktop header */}
      <header style={{ backgroundColor: cardBg }} className="hidden md:grid relative overflow-hidden rounded-2xl border border-slate-200/90 px-4 py-2 grid-cols-[1fr_auto_1fr] items-center gap-3 shadow-[0_6px_24px_-8px_rgba(15,23,42,0.08)] transition-colors duration-200">
        <div aria-hidden="true" style={{ background: `linear-gradient(90deg, ${t.todayBorderColor}, ${t.headerBarColor}, ${t.todayBorderColor})` }} className="absolute inset-x-0 top-0 h-[3px] opacity-90" />
        <div className="flex items-center justify-start gap-2.5 min-w-0 shrink-0">
          {t.logoVisible === false ? (
            <button type="button" tabIndex={-1} onClick={p.onHiddenPinTrigger} aria-hidden="true" className="w-10 h-8 opacity-0 bg-transparent border-0 p-0 cursor-default shrink-0 focus:outline-none" />
          ) : (
            <Logo onClick={p.onHiddenPinTrigger} isAdminUnlocked={p.isAdmin} heightPx={t.logoHeightPx} customLogoUrl={t.customHeaderLogoUrl} altText={logoAlt} />
          )}
          <div className="flex items-center gap-1 bg-slate-100/80 border border-slate-200/80 rounded-xl p-1">
            {p.activeSlidesCount > 0 && !p.broadcastActive && (
              <button type="button" onClick={p.onStartSlideshowLocal} className="h-7 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all shadow-2xs cursor-pointer" title="הצג מצגת לעצמך במסך זה בלבד">
                <Play className="w-3 h-3 fill-current" />
                <span>מצגת</span>
              </button>
            )}
            <button type="button" onClick={p.onRefresh} className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white flex items-center justify-center transition-colors cursor-pointer" aria-label="רענן לוח" title="רענן וסנכרן נתונים בזמן אמת">
              <RotateCw className={`w-3.5 h-3.5 ${p.refreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={p.onToggleFullscreen}
              className={`h-7 px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${p.isFullscreen ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white'}`}
              aria-label={p.isFullscreen ? 'צא ממסך מלא' : 'מסך מלא'}
            >
              {p.isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{p.isFullscreen ? 'צא ממסך מלא' : 'מסך מלא'}</span>
            </button>
            {p.isAdmin && (
              <button type="button" onClick={() => p.onOpenControlCenter('design', 'header')} className="h-7 px-2 rounded-lg text-blue-700 hover:bg-white text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer" title="ערוך כותרת, לוגו ושעון">
                <Palette className="w-3 h-3" />
                <span>עיצוב כותרת</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center text-center min-w-0 px-2">
          <h1 style={{ fontSize: `${Math.round(t.titleFontSizePx * scale)}px`, color: titleColor }} className="font-board-heading font-extrabold tracking-tight whitespace-nowrap leading-tight">
            {title}
          </h1>
          {t.headerSubtitle && t.headerSubtitle.trim() !== '' && <p className="text-xs font-bold text-slate-500 leading-tight mt-0.5 truncate max-w-md">{t.headerSubtitle}</p>}
          <div className="flex items-center justify-center gap-2 mt-1.5 flex-wrap">
            <div role="tablist" aria-label="בחירת תצוגת לוח" className="inline-flex items-center bg-slate-100 border border-slate-200/90 rounded-lg p-0.5 shadow-2xs">
              {tab('month', 'חודש', CalendarDays)}
              {tab('rolling', 'שבועות קרובים', CalendarRange, 'תצוגת 4 שבועות חכמה ומתגלגלת (שני חודשים)')}
              {tab('list', 'רשימה', List)}
              {tab('year', 'שנה', LayoutGrid)}
            </div>
            {p.viewMode === 'rolling' && (
              <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200/90 rounded-lg px-2.5 py-0.5 text-xs font-bold text-amber-900 shadow-2xs">
                <CalendarRange className="w-3 h-3 text-amber-700" />
                <span>גלילה שבועית · 4 שבועות רצופים</span>
              </div>
            )}
            {p.viewMode === 'month' && stepper('month')}
            {p.viewMode === 'year' && stepper('year')}
            <button
              type="button"
              onClick={p.onJumpToday}
              title="מעבר מיידי לחודש ולמשבצת של היום"
              style={notOnToday ? { backgroundColor: t.todayBorderColor } : undefined}
              className={`h-7 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${notOnToday ? 'text-white shadow-xs hover:brightness-110' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200/90'}`}
            >
              היום
            </button>
            {filterActive && (
              <button type="button" onClick={p.onClearFilters} className="h-7 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer" title="נקה סינון פעיל">
                <span>סינון: {[p.categoryFilter ? categoryLabel(p.categoryFilter, t) : null, p.selectedClass === 'הכול' ? null : p.selectedClass].filter(Boolean).join(' · ')}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end min-w-0 shrink-0">
          {t.clockVisible !== false && (
            <button type="button" onClick={p.onJumpToday} title="קפוץ לתאריך של היום בלוח" className="group flex flex-col items-end leading-none text-left bg-transparent border-0 shadow-none px-1 py-0.5 rounded-lg hover:opacity-75 transition-opacity cursor-pointer">
              <div dir="ltr" style={{ color: clockColor }} className="font-clock font-bold flex items-baseline tracking-tight select-none tabular-nums">
                <span style={{ fontSize: `${clockPx}px`, lineHeight: 1 }} className="font-extrabold tracking-tight">
                  {clock.hm}
                </span>
                {t.clockShowSeconds && (
                  <span style={{ fontSize: `${secPx}px`, lineHeight: 1, color: t.todayBorderColor }} className="font-bold ml-1 opacity-90">
                    :{clock.sec}
                  </span>
                )}
                {clock.ampm && (
                  <span dir="rtl" className="text-[11px] font-bold ml-1.5 opacity-75">
                    {clock.ampm}
                  </span>
                )}
              </div>
              {t.clockShowDate !== false && (
                <div style={{ color: clockColor }} className="mt-1 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap opacity-85">
                  {t.clockShowWeekday !== false && (
                    <>
                      <span style={{ color: t.todayBorderColor }} className="font-extrabold">
                        {clock.weekday}
                      </span>
                      <span aria-hidden="true" className="opacity-35">
                        ·
                      </span>
                    </>
                  )}
                  <span className="font-bold">{p.hebrewTodayLabel}</span>
                  {t.clockShowGregorian !== false && (
                    <>
                      <span aria-hidden="true" className="opacity-35">
                        ·
                      </span>
                      <span className="tabular-nums opacity-75">{clock.gregDate}</span>
                    </>
                  )}
                </div>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Mobile header */}
      <header style={{ backgroundColor: cardBg }} className="flex md:hidden flex-col gap-1.5 rounded-2xl border border-slate-200/90 px-3 py-2 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.07)] relative overflow-hidden">
        <div aria-hidden="true" style={{ background: `linear-gradient(90deg, ${t.todayBorderColor}, ${t.headerBarColor})` }} className="absolute inset-x-0 top-0 h-[3px]" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {t.logoVisible === false ? (
              <button type="button" tabIndex={-1} onClick={p.onHiddenPinTrigger} style={{ color: titleColor }} className="font-board-heading text-sm font-extrabold truncate text-right bg-transparent border-0 p-0 cursor-default focus:outline-none">
                {logoAlt}
              </button>
            ) : (
              <Logo onClick={p.onHiddenPinTrigger} isAdminUnlocked={p.isAdmin} heightPx={36} customLogoUrl={t.customHeaderLogoUrl} altText={logoAlt} />
            )}
            {p.isAdmin && (
              <button type="button" onClick={p.onLock} className="h-8 px-2.5 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 shrink-0" title="נעל מצב ניהול">
                <Lock className="w-3 h-3" />
                <span>נעל</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button type="button" onClick={p.onRefresh} className="w-9 h-9 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 flex items-center justify-center" aria-label="רענן לוח">
              <RotateCw className={`w-4 h-4 ${p.refreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>
            <button type="button" onClick={p.onToggleFullscreen} className="w-9 h-9 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 flex items-center justify-center" aria-label="מסך מלא">
              {p.isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            {t.clockVisible !== false && (
              <button type="button" onClick={p.onJumpToday} className="flex flex-col items-end bg-transparent border-0 shadow-none pl-0.5 pr-1 py-0.5">
                <div dir="ltr" style={{ color: clockColor }} className="font-clock font-extrabold text-base leading-none tabular-nums flex items-baseline">
                  <span>{clock.hm}</span>
                  {t.clockShowSeconds && (
                    <span style={{ color: t.todayBorderColor }} className="text-[10px] font-bold ml-0.5">
                      :{clock.sec}
                    </span>
                  )}
                </div>
                {t.clockShowDate !== false && (
                  <span style={{ color: clockColor }} className="text-[10.5px] font-bold opacity-80 leading-tight mt-0.5 whitespace-nowrap">
                    {p.hebrewTodayLabel}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between gap-1.5">
            {p.viewMode === 'year' ? (
              stepper('year', true)
            ) : p.viewMode === 'list' ? (
              <div className="flex-1 min-w-0 flex items-center px-2.5 h-10 bg-slate-50 border border-slate-200/90 rounded-xl">
                <span className="font-board-heading text-xs font-extrabold text-slate-800 truncate">רשימת אירועים כרונולוגית</span>
              </div>
            ) : (
              stepper('month', true)
            )}
            <button
              type="button"
              onClick={p.onJumpToday}
              style={notOnToday ? { backgroundColor: t.todayBorderColor } : undefined}
              className={`h-10 px-3.5 rounded-xl text-xs font-extrabold shrink-0 transition-colors ${notOnToday ? 'text-white shadow-2xs' : 'bg-slate-100 text-slate-800 border border-slate-200'}`}
            >
              היום
            </button>
          </div>
          {p.isAdmin && (
            <div className="grid grid-cols-4 gap-1 bg-slate-100 p-0.5 rounded-xl">
              {(
                [
                  ['month', 'חודש', CalendarDays],
                  ['rolling', 'מתגלגל', CalendarRange],
                  ['list', 'רשימה', List],
                  ['year', 'שנה', LayoutGrid],
                ] as const
              ).map(([m, label, Icon]) => (
                <button key={m} type="button" onClick={() => p.onChangeViewMode(m)} className={`min-h-[34px] rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors ${p.viewMode === m ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {filterActive && (
          <button type="button" onClick={p.onClearFilters} className="w-full py-1.5 px-2.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold flex items-center justify-between">
            <span className="truncate">סינון פעיל: {[p.categoryFilter, p.selectedClass === 'הכול' ? null : p.selectedClass].filter(Boolean).join(' · ')}</span>
            <X className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}
        {p.broadcastActive && p.isAdmin && (
          <button type="button" onClick={p.onBroadcastStop} className="w-full min-h-[40px] rounded-xl bg-red-600 active:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap">
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>מצגת משודרת כעת · לחץ לעצירה בכל המסכים</span>
          </button>
        )}
      </header>

      {t.showHeaderFilterBar && (
        <div className="bg-white/95 rounded-xl border border-slate-200/90 px-2.5 py-1.5 flex items-center justify-between gap-2 overflow-x-auto cell-scroll shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <Funnel className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <div role="group" aria-label="סינון לפי שיעור" className="inline-flex items-center gap-0.5 bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
              {classes.map((c) => (
                <button key={c} type="button" onClick={() => p.onChangeSelectedClass(c)} className={`h-6 px-2 rounded-md text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${p.selectedClass === c ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-700 hover:bg-white'}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="סינון לפי קטגוריה" className="flex items-center gap-1 shrink-0">
            <button type="button" onClick={() => p.onChangeCategoryFilter(null)} className={`h-6 px-2 rounded-md text-[11px] font-bold border whitespace-nowrap transition-colors cursor-pointer ${p.categoryFilter === null ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
              כל הקטגוריות
            </button>
            {CATEGORIES.map((c) => {
              const st = categoryStyle(c, t.categoryColors);
              const on = p.categoryFilter === c;
              return (
                <button key={c} type="button" onClick={() => p.onChangeCategoryFilter(on ? null : c)} style={{ backgroundColor: st.bg, color: st.text }} className={`h-6 px-2 rounded-md text-[11px] font-bold border whitespace-nowrap transition-all cursor-pointer ${on ? 'ring-2 ring-slate-900 border-slate-900' : 'border-black/10 opacity-85 hover:opacity-100'}`}>
                  {categoryLabel(c, t)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {p.isAdmin && (
        <div className="hidden md:flex bg-white rounded-xl border border-slate-200/90 px-3 py-1.5 items-center justify-between gap-2 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]">
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => p.onOpenControlCenter('slideshow')} className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shadow-xs transition-colors cursor-pointer">
              <Settings className="w-4 h-4" />
              <span>ניהול והגדרות</span>
            </button>
            <button type="button" onClick={() => p.onOpenControlCenter('design', 'fonts')} className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer">
              <Type className="w-3.5 h-3.5 text-blue-700" />
              <span>פונט ועיצוב</span>
            </button>
            <button type="button" onClick={() => p.onOpenControlCenter('sync_security')} className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>הרשאות ומסכים</span>
            </button>
            <button type="button" onClick={() => p.onOpenControlCenter('slideshow')} className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer">
              <Presentation className="w-3.5 h-3.5 text-indigo-700" />
              <span>מצגת ({p.slidesCount > 0 ? `${p.activeSlidesCount}/${p.slidesCount}` : '0'})</span>
            </button>
            <button type="button" onClick={p.onOpenNewEvent} className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shadow-2xs">
              <Plus className="w-3.5 h-3.5" />
              <span>הוסף (AI / ידני)</span>
            </button>
            {p.activeSlidesCount > 0 && (
              <button type="button" onClick={p.onStartSlideshowLocal} className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-950 border border-blue-200 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer" title="הצג את המצגת לעצמך במסך זה בלבד מבלי להשפיע על מסכים אחרים">
                <Eye className="w-3.5 h-3.5 text-blue-700" />
                <span>הצג רק לי</span>
              </button>
            )}
            {p.broadcastActive ? (
              <button type="button" onClick={p.onBroadcastStop} className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer" title="סגור ועצור את המצגת בכל המסכים והטלוויזיות">
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>עצור בכל המסכים</span>
              </button>
            ) : (
              p.activeSlidesCount > 0 && (
                <button type="button" onClick={p.onBroadcastStart} className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer" title="הפעל מצגת בכל המסכים המחוברים">
                  <Play className="w-3 h-3 fill-current" />
                  <span>שדר לכולם ({p.activeSlidesCount})</span>
                </button>
              )
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${p.saveState === 'error' ? 'bg-red-50 text-red-800 border-red-200' : 'bg-slate-50 text-slate-700 border-slate-200'}`} title="כל שינוי נשמר אוטומטית בשרת ומשודר לכל המסכים">
              <Check className={`w-3.5 h-3.5 ${p.saveState === 'error' ? 'text-red-600' : 'text-emerald-600'}`} />
              <span>{p.saveState === 'saving' ? 'שומר ומשדר...' : p.saveState === 'error' ? 'שגיאת שמירה' : 'נשמר אוטומטית'}</span>
            </span>
            <button type="button" onClick={p.onLock} className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer">
              <Lock className="w-3.5 h-3.5" />
              <span>נעל</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
