'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BellRing, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock, Copy, GripVertical,
  Image as ImageIcon, Pencil, Plus, Sparkles, X,
} from 'lucide-react';
import type { CalendarEvent, SlotOverride } from '@/lib/types';
import type { DayCell, MonthCells } from '@/lib/hebrew';
import { addDaysIso } from '@/lib/hebrew';
import type { EmptyCellsConfig, ThemeSettings } from '@/lib/theme';
import { pastelFor, categoryLabel, categoryStyle, fontWeightValue, weekdayNames } from '@/lib/theme';
import { dayCellImage, emptyCellImage, eventSizing, slotKey } from '@/lib/board';

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת קודש'];
const DAY_LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

export interface MonthGridProps {
  gridKey: string;
  cells: MonthCells;
  todayIso: string;
  todayFocusSignal?: number;
  eventsByDate: Map<string, CalendarEvent[]>;
  theme: ThemeSettings;
  emptyCells: EmptyCellsConfig;
  slotOverrides: Record<string, SlotOverride>;
  logoSrc: string;
  isAdmin: boolean;
  onOpenSlotEditor: (key: string) => void;
  onNewEventOnDate: (iso: string) => void;
  onEditEvent: (e: CalendarEvent) => void;
  onDuplicateEvent?: (e: CalendarEvent) => void;
  onDropOnDate: (id: string, iso: string) => void;
  onDropRelative: (id: string, iso: string, targetId: string, placement: 'before' | 'after') => void;
  onNudge: (iso: string, id: string, dir: -1 | 1) => void;
  onStepMonth?: (d: number) => void;
}

type DropTarget = { dateIso: string; targetEventId: string; placement: 'before' | 'after' } | null;

function SlotImg({ src, opacity, scale, fitMode, alt = '' }: { src: string; opacity: number; scale: number; fitMode: string; alt?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      style={{ opacity, transform: scale === 1 ? undefined : `scale(${scale})` }}
      className={`w-full h-full transition-transform ${fitMode === 'cover' ? 'object-cover' : 'object-contain p-1.5'}`}
    />
  );
}

