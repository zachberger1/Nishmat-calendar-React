'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpLeft, BellRing, CalendarDays, PenLine, Plus, Sparkles, X } from 'lucide-react';
import type { CalendarEvent, SlotOverride } from '@/lib/types';
import type { DayCell, MonthCells } from '@/lib/hebrew';
import type { EmptyCellsConfig, ThemeSettings } from '@/lib/theme';
import { categoryLabel, categoryStyle } from '@/lib/theme';
import { slotKey } from '@/lib/board';

const LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

export interface YearMonth {
  hYear: number;
  hMonth: number;
  monthName: string;
  monthLabel: string;
  gregorianSpan: string;
  cells: MonthCells;
}

export default function YearView({
  hYear,
  months,
  todayIso,
  todayFocusSignal = 0,
  eventsByDate,
  theme: t,
  emptyCells: o,
  slotOverrides,
  logoSrc,
  isAdmin,
  onOpenMonth,
  onNewEventOnDate,
  onEditEvent,
}: {
  hYear: number;
  months: YearMonth[];
  todayIso: string;
  todayFocusSignal?: number;
  eventsByDate: Map<string, CalendarEvent[]>;
  theme: ThemeSettings;
  emptyCells: EmptyCellsConfig;
  slotOverrides: Record<string, SlotOverride>;
  logoSrc: string;
  isAdmin: boolean;
  onOpenMonth: (y: number, m: number) => void;
  onNewEventOnDate: (iso: string) => void;
  onEditEvent: (e: CalendarEvent) => void;
}) {
  const [picked, setPicked] = useState<{ cell: DayCell; hYear: number; hMonth: number; monthName: string } | null>(null);
  const [pulse, setPulse] = useState(false);
  const curRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (todayFocusSignal <= 0) return;
    setPulse(true);
    const a = setTimeout(() => curRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    const b = setTimeout(() => setPulse(false), 2200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [todayFocusSignal]);

  useEffect(() => {
    if (!picked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setPicked(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked]);

  const pickedEvents = (picked && eventsByDate.get(picked.cell.isoDate)) || [];
  const reduced = t.a11yReducedMotion || t.boardTransitionStyle === 'none';
  const globalSrc = o.mode === 'official_logo' ? logoSrc : o.mode === 'custom_image' && o.customImageDataUrl ? o.customImageDataUrl : null;
  const gOpacity = (o.opacityPercent ?? 30) / 100;
  const gScale = (o.scalePercent ?? 100) / 100;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto cell-scroll pr-0.5 pb-2">
      <motion.div
        key={hYear}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3"
      >
        {months.map((m) => {
          const isCur = m.cells.some((c) => c?.isoDate === todayIso);
          const seen = new Set<string>();
          for (const c of m.cells) if (c) for (const e of eventsByDate.get(c.isoDate) || []) seen.add(e.id);
          const count = seen.size;
          return (
            <div
              key={`${m.hYear}-${m.hMonth}`}
              ref={isCur ? curRef : undefined}
              className={`rounded-2xl bg-white/95 border transition-all flex flex-col overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.08)] ${isCur ? (pulse ? 'border-blue-600 ring-4 ring-blue-500/35' : 'border-blue-500/80 ring-1 ring-blue-500/20') : 'border-slate-200/90 hover:border-slate-300'}`}
            >
              <button
                type="button"
                onClick={() => onOpenMonth(m.hYear, m.hMonth)}
                style={{ background: `linear-gradient(135deg, ${t.headerBarColor} 0%, ${t.headerBarColor}DD 100%)` }}
                className="px-3.5 py-2.5 text-white flex items-center justify-between gap-2 text-right group cursor-pointer"
                title={`לחץ לפתיחת לוח חודש ${m.monthLabel}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-board-heading text-sm font-extrabold tracking-tight">{m.monthName}</span>
                    {isCur && <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-bold">החודש</span>}
                  </div>
                  <span className="block text-[10.5px] text-white/75 font-medium truncate">{m.gregorianSpan}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {count > 0 && <span className="px-2 py-0.5 rounded-full bg-white/15 text-white text-[10.5px] font-bold tabular-nums">{count} אירועים</span>}
                  <ArrowUpLeft className="w-3.5 h-3.5 text-white/70 group-hover:text-white group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
              </button>
              <div className="grid grid-cols-7 px-2 pt-2 pb-1 bg-slate-50/80 border-b border-slate-100 text-[10.5px] font-bold text-slate-500 text-center">
                {LETTERS.map((l, i) => (
                  <span key={l} className={i === 6 ? 'text-blue-700 font-extrabold' : ''}>
                    {l}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 p-2 flex-1">
                {m.cells.map((cell, idx) => {
                  if (!cell) {
                    const ov = slotOverrides[slotKey(`${m.hYear}-${m.hMonth}-empty-${idx}`)];
                    let src = globalSrc;
                    let op = gOpacity;
                    let sc = gScale;
                    let fit = o.fitMode || 'contain';
                    let blend = o.blendLogoBg !== false;
                    if (ov) {
                      if (ov.mode === 'blank') src = null;
                      else if (ov.mode === 'official_logo' || (ov.mode === 'custom_image' && ov.imageDataUrl)) {
                        src = ov.mode === 'official_logo' ? logoSrc : ov.imageDataUrl!;
                        op = (ov.opacityPercent ?? 30) / 100;
                        sc = (ov.scalePercent ?? 100) / 100;
                        fit = ov.fitMode;
                        blend = ov.blendLogoBg !== false;
                      }
                    }
                    return (
                      <div key={`empty-${idx}`} style={{ backgroundColor: src && !blend ? '#FFFFFF' : t.emptyCellBgColor }} className="h-9 rounded-lg relative overflow-hidden flex items-center justify-center border border-slate-200/50">
                        {src && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={src} alt="" referrerPolicy="no-referrer" style={{ opacity: op, transform: sc === 1 ? undefined : `scale(${sc})` }} className={`w-full h-full pointer-events-none ${fit === 'cover' ? 'object-cover' : 'object-contain p-0.5'}`} />
                        )}
                      </div>
                    );
                  }
                  const isToday = cell.isoDate === todayIso;
                  const evs = eventsByDate.get(cell.isoDate) || [];
                  const has = evs.length > 0;
                  const ov = slotOverrides[slotKey(`day_${cell.isoDate}`)];
                  let src: string | null = null;
                  let op = gOpacity;
                  let sc = gScale;
                  let fit = o.fitMode || 'contain';
                  if (ov) {
                    if (ov.mode === 'official_logo' || (ov.mode === 'custom_image' && ov.imageDataUrl)) {
                      src = ov.mode === 'official_logo' ? logoSrc : ov.imageDataUrl!;
                      op = (ov.opacityPercent ?? 30) / 100;
                      sc = (ov.scalePercent ?? 100) / 100;
                      fit = ov.fitMode || 'contain';
                    }
                  } else if (!has && !isToday && o.applyGlobalToEmptyDays && globalSrc) src = globalSrc;
                  let bg: string | undefined;
                  if (isToday) bg = t.todayBorderColor;
                  else if (cell.isShabbat && t.colorShabbatEnabled) bg = t.shabbatBgColor;
                  else if (cell.isFriday && t.colorFridayEnabled) bg = t.fridayBgColor;
                  else if (t.dayCellBgColor && t.dayCellBgColor.toUpperCase() !== '#FFFFFF') bg = t.dayCellBgColor;
                  return (
                    <button
                      key={cell.isoDate}
                      type="button"
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => setPicked({ cell, hYear: m.hYear, hMonth: m.hMonth, monthName: m.monthName })}
                      style={{ backgroundColor: bg }}
                      title={`${cell.fullHebrewDate} (${cell.gregorianDisplay})${cell.holidayLabel ? ` · ${cell.holidayLabel}` : ''}${has ? ` · ${evs.map((e) => e.title).join(', ')}` : ''}`}
                      className={`calendar-day-cell h-9 rounded-lg flex flex-col items-center justify-between py-1 px-0.5 transition-all cursor-pointer relative overflow-hidden ${
                        isToday
                          ? 'text-white font-extrabold shadow-sm scale-[1.04]'
                          : has
                            ? 'bg-slate-50 hover:bg-blue-50/70 border border-slate-200/90 text-slate-900 font-bold'
                            : cell.isMajorChag
                              ? 'bg-amber-50/70 border border-amber-200/70 text-amber-950 font-bold'
                              : 'hover:bg-slate-100 text-slate-700 font-semibold border border-transparent'
                      }`}
                    >
                      {src && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={src} alt="" referrerPolicy="no-referrer" style={{ opacity: op, transform: sc === 1 ? undefined : `scale(${sc})` }} className={`absolute inset-0 w-full h-full pointer-events-none ${fit === 'cover' ? 'object-cover' : 'object-contain p-1'}`} />
                      )}
                      <span className="text-[11px] leading-none relative z-10">{cell.hDayNumberOnly}</span>
                      <div className="flex items-center justify-center gap-[2px] h-1.5 relative z-10">
                        {evs.slice(0, 3).map((e) => (
                          <span key={e.id} style={{ backgroundColor: isToday ? '#FFFFFF' : categoryStyle(e.category, t.categoryColors).badgeBg }} className="w-1.5 h-1.5 rounded-full" />
                        ))}
                        {!has && cell.holidayLabel && !isToday && <span className="w-1 h-1 rounded-full bg-amber-500" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </motion.div>

      {picked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`פרטי יום ${picked.cell.fullHebrewDate}`}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPicked(null)}
        >
          <div dir="rtl" onClick={(e) => e.stopPropagation()} className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[85dvh]">
            <div style={{ backgroundColor: t.headerBarColor }} className="px-5 py-4 text-white flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-extrabold">{picked.cell.fullHebrewDate}</h3>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-white/15 tabular-nums">{picked.cell.gregorianDisplay}</span>
                </div>
                {(picked.cell.parashaName || picked.cell.holidayLabel || (t.cellShowOmer !== false && picked.cell.omerLabel)) && (
                  <p className="text-xs text-sky-200 font-semibold mt-1 flex items-center gap-1.5 flex-wrap">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {[picked.cell.parashaName ? `פרשת ${picked.cell.parashaName}` : null, picked.cell.holidayLabel, t.cellShowOmer === false ? null : picked.cell.omerLabel].filter(Boolean).join(' · ')}
                    </span>
                  </p>
                )}
              </div>
              <button type="button" aria-label="סגור פרטי יום" onClick={() => setPicked(null)} className="p-1 rounded-lg text-white/75 hover:text-white hover:bg-white/15 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1 cell-scroll">
              {pickedEvents.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-slate-200/80">אין אירועים רשומים ביום זה</div>
              ) : (
                pickedEvents.map((e) => {
                  const st = categoryStyle(e.category, t.categoryColors);
                  return (
                    <div
                      key={e.id}
                      onClick={() => {
                        if (!isAdmin) return;
                        setPicked(null);
                        onEditEvent(e);
                      }}
                      style={{ backgroundColor: st.bg, color: st.text }}
                      className={`p-3 rounded-xl border border-black/10 flex items-center justify-between gap-2 ${isAdmin ? 'cursor-pointer hover:brightness-97' : ''}`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold flex items-center gap-1.5 flex-wrap">
                          {e.isImportant && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                              <BellRing className="w-3 h-3" />
                              חשוב
                            </span>
                          )}
                          <span>{e.title}</span>
                        </div>
                        <div className="text-xs opacity-80 mt-0.5">
                          {categoryLabel(e.category, t)} · {e.timeOfDay} · {e.targetClass}
                        </div>
                      </div>
                      {isAdmin && <PenLine className="w-4 h-4 shrink-0 opacity-75" />}
                    </div>
                  );
                })
              )}
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const { hYear: y, hMonth: mm } = picked;
                  setPicked(null);
                  onOpenMonth(y, mm);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                פתח את חודש {picked.monthName}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const d = picked.cell.isoDate;
                    setPicked(null);
                    onNewEventOnDate(d);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  הוסף אירוע ליום זה
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
