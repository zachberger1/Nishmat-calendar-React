'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, List, LoaderCircle, Users } from 'lucide-react';
import { useCalendar } from '@/lib/client/useCalendar';
import { groupByDate } from '@/lib/board';
import { ALL_GRADES, GRADES, matchesGrade } from '@/lib/grades';
import { GREG_MONTHS, gregorianSpan, hebrewDateLabel, hebrewOf, isoToDate, monthCells, monthLabel, stepMonth, toIso } from '@/lib/hebrew';
import { categoryStyle, mergeTheme, pastelFor } from '@/lib/theme';
import type { CalendarEvent } from '@/lib/types';

const PREFS_KEY = 'nishmat_phone_prefs_v1';
const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const WEEKDAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const GREEN = '#0f3d2e';

const shortDate = (iso: string) => {
  const d = isoToDate(iso);
  return `${d.getDate()} ב${GREG_MONTHS[d.getMonth()]}`;
};
const dayTitle = (iso: string) => {
  const w = isoToDate(iso).getDay();
  return w === 6 ? 'שבת' : `יום ${WEEKDAYS[w]}`;
};

function EventCard({ e, colors }: { e: CalendarEvent; colors?: Record<string, string> }) {
  const st = categoryStyle(e.category, colors);
  return (
    <div style={{ borderInlineStartColor: st.badgeBg }} className="rounded-xl bg-white border border-slate-200 border-s-[5px] px-3 py-2.5">
      <div className="text-[16px] font-bold text-slate-900 leading-snug break-words">{e.title}</div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          {e.timeOfDay || 'כל היום'}
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          {e.targetClass || 'כלל הישיבה'}
        </span>
        {e.endDate > e.startDate && (
          <span>
            {shortDate(e.startDate)} – {shortDate(e.endDate)}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Read-only calendar for teachers: month or list, filtered by grade.
 * Phones: one column. From 640px (tablets, sideways phones): day details beside the month.
 * From 1024px: event names inside the day cells.
 */
export default function PhoneApp() {
  const { state, error, refresh } = useCalendar();
  const [today, setToday] = useState(() => toIso(new Date()));
  const [view, setView] = useState<'month' | 'list'>('month');
  const [grade, setGrade] = useState<string>(ALL_GRADES);
  const [month, setMonth] = useState(() => hebrewOf(new Date()));
  const [selected, setSelected] = useState(today);
  const [showPast, setShowPast] = useState(false);
  const loaded = useRef(false);

  // Remember each teacher's grade and view on their own phone.
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.view === 'list' || p.view === 'month') setView(p.view);
      if (p.grade === ALL_GRADES || GRADES.includes(p.grade)) setGrade(p.grade);
    } catch {
      /* private mode */
    }
  }, []);
  useEffect(() => {
    if (!loaded.current) {
      loaded.current = true;
      return;
    }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ view, grade }));
    } catch {
      /* private mode */
    }
  }, [view, grade]);
  useEffect(() => {
    const t = setInterval(() => setToday(toIso(new Date())), 30_000);
    return () => clearInterval(t);
  }, []);

  const theme = useMemo(() => mergeTheme(state?.themeSettings), [state?.themeSettings]);
  const events = useMemo(() => (state?.events || []).filter((e) => matchesGrade(e.targetClass, grade)), [state?.events, grade]);
  const byDate = useMemo(() => groupByDate(events), [events]);
  const cells = useMemo(() => monthCells(month.hYear, month.hMonth), [month]);

  // List: each event once, under its first day (or today, if it is already running).
  const groups = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      const end = e.endDate || e.startDate;
      if (!showPast && end < today) continue;
      const day = !showPast && e.startDate < today ? today : e.startDate;
      (map.get(day) ?? map.set(day, []).get(day)!).push(e);
    }
    for (const l of map.values()) l.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [events, showPast, today]);

  if (!state) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-slate-50 px-6 text-center">
        {error ? (
          <>
            <p className="text-lg font-bold text-slate-900">לא ניתן לטעון את הלוח</p>
            <p className="text-sm text-slate-600">בדקו את החיבור לאינטרנט ונסו שוב.</p>
            <button type="button" onClick={() => refresh()} style={{ backgroundColor: GREEN }} className="min-h-11 px-5 rounded-xl text-white font-bold">
              נסו שוב
            </button>
          </>
        ) : (
          <LoaderCircle aria-label="טוען" className="w-8 h-8 animate-spin text-slate-500" />
        )}
      </main>
    );
  }

  const goToday = () => {
    setMonth(hebrewOf(isoToDate(today)));
    setSelected(today);
  };
  const go = (delta: number) => {
    const m = stepMonth(month.hYear, month.hMonth, delta);
    setMonth(m);
    const now = hebrewOf(isoToDate(today));
    const inThisMonth = now.hYear === m.hYear && now.hMonth === m.hMonth;
    setSelected(inThisMonth ? today : monthCells(m.hYear, m.hMonth).find(Boolean)!.isoDate);
  };
  const selectedCell = cells.find((c) => c?.isoDate === selected);
  const selectedEvents = byDate.get(selected) || [];

  return (
    <main className="min-h-dvh bg-slate-50 text-slate-900 pb-10" style={{ fontFamily: "'Assistant','Heebo',sans-serif" }}>
      <header style={{ backgroundColor: GREEN }} className="sticky top-0 z-30 text-white pt-[env(safe-area-inset-top)] [@media(max-height:500px)]:static">
        <div className="mx-auto max-w-7xl px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-3 [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:gap-y-2">
            <div className="min-w-0">
              <h1 className="text-lg lg:text-xl font-extrabold leading-tight">ישיבת נשמת התורה</h1>
              <p className="text-[13px] font-semibold text-emerald-100">
                {dayTitle(today)}, {hebrewDateLabel(today)}
              </p>
            </div>
            <div role="group" aria-label="תצוגה" className="flex rounded-xl bg-white/15 p-1 shrink-0 md:order-3">
              {(
                [
                  ['month', 'לוח', CalendarDays],
                  ['list', 'רשימה', List],
                ] as const
              ).map(([k, label, Icon]) => (
                <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`min-h-10 px-3 rounded-lg text-sm font-bold inline-flex items-center gap-1.5 ${view === k ? 'bg-white text-slate-900' : 'text-white'}`}>
                  <Icon className="w-4 h-4 max-[339px]:hidden" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          <div role="group" aria-label="סינון לפי כיתה" className="flex flex-wrap gap-1.5 max-[339px]:gap-1 basis-full md:order-2 md:basis-auto md:flex-1 md:max-w-xl">
            {[ALL_GRADES, ...GRADES].map((g) => (
              <button key={g} type="button" aria-pressed={grade === g} onClick={() => setGrade(g)} className={`min-h-10 rounded-xl text-sm font-bold whitespace-nowrap ${g === ALL_GRADES ? 'px-3 max-[339px]:px-2 shrink-0' : 'flex-1 min-w-8'} ${grade === g ? 'bg-amber-300 text-slate-900' : 'bg-white/15 text-white'}`}>
                {g}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-3 sm:px-5 pt-3 lg:pt-5">
        {view === 'month' ? (
          <div className="sm:grid sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_22rem] sm:gap-5 sm:items-start">
            <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <button type="button" onClick={() => go(-1)} aria-label="חודש קודם" className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="text-center min-w-0">
                <h2 className="text-lg font-extrabold leading-tight">{monthLabel(month.hYear, month.hMonth)}</h2>
                <p className="text-xs font-semibold text-slate-600">{gregorianSpan(month.hYear, month.hMonth)}</p>
              </div>
              <div className="flex gap-1.5">
                {selected !== today && (
                  <button type="button" onClick={goToday} className="h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm font-bold">
                    היום
                  </button>
                )}
                <button type="button" onClick={() => go(1)} aria-label="חודש הבא" className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 lg:gap-1.5">
              {WEEKDAYS_SHORT.map((d) => (
                <div key={d} className="text-center text-xs md:text-sm font-bold text-slate-600 py-1">
                  {d}
                </div>
              ))}
              {cells.map((c, i) => {
                if (!c) return <div key={`x${i}`} aria-hidden="true" />;
                const evs = byDate.get(c.isoDate) || [];
                const isSel = c.isoDate === selected;
                const isToday = c.isoDate === today;
                return (
                  <button
                    key={c.isoDate}
                    type="button"
                    aria-pressed={isSel}
                    aria-label={`${dayTitle(c.isoDate)}, ${c.fullHebrewDate}, ${evs.length ? `${evs.length} אירועים` : 'אין אירועים'}`}
                    onClick={() => setSelected(c.isoDate)}
                    style={{ backgroundColor: isSel ? GREEN : theme.pastelDayCells !== false ? pastelFor(c.isoDate) : '#ffffff', borderColor: isToday ? GREEN : 'transparent' }}
                    className={`min-w-0 min-h-[58px] md:min-h-20 lg:min-h-28 [@media(max-height:500px)]:min-h-[50px] rounded-xl border-2 flex flex-col items-center justify-between lg:justify-start lg:gap-1.5 py-1 lg:p-2 ${isSel ? 'text-white' : 'text-slate-900'}`}
                  >
                    <span className="text-[15px] md:text-lg font-extrabold leading-none mt-0.5">{c.hDayNumberOnly}</span>
                    <span className={`text-[11px] md:text-[13px] font-semibold leading-none ${isSel ? 'text-emerald-100' : 'text-slate-600'}`}>{isoToDate(c.isoDate).getDate()}</span>
                    <span className="flex gap-0.5 h-1.5 lg:hidden" aria-hidden="true">
                      {evs.slice(0, 3).map((e) => (
                        <span key={e.id} className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-amber-300' : 'bg-amber-600'}`} />
                      ))}
                    </span>
                    <span className="hidden lg:block w-full space-y-1 text-start text-[13px] font-semibold leading-tight" aria-hidden="true">
                      {evs.slice(0, evs.length > 2 ? 1 : 2).map((e) => (
                        <span key={e.id} className={`line-clamp-2 break-words rounded-md px-1.5 py-0.5 ${isSel ? 'bg-white/15' : 'bg-amber-100'}`}>
                          {e.title}
                        </span>
                      ))}
                      {evs.length > 2 && <span className="block px-1.5">ועוד {evs.length - 1}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            </div>
            <section aria-live="polite" className="mt-4 sm:mt-0 space-y-2 [@media(min-width:640px)_and_(min-height:501px)]:sticky top-36 md:top-24">
              <h3 className="text-base font-extrabold">
                {dayTitle(selected)}, {hebrewDateLabel(selected)} <span className="font-semibold text-slate-600">· {shortDate(selected)}</span>
              </h3>
              {(selectedCell?.parashaName || selectedCell?.holidayLabel) && (
                <p className="text-sm font-bold text-emerald-800">{[selectedCell.parashaName && `פרשת ${selectedCell.parashaName}`, selectedCell.holidayLabel].filter(Boolean).join(' · ')}</p>
              )}
              {selectedEvents.map((e) => (
                <EventCard key={e.id} e={e} colors={theme.categoryColors} />
              ))}
              {!selectedEvents.length && <p className="rounded-xl bg-white border border-slate-200 px-3 py-4 text-center text-sm font-semibold text-slate-600">אין אירועים ביום זה</p>}
            </section>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{showPast ? 'כל האירועים' : 'האירועים הקרובים'}</h2>
              <button type="button" aria-pressed={showPast} onClick={() => setShowPast((v) => !v)} className="min-h-11 px-3 rounded-xl bg-white border border-slate-200 text-sm font-bold">
                {showPast ? 'הסתר אירועים שעברו' : 'הצג אירועים שעברו'}
              </button>
            </div>
            <div className="mt-3 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 items-start">
              {groups.map(([day, list]) => (
                <section key={day} className="min-w-0 space-y-2">
                  <h3 className="flex flex-wrap items-center gap-x-2 text-[15px] font-extrabold">
                    {dayTitle(day)}, {hebrewDateLabel(day)}
                    <span className="font-semibold text-slate-600">· {shortDate(day)}</span>
                    {day === today && (
                      <span style={{ backgroundColor: GREEN }} className="rounded-md px-1.5 py-0.5 text-xs text-white">
                        היום
                      </span>
                    )}
                  </h3>
                  {list.map((e) => (
                    <EventCard key={e.id} e={e} colors={theme.categoryColors} />
                  ))}
                </section>
              ))}
              {!groups.length && <p className="rounded-xl bg-white border border-slate-200 px-3 py-6 text-center text-sm font-semibold text-slate-600 sm:col-span-full">אין אירועים קרובים</p>}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