export default function MonthGrid(p: MonthGridProps) {
  const t = p.theme;
  const admin = p.isAdmin;
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget>(null);
  const [pulseToday, setPulseToday] = useState(false);
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const todayRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const days = useMemo(() => p.cells.filter((c): c is DayCell => c !== null), [p.cells]);
  const [selected, setSelected] = useState(p.todayIso);
  const [inspect, setInspect] = useState<string | null>(null);

  useEffect(() => {
    if (days.length !== 0 && !days.some((d) => d.isoDate === selected)) {
      const td = days.find((d) => d.isoDate === p.todayIso);
      setSelected(td ? td.isoDate : days[0].isoDate);
    }
  }, [days, selected, p.todayIso]);

  useEffect(() => {
    if (!p.todayFocusSignal) return;
    setSelected(p.todayIso);
    setPulseToday(true);
    const a = setTimeout(() => todayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }), 80);
    const b = setTimeout(() => setPulseToday(false), 2200);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [p.todayFocusSignal, p.todayIso]);

  useEffect(() => {
    if (!inspect) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setInspect(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspect]);

  const selDay = days.find((d) => d.isoDate === selected) || days[0] || null;
  const selEvents = (selDay && p.eventsByDate.get(selDay.isoDate)) || [];
  const inspDay = inspect ? days.find((d) => d.isoDate === inspect) || null : null;
  const inspEvents = (inspDay && p.eventsByDate.get(inspDay.isoDate)) || [];

  const resetDrag = () => {
    setDragId(null);
    setDragOverDate(null);
    setDropTarget(null);
  };
  const weekdays = weekdayNames(t.weekdayFormat);
  const radius = Math.min(24, Math.max(0, Math.round(t.cellBorderRadiusPx ?? 12)));
  const gap = Math.min(14, Math.max(2, Math.round(t.gridGapPx ?? 6)));
  const cardStyle = t.eventCardStyle || 'clean_border';
  const motionStyle = t.a11yReducedMotion ? 'none' : t.boardTransitionStyle || 'smooth';
  const scale = (t.globalFontScalePercent || 100) / 100;
  const rows = p.cells.length / 7;
  const fw = fontWeightValue(t.boardFontWeight);

  const cardBorder = (badgeBg: string, side = 3) =>
    cardStyle === 'accent_side' ? { borderRight: `${side}px solid ${badgeBg}` } : cardStyle === 'solid_clean' ? {} : { border: `1px solid ${badgeBg}` };

  const placementOf = (e: React.DragEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientY < r.top + r.height / 2 ? 'before' : 'after';
  };

  const indexOf = (iso: string) => days.findIndex((d) => d.isoDate === iso);

  return (
    <>
      <motion.div
        key={p.gridKey}
        initial={motionStyle !== 'none' ? { opacity: 0, y: 4 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: motionStyle === 'none' ? 0 : 0.13, ease: [0.16, 1, 0.3, 1] }}
        style={{ willChange: 'transform, opacity' }}
        className="flex-1 min-h-0 flex flex-col gap-1.5"
      >
        {/* Desktop grid */}
        <div style={{ gap: `${gap}px` }} className="hidden md:flex flex-1 min-h-0 flex-col">
          <div style={{ gap: `${gap}px` }} className="grid grid-cols-7 shrink-0">
            {weekdays.map((w, i) => (
              <div
                key={`${i}-${w}`}
                style={{
                  backgroundColor: t.headerBarColor,
                  color: i === 6 ? '#FDE68A' : t.weekdayTextColor || '#FFFFFF',
                  fontSize: `${Math.round(14 * scale)}px`,
                  borderRadius: `${Math.min(16, radius)}px`,
                }}
                className="font-board-heading text-center py-1.5 font-bold tracking-wide shadow-[0_2px_6px_-2px_rgba(15,23,42,0.18)] border border-white/10"
              >
                {w}
              </div>
            ))}
          </div>
          <div style={{ gap: `${gap}px` }} className={`flex-1 min-h-0 grid grid-cols-7 ${rows === 6 ? 'grid-rows-6' : rows === 5 ? 'grid-rows-5' : 'grid-rows-4'}`}>
            {p.cells.map((cell, idx) => {
              if (!cell) {
                const key = slotKey(`${p.gridKey}-empty-${idx}`);
                const img = emptyCellImage(p.emptyCells, p.slotOverrides[key], p.logoSrc);
                return (
                  <div
                    key={key}
                    onClick={() => admin && p.onOpenSlotEditor(key)}
                    style={{
                      backgroundColor: img.src && !img.blend ? '#FFFFFF' : t.emptyCellBgColor,
                      borderRadius: `${radius}px`,
                      backgroundImage: img.src ? undefined : 'radial-gradient(rgba(15, 23, 42, 0.045) 1px, transparent 1px)',
                      backgroundSize: img.src ? undefined : '12px 12px',
                    }}
                    className={`calendar-empty-cell border border-slate-200/75 min-h-0 min-w-0 overflow-hidden relative flex items-center justify-center group ${admin ? 'cursor-pointer hover:border-blue-500/70 transition-colors' : ''}`}
                  >
                    {img.src && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                        <SlotImg src={img.src} opacity={img.opacity} scale={img.scale} fitMode={img.fitMode} alt="ישיבת נשמת התורה" />
                      </div>
                    )}
                    {admin && (
                      <div className="opacity-0 group-hover:opacity-100 absolute inset-0 bg-slate-900/35 flex items-center justify-center transition-opacity z-10">
                        <span className="px-2 py-1 rounded-md bg-white/95 text-slate-900 text-[10.5px] font-bold shadow-xs flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 text-blue-700" />
                          ערוך תמונת משבצת זו
                        </span>
                      </div>
                    )}
                  </div>
                );
              }

              const isToday = cell.isoDate === p.todayIso;
              const evs = p.eventsByDate.get(cell.isoDate) || [];
              const isDragOver = admin && dragOverDate === cell.isoDate;
              const dense = evs.length >= 3;
              let bg = t.dayCellBgColor || '#FFFFFF';
              const hasEv = evs.length > 0 && t.pastelDayCells !== false;
              if (t.pastelDayCells !== false) bg = pastelFor(cell.isoDate);
              else if (cell.isShabbat && t.colorShabbatEnabled) bg = t.shabbatBgColor;
              else if (cell.isFriday && t.colorFridayEnabled) bg = t.fridayBgColor;
              const parasha = cell.parashaName ? (t.parashaShowPrefix ? `פרשת ${cell.parashaName}` : cell.parashaName) : null;
              const dayKey = slotKey(`day_${cell.isoDate}`);
              const ov = p.slotOverrides[dayKey];
              const img = dayCellImage(p.emptyCells, ov, p.logoSrc, evs.length > 0, !!(cell.isShabbat && parasha && t.parashaCentered));
              if (img.src && !img.blend) bg = '#FFFFFF';
              const evScale = Math.round(((t.eventFontScalePercent || 100) * (t.globalFontScalePercent || 100)) / 100);

              return (
                <div
                  key={cell.isoDate}
                  ref={isToday ? todayRef : undefined}
                  id={isToday ? 'calendar-today-cell' : undefined}
                  aria-current={isToday ? 'date' : undefined}
                  onDragOver={(e) => {
                    if (!admin) return;
                    e.preventDefault();
                    if (dragOverDate !== cell.isoDate) setDragOverDate(cell.isoDate);
                    if (dropTarget) setDropTarget(null);
                  }}
                  onDragLeave={() => dragOverDate === cell.isoDate && setDragOverDate(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragId) p.onDropOnDate(dragId, cell.isoDate);
                    resetDrag();
                  }}
                  onClick={() => t.enableDayClickInspector !== false && setInspect(cell.isoDate)}
                  onDoubleClick={() => admin && p.onNewEventOnDate(cell.isoDate)}
                  style={{ backgroundColor: isDragOver ? '#EFF6FF' : bg, borderRadius: `${radius}px`, borderColor: isToday ? t.todayBorderColor : hasEv && !isDragOver ? t.eventHighlightColor : undefined, borderWidth: hasEv && !isToday && !isDragOver ? '1.5px' : undefined }}
                  className={`calendar-day-cell flex flex-col ${dense ? 'p-1' : 'p-1.5'} min-h-0 min-w-0 overflow-hidden transition-all duration-200 relative group ${t.enableDayClickInspector === false ? '' : 'cursor-pointer'} ${
                    isToday
                      ? pulseToday
                        ? 'border-2 ring-4 ring-blue-500/45 shadow-lg z-20 scale-[1.015]'
                        : 'border-2 shadow-[0_6px_18px_-6px_rgba(37,99,235,0.28)]'
                      : isDragOver
                        ? 'border-2 border-dashed border-blue-600'
                        : 'border border-slate-200/85 shadow-[0_2px_6px_-2px_rgba(15,23,42,0.04)] hover:border-slate-300'
                  }`}
                >
                  {isToday && <div aria-hidden="true" style={{ backgroundColor: t.todayBorderColor }} className="absolute inset-x-0 top-0 h-[3px] z-20" />}
                  {hasEv && !isToday && <span aria-hidden="true" style={{ backgroundColor: t.eventHighlightColor }} className="absolute top-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full z-20" />}
                  {img.src && (
                    <div className="absolute inset-0 overflow-hidden flex items-center justify-center pointer-events-none z-0">
                      <SlotImg src={img.src} opacity={img.opacity} scale={img.scale} fitMode={img.fitMode} />
                    </div>
                  )}
                  <div className={`flex items-start justify-between gap-1 shrink-0 relative z-10 ${dense ? 'mb-0.5' : 'mb-1'}`}>
                    <div className="flex items-center gap-1 leading-tight flex-wrap min-w-0">
                      <span style={isToday ? { color: t.todayBorderColor } : undefined} className={`${dense ? 'text-[11.5px]' : 'text-[13px]'} font-extrabold ${isToday ? '' : 'text-slate-900'}`}>
                        {cell.hDayGematriya}
                      </span>
                      {isToday && (
                        <span style={{ backgroundColor: t.todayBorderColor }} className="px-1.5 py-[1px] rounded-md text-white text-[9.5px] font-bold leading-tight tracking-tight shadow-2xs">
                          היום
                        </span>
                      )}
                      {t.cellShowHolidays !== false && cell.holidayLabel && !dense && <span className="text-[10px] font-bold text-amber-800 truncate max-w-[110px]">· {cell.holidayLabel}</span>}
                      {t.cellShowOmer !== false && cell.omerLabel && !dense && <span className="text-[9.5px] font-semibold text-indigo-700 truncate max-w-[96px]">· {cell.omerLabel}</span>}
                      {t.cellShowShabbatZmanim && !dense && (cell.candleLighting || cell.havdalah) && (
                        <span className="text-[9.5px] font-semibold text-slate-600 tabular-nums whitespace-nowrap">· {cell.candleLighting ? `הדלקה ${cell.candleLighting}` : `מוצ״ש ${cell.havdalah}`}</span>
                      )}
                      {parasha && !t.parashaCentered && (
                        <span style={{ color: t.parashaTextColor }} className="text-[11px] font-bold">
                          {parasha}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {admin && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              p.onOpenSlotEditor(dayKey);
                            }}
                            className={`w-5 h-5 rounded flex items-center justify-center transition-all cursor-pointer ${ov ? 'opacity-95 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200' : 'opacity-0 group-hover:opacity-100 bg-slate-100 hover:bg-slate-200 text-slate-700'}`}
                            title="ערוך תמונת משבצת זו בלבד (תמונה, גודל ושקיפות)"
                          >
                            <ImageIcon className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              p.onNewEventOnDate(cell.isoDate);
                            }}
                            className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-opacity cursor-pointer"
                            title="הוסף אירוע ליום זה"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      {t.cellShowGregorian !== false && <span className="text-[10.5px] font-semibold text-slate-400 tabular-nums">{cell.gregorianDisplay}</span>}
                    </div>
                  </div>
                  {parasha && t.parashaCentered && (
                    <div className={`relative z-10 flex items-center justify-center text-center px-1 select-none ${evs.length === 0 ? 'flex-1' : 'py-0.5 shrink-0'}`}>
                      <span
                        style={{
                          fontSize: `${Math.round((evs.length >= 2 ? Math.max(13, Math.round(t.parashaFontSizePx * 0.78)) : t.parashaFontSizePx) * scale)}px`,
                          color: t.parashaTextColor,
                          lineHeight: 1.15,
                        }}
                        className="font-board-heading font-extrabold tracking-tight break-words drop-shadow-[0_1px_0_rgba(255,255,255,0.8)]"
                      >
                        {parasha}
                      </span>
                    </div>
                  )}
                  {evs.length > 0 && (
                    <div className={`relative z-10 flex-1 min-h-0 overflow-y-auto cell-scroll ${evs.length >= 4 ? 'space-y-[2px]' : 'space-y-1'}`}>
                      {evs.map((ev, i) => {
                        const st = categoryStyle(ev.category, t.categoryColors);
                        const hasTime = !!ev.timeOfDay && ev.timeOfDay.trim() !== '' && ev.timeOfDay.trim() !== 'כל היום';
                        const size = eventSizing(evs.length, ev.title.length, evScale);
                        const showLine = (where: 'before' | 'after') =>
                          admin && dragId !== null && dragId !== ev.id && dropTarget?.dateIso === cell.isoDate && dropTarget.targetEventId === ev.id && dropTarget.placement === where;
                        return (
                          <Fragment key={`${ev.id}-${cell.isoDate}`}>
                            {showLine('before') && <div className="h-[2.5px] rounded-full bg-slate-900 my-[1px] pointer-events-none" />}
                            <div
                              draggable={admin}
                              onDragStart={(e) => {
                                if (!admin) return;
                                setDragId(ev.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragOver={(e) => {
                                if (!admin || !dragId) return;
                                e.preventDefault();
                                e.stopPropagation();
                                const pl = placementOf(e);
                                if (dragOverDate !== cell.isoDate) setDragOverDate(cell.isoDate);
                                if (!(dropTarget && dropTarget.dateIso === cell.isoDate && dropTarget.targetEventId === ev.id && dropTarget.placement === pl))
                                  setDropTarget({ dateIso: cell.isoDate, targetEventId: ev.id, placement: pl });
                              }}
                              onDrop={(e) => {
                                if (!admin || !dragId) return;
                                e.preventDefault();
                                e.stopPropagation();
                                p.onDropRelative(dragId, cell.isoDate, ev.id, placementOf(e));
                                resetDrag();
                              }}
                              onDragEnd={resetDrag}
                              onClick={(e) => {
                                if (!admin) return;
                                e.stopPropagation();
                                p.onEditEvent(ev);
                              }}
                              title={
                                admin
                                  ? `${ev.title} (${categoryLabel(ev.category, t)} · ${ev.targetClass}) – גרור מעל/מתחת/בין אירועים או לחץ לעריכה`
                                  : `${ev.title} (${categoryLabel(ev.category, t)} · ${ev.targetClass})`
                              }
                              style={{ backgroundColor: st.bg, color: st.text, ...cardBorder(st.badgeBg), fontSize: `${size.fontPx}px`, fontWeight: fw, lineHeight: 1.2 }}
                              className={`calendar-event-card group/ev ${cardStyle === 'soft_rounded' ? 'rounded-xl' : 'rounded-md'} ${size.paddingClass} flex items-center justify-between gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${admin ? 'cursor-grab active:cursor-grabbing hover:ring-1 hover:ring-slate-700/40' : ''} ${dragId === ev.id ? 'opacity-45' : ''}`}
                            >
                              <div className="flex items-start gap-0.5 min-w-0 flex-1">
                                {admin && <GripVertical className="w-2.5 h-2.5 shrink-0 mt-0.5 opacity-50" />}
                                {ev.isImportant && (
                                  <span title="אירוע חשוב – תקפוץ התראה 10 דקות לפני תחילתו" className="inline-flex items-center justify-center shrink-0 mt-[1px] px-1 py-[0.5px] rounded bg-amber-500 text-white">
                                    <BellRing className="w-2.5 h-2.5" />
                                  </span>
                                )}
                                <span className="break-words">{ev.title}</span>
                              </div>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {admin && evs.length > 1 && (
                                  <div className="hidden group-hover/ev:flex items-center gap-[1px] bg-white/85 rounded px-0.5">
                                    {i > 0 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          p.onNudge(cell.isoDate, ev.id, -1);
                                        }}
                                        className="p-[1px] hover:bg-white rounded text-slate-800 cursor-pointer"
                                        title="הזז מעל האירוע שמעליו"
                                      >
                                        <ChevronUp className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                    {i < evs.length - 1 && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          p.onNudge(cell.isoDate, ev.id, 1);
                                        }}
                                        className="p-[1px] hover:bg-white rounded text-slate-800 cursor-pointer"
                                        title="הזז מתחת לאירוע שמתחתיו"
                                      >
                                        <ChevronDown className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                                {t.eventShowClassBadge && ev.targetClass && ev.targetClass.trim() !== '' && ev.targetClass.trim() !== 'כלל הישיבה' && (
                                  <span style={{ backgroundColor: 'rgba(255,255,255,0.65)', color: st.text, fontSize: `${size.badgePx}px` }} className="px-1 py-[0.5px] rounded font-bold shrink-0 whitespace-nowrap">
                                    {ev.targetClass}
                                  </span>
                                )}
                                {t.eventShowTimeBadge !== false && hasTime && (
                                  <span style={{ backgroundColor: st.badgeBg, color: st.text, fontSize: `${size.badgePx}px` }} className="px-1.5 py-[0.5px] rounded font-bold shrink-0 whitespace-nowrap tabular-nums">
                                    {ev.timeOfDay}
                                  </span>
                                )}
                              </div>
                            </div>
                            {showLine('after') && <div className="h-[2.5px] rounded-full bg-slate-900 my-[1px] pointer-events-none" />}
                          </Fragment>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile */}
        <div className="flex md:hidden flex-col gap-2.5">
          {!mobileCollapsed && (
            <div
              onTouchStart={(e) => {
                const tt = e.touches[0];
                if (tt) touch.current = { x: tt.clientX, y: tt.clientY };
              }}
              onTouchEnd={(e) => {
                if (!touch.current || !p.onStepMonth) return;
                const tt = e.changedTouches[0];
                if (!tt) return;
                const dx = tt.clientX - touch.current.x;
                const dy = tt.clientY - touch.current.y;
                touch.current = null;
                if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) p.onStepMonth(dx > 0 ? 1 : -1);
              }}
              className="bg-white rounded-2xl border border-slate-200/90 p-2 shadow-xs shrink-0 select-none"
            >
              <div className="grid grid-cols-7 gap-1 mb-1.5">
                {DAY_LETTERS.map((d, i) => (
                  <div key={d} style={{ backgroundColor: i === 6 ? undefined : `${t.headerBarColor}10` }} className={`text-center text-xs font-extrabold py-1 rounded-lg ${i === 6 ? 'text-blue-900 bg-blue-100/80' : 'text-slate-700'}`}>
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {p.cells.map((cell, idx) => {
                  if (!cell) {
                    const key = slotKey(`${p.gridKey}-empty-${idx}`);
                    const img = emptyCellImage(p.emptyCells, p.slotOverrides[key], p.logoSrc);
                    return (
                      <div
                        key={`mob-empty-${idx}`}
                        onClick={() => admin && p.onOpenSlotEditor(key)}
                        style={{ backgroundColor: img.src && !img.blend ? '#FFFFFF' : t.emptyCellBgColor }}
                        className="min-h-[48px] rounded-xl relative overflow-hidden flex items-center justify-center border border-slate-200/60"
                      >
                        {img.src && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img.src} alt="" referrerPolicy="no-referrer" style={{ opacity: img.opacity, transform: img.scale === 1 ? undefined : `scale(${img.scale})` }} className={`w-full h-full pointer-events-none ${img.fitMode === 'cover' ? 'object-cover' : 'object-contain p-1'}`} />
                        )}
                      </div>
                    );
                  }
                  const isToday = cell.isoDate === p.todayIso;
                  const isSel = cell.isoDate === selected;
                  const evs = p.eventsByDate.get(cell.isoDate) || [];
                  const img = dayCellImage(p.emptyCells, p.slotOverrides[slotKey(`day_${cell.isoDate}`)], p.logoSrc, evs.length > 0, false);
                  const first = evs[0];
                  const st = first ? categoryStyle(first.category, t.categoryColors) : null;
                  return (
                    <button
                      key={cell.isoDate}
                      type="button"
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => setSelected(cell.isoDate)}
                      style={{
                        backgroundColor: isSel ? t.headerBarColor : t.pastelDayCells !== false ? pastelFor(cell.isoDate) : cell.isShabbat && t.colorShabbatEnabled ? t.shabbatBgColor : cell.isFriday && t.colorFridayEnabled ? t.fridayBgColor : t.dayCellBgColor || '#FFFFFF',
                        borderColor: isToday && !isSel ? t.todayBorderColor : !isSel && t.pastelDayCells !== false && (p.eventsByDate.get(cell.isoDate) || []).length ? t.eventHighlightColor : undefined,
                      }}
                      className={`min-h-[50px] rounded-xl flex flex-col items-center justify-between py-1 px-0.5 transition-all relative overflow-hidden ${isSel ? 'text-white shadow-sm ring-2 ring-slate-900/15 z-10' : isToday ? 'border-2 text-slate-900 font-bold' : 'border border-slate-200/85 text-slate-800 active:bg-slate-100'}`}
                    >
                      {img.src && !isSel && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img.src} alt="" referrerPolicy="no-referrer" style={{ opacity: img.opacity, transform: img.scale === 1 ? undefined : `scale(${img.scale})` }} className={`absolute inset-0 w-full h-full pointer-events-none ${img.fitMode === 'cover' ? 'object-cover' : 'object-contain p-1.5'}`} />
                      )}
                      <div className="w-full flex items-center justify-between px-1 leading-none relative z-10">
                        <span className={`text-xs font-extrabold ${isSel ? 'text-white' : isToday ? 'text-blue-700' : 'text-slate-900'}`}>{cell.hDayNumberOnly}</span>
                        <span className={`text-[9.5px] tabular-nums ${isSel ? 'text-white/75' : 'text-slate-400'}`}>{cell.gregorianDisplay.split('/')[0]}</span>
                      </div>
                      <div className="w-full px-0.5 relative z-10 flex flex-col items-center justify-end min-h-[16px]">
                        {first && st ? (
                          <div style={{ backgroundColor: isSel ? 'rgba(255,255,255,0.22)' : st.bg, color: isSel ? '#FFFFFF' : st.text }} className="w-full rounded px-1 py-[1px] text-[9px] font-extrabold leading-tight truncate text-center">
                            {evs.length > 1 ? `${first.title.slice(0, 6)} +${evs.length - 1}` : first.title}
                          </div>
                        ) : cell.holidayLabel ? (
                          <span className={`text-[8.5px] font-bold truncate max-w-full px-0.5 leading-tight ${isSel ? 'text-amber-200' : 'text-amber-800'}`}>{cell.holidayLabel}</span>
                        ) : cell.parashaName ? (
                          <span className={`text-[8.5px] font-bold truncate max-w-full px-0.5 leading-tight ${isSel ? 'text-sky-200' : 'text-blue-700'}`}>{cell.parashaName}</span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selDay && (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col overflow-hidden">
              <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/80 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        const i = indexOf(selDay.isoDate);
                        if (i > 0) setSelected(days[i - 1].isoDate);
                        else p.onStepMonth?.(-1);
                      }}
                      className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 active:bg-slate-100 flex items-center justify-center shrink-0"
                      aria-label="יום קודם"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="min-w-0 flex-1 px-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-board-heading text-sm font-extrabold text-slate-900">
                          יום {DAY_NAMES[new Date(selDay.isoDate + 'T12:00:00').getDay()]} · {selDay.fullHebrewDate}
                        </span>
                        {selDay.isoDate === p.todayIso && <span className="px-1.5 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">היום</span>}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold mt-0.5 flex-wrap">
                        <span className="tabular-nums">{selDay.gregorianDisplay}</span>
                        {selDay.parashaName && (
                          <>
                            <span>·</span>
                            <span className="font-board-heading text-blue-800 font-bold">פרשת {selDay.parashaName}</span>
                          </>
                        )}
                        {selDay.holidayLabel && (
                          <>
                            <span>·</span>
                            <span className="text-amber-700 font-bold">{selDay.holidayLabel}</span>
                          </>
                        )}
                        {t.cellShowOmer !== false && selDay.omerLabel && (
                          <>
                            <span>·</span>
                            <span className="text-indigo-700 font-bold">{selDay.omerLabel}</span>
                          </>
                        )}
                        {t.cellShowShabbatZmanim && (selDay.candleLighting || selDay.havdalah) && (
                          <>
                            <span>·</span>
                            <span className="text-slate-700 font-bold tabular-nums">{selDay.candleLighting ? `הדלקת נרות: ${selDay.candleLighting}` : `הבדלה: ${selDay.havdalah}`}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const i = indexOf(selDay.isoDate);
                        if (i >= 0 && i < days.length - 1) setSelected(days[i + 1].isoDate);
                        else p.onStepMonth?.(1);
                      }}
                      className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 active:bg-slate-100 flex items-center justify-center shrink-0"
                      aria-label="יום הבא"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                  <button type="button" onClick={() => setMobileCollapsed((v) => !v)} className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[11px] font-bold whitespace-nowrap shrink-0">
                    {mobileCollapsed ? 'הצג חודש' : 'צמצם'}
                  </button>
                </div>
                {admin && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <button type="button" onClick={() => p.onNewEventOnDate(selDay.isoDate)} className="flex-1 min-h-[42px] px-3 rounded-xl bg-blue-600 active:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-2xs">
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>הוסף (AI או ידני)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => p.onOpenSlotEditor(slotKey(`day_${selDay.isoDate}`))}
                      className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-slate-800 active:bg-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                      title="ערוך תמונת משבצת זו בלבד"
                    >
                      <ImageIcon className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>תמונת משבצת</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="p-3 space-y-2.5">
                {selEvents.length === 0 ? (
                  <div className="min-h-[92px] flex flex-col items-center justify-center text-center py-3.5 px-3">
                    <Sparkles className="w-5 h-5 text-slate-300 mb-1" />
                    <p className="text-xs font-bold text-slate-500">אין אירועים רשומים ביום זה</p>
                    {admin && (
                      <button type="button" onClick={() => p.onNewEventOnDate(selDay.isoDate)} className="mt-2.5 min-h-[42px] px-4 rounded-xl bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-extrabold inline-flex items-center gap-1.5">
                        <CalendarPlus className="w-4 h-4 text-indigo-600" />
                        <span>הוסף ליום זה (עם AI או ידני)</span>
                      </button>
                    )}
                  </div>
                ) : (
                  selEvents.map((ev, i) => {
                    const st = categoryStyle(ev.category, t.categoryColors);
                    return (
                      <div key={`mob-ev-${ev.id}`} style={{ backgroundColor: st.bg, color: st.text, ...cardBorder(st.badgeBg, 4) }} className={`calendar-event-card ${cardStyle === 'soft_rounded' ? 'rounded-2xl' : 'rounded-xl'} p-3 shadow-2xs space-y-2`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="text-[15px] font-extrabold leading-snug break-words flex items-center gap-1.5 flex-wrap">
                              {ev.isImportant && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                                  <BellRing className="w-3 h-3" />
                                  חשוב
                                </span>
                              )}
                              <span>{ev.title}</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1 text-xs font-bold opacity-90">
                              <span>{categoryLabel(ev.category, t)}</span>
                              <span>·</span>
                              <span>{ev.targetClass}</span>
                              {ev.timeOfDay && ev.timeOfDay !== 'כל היום' && (
                                <>
                                  <span>·</span>
                                  <span className="tabular-nums underline decoration-black/20">{ev.timeOfDay}</span>
                                </>
                              )}
                            </div>
                          </div>
                          {admin && (
                            <div className="flex items-center gap-1 shrink-0">
                              {p.onDuplicateEvent && (
                                <button type="button" onClick={() => p.onDuplicateEvent!(ev)} title="שכפל אירוע" aria-label="שכפל אירוע" className="min-h-[38px] w-9 rounded-xl bg-white/95 active:bg-white text-slate-800 flex items-center justify-center shadow-2xs">
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button type="button" onClick={() => p.onEditEvent(ev)} className="min-h-[38px] px-3 rounded-xl bg-white/95 active:bg-white text-slate-900 text-xs font-extrabold flex items-center gap-1 shadow-2xs">
                                <Pencil className="w-3.5 h-3.5" />
                                ערוך
                              </button>
                            </div>
                          )}
                        </div>
                        {admin && (
                          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-black/10 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              {(
                                [
                                  ['-יום', -1],
                                  ['+יום', 1],
                                  ['+שבוע', 7],
                                ] as const
                              ).map(([label, n]) => (
                                <button key={label} type="button" onClick={() => p.onDropOnDate(ev.id, addDaysIso(ev.startDate, n))} className="min-h-[36px] px-2.5 rounded-lg bg-white/90 active:bg-white text-slate-800 text-xs font-bold">
                                  {label}
                                </button>
                              ))}
                            </div>
                            {selEvents.length > 1 && (
                              <div className="flex items-center gap-1">
                                <button type="button" disabled={i === 0} onClick={() => p.onNudge(selDay.isoDate, ev.id, -1)} className="w-9 h-9 rounded-lg bg-white/90 disabled:opacity-35 text-slate-900 flex items-center justify-center" aria-label="הזז למעלה">
                                  <ChevronUp className="w-4 h-4" />
                                </button>
                                <button type="button" disabled={i === selEvents.length - 1} onClick={() => p.onNudge(selDay.isoDate, ev.id, 1)} className="w-9 h-9 rounded-lg bg-white/90 disabled:opacity-35 text-slate-900 flex items-center justify-center" aria-label="הזז למטה">
                                  <ChevronDown className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Day inspector */}
      {inspDay && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label={`פירוט אירועים ליום ${inspDay.fullHebrewDate}`}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setInspect(null)}
        >
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div style={{ backgroundColor: t.headerBarColor }} className="text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    const i = indexOf(inspDay.isoDate);
                    if (i > 0) setInspect(days[i - 1].isoDate);
                  }}
                  disabled={indexOf(inspDay.isoDate) <= 0}
                  aria-label="יום קודם"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-board-heading text-base font-extrabold truncate">
                      יום {DAY_NAMES[new Date(inspDay.isoDate + 'T12:00:00').getDay()]} · {inspDay.fullHebrewDate}
                    </h3>
                    {inspDay.isoDate === p.todayIso && <span className="text-xs font-extrabold text-amber-300">· היום</span>}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-200 flex-wrap mt-0.5">
                    <span className="tabular-nums">{inspDay.gregorianDisplay}</span>
                    {inspDay.parashaName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-amber-200">פרשת {inspDay.parashaName}</span>
                      </>
                    )}
                    {inspDay.holidayLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-amber-200">{inspDay.holidayLabel}</span>
                      </>
                    )}
                    {t.cellShowOmer !== false && inspDay.omerLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{inspDay.omerLabel}</span>
                      </>
                    )}
                    {(inspDay.candleLighting || inspDay.havdalah) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {inspDay.candleLighting
                            ? `הדלקת נרות (${t.zmanimCity === 'bnei_brak' ? 'ב"ב' : 'י-ם'}): ${inspDay.candleLighting}`
                            : `צאת השבת (${t.zmanimCity === 'bnei_brak' ? 'ב"ב' : 'י-ם'}): ${inspDay.havdalah}`}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const i = indexOf(inspDay.isoDate);
                    if (i >= 0 && i < days.length - 1) setInspect(days[i + 1].isoDate);
                  }}
                  disabled={indexOf(inspDay.isoDate) >= days.length - 1}
                  aria-label="יום הבא"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
              <button type="button" onClick={() => setInspect(null)} aria-label="סגור פירוט יום" className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
                <X className="w-4 h-4" />
                <span>סגור</span>
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {inspEvents.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-600">אין אירועים מתוכננים ביום זה.</p>
                  {admin && (
                    <button
                      type="button"
                      onClick={() => {
                        const d = inspDay.isoDate;
                        setInspect(null);
                        p.onNewEventOnDate(d);
                      }}
                      className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>הוסף אירוע ליום זה</span>
                    </button>
                  )}
                </div>
              ) : (
                inspEvents.map((ev) => {
                  const st = categoryStyle(ev.category, t.categoryColors);
                  return (
                    <div key={`insp-${ev.id}`} style={{ backgroundColor: st.bg, color: st.text, border: `1px solid ${st.badgeBg}` }} className="rounded-xl p-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-extrabold leading-snug break-words flex items-center gap-1.5 flex-wrap">
                          {ev.isImportant && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                              <BellRing className="w-3 h-3" />
                              חשוב
                            </span>
                          )}
                          <span>{ev.title}</span>
                        </div>
                        <div className="text-xs font-semibold opacity-90 flex items-center gap-1.5 flex-wrap">
                          <span>{categoryLabel(ev.category, t)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ev.targetClass}</span>
                          {ev.timeOfDay && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums font-bold">{ev.timeOfDay}</span>
                            </>
                          )}
                        </div>
                      </div>
                      {admin && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {p.onDuplicateEvent && (
                            <button
                              type="button"
                              onClick={() => {
                                setInspect(null);
                                p.onDuplicateEvent!(ev);
                              }}
                              title="שכפל אירוע"
                              aria-label="שכפל אירוע"
                              className="h-8 px-2.5 rounded-lg bg-white/90 hover:bg-white text-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>שכפל</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setInspect(null);
                              p.onEditEvent(ev);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-white/90 hover:bg-white text-slate-900 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>ערוך</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            {admin && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const k = slotKey(`day_${inspDay.isoDate}`);
                    setInspect(null);
                    p.onOpenSlotEditor(k);
                  }}
                  className="h-9 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                  <span>תמונת רקע למשבצת זו</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const d = inspDay.isoDate;
                    setInspect(null);
                    p.onNewEventOnDate(d);
                  }}
                  className="h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>הוסף אירוע ליום זה</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
