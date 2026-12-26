'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, Clock, Filter, List, LoaderCircle, LockKeyhole, MessageCircle, Plus, Users, WifiOff, X } from 'lucide-react';
import { useCalendar } from '@/lib/client/useCalendar';
import { useOfflineCopy } from '@/lib/client/useOfflineCopy';
import { groupByDate } from '@/lib/board';
import { ALL_GRADES, GRADES, matchesGrade } from '@/lib/grades';
import { gregorianSpan, hebrewDateLabel, hebrewOf, isoToDate, monthCells, monthLabel, stepMonth, toIso } from '@/lib/hebrew';
import { dayTitle, eventWhatsapp, googleEventUrl, gradeCode, shortDate, weekWhatsapp } from '@/lib/share';
import { categoryStyle, mergeTheme, pastelFor } from '@/lib/theme';
import type { CalendarEvent } from '@/lib/types';
import PhoneSheet from './PhoneSheet';
import TeacherEventSheet from './TeacherEventSheet';

const PREFS_KEY = 'nishmat_phone_prefs_v1';
const WEEKDAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const GREEN = '#0f3d2e';

const gradeLabel = (g: string) => (g === ALL_GRADES ? g : `שיעור ${g}`);

function EventCard({ e, colors, onAdd }: { e: CalendarEvent; colors?: Record<string, string>; onAdd: (e: CalendarEvent) => void }) {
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
        {e.teachersOnly && (
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-1.5 py-0.5 text-xs text-white">
            <LockKeyhole className="w-3 h-3" aria-hidden="true" />
            למורים בלבד
          </span>
        )}
        {e.endDate > e.startDate && (
          <span>
            {shortDate(e.startDate)} – {shortDate(e.endDate)}
          </span>
        )}
      </div>
      <div className="mt-1.5 -mb-1 flex flex-wrap gap-x-4 text-[13px] font-bold text-emerald-800">
        <button type="button" onClick={() => onAdd(e)} aria-label={`הוספה ליומן: ${e.title}`} className="min-h-11 inline-flex items-center gap-1.5">
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          הוספה ליומן
        </button>
        <a href={eventWhatsapp(e)} target="_blank" rel="noopener noreferrer" aria-label={`שיתוף ב-WhatsApp: ${e.title}`} className="min-h-11 inline-flex items-center gap-1.5">
          <MessageCircle className="w-4 h-4" aria-hidden="true" />
          שיתוף ב-WhatsApp
        </a>
      </div>
    </div>
  );
}

const SHEET_BTN = 'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-[15px] font-bold flex items-center justify-center';

/** "Add to calendar" choices: one event, or a live subscription to the whole schedule of a grade. */
function CalendarSheet({ target, grade, onClose }: { target: CalendarEvent | 'all'; grade: string; onClose: () => void }) {
  const [copied, setCopied] = useState<'' | 'ok' | 'failed'>('');
  const feed = `${location.host}/api/calendar?grade=${gradeCode(grade)}`;
  const copy = () =>
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(`https://${feed}`))
      .then(() => setCopied('ok'), () => setCopied('failed'));
  return (
    <PhoneSheet title={target === 'all' ? `הוספת הלוח ליומן – ${gradeLabel(grade)}` : target.title} onClose={onClose}>
        {target === 'all' ? (
          <>
            <p className="text-sm font-semibold text-slate-600">הלוח יופיע ביומן שלכם ויתעדכן לבד כשיש שינויים. העדכון עשוי לקחת כמה שעות.</p>
            <a href={`webcal://${feed}`} className={SHEET_BTN}>
              יומן Apple (אייפון)
            </a>
            <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(`webcal://${feed}`)}`} target="_blank" rel="noopener noreferrer" className={SHEET_BTN}>
              יומן Google
            </a>
            <p className="text-sm font-semibold text-slate-600">ביומן Google מומלץ לעשות זאת פעם אחת מהמחשב, ואז הלוח יופיע גם בטלפון.</p>
            <button type="button" onClick={copy} className={SHEET_BTN}>
              העתקת קישור ליומן
            </button>
            <p role="status" className="text-sm font-bold text-emerald-800 break-words">
              {copied === 'ok' ? 'הקישור הועתק' : copied === 'failed' ? <span dir="ltr">{`https://${feed}`}</span> : ''}
            </p>
          </>
        ) : (
          <>
            <a href={googleEventUrl(target)} target="_blank" rel="noopener noreferrer" className={SHEET_BTN}>
              יומן Google
            </a>
            <a href={`/api/calendar?id=${encodeURIComponent(target.id)}`} className={SHEET_BTN}>
              יומן Apple או יומן אחר
            </a>
          </>
        )}
    </PhoneSheet>
  );
}

/**
 * Read-only calendar for teachers: month or list, filtered by grade.
 * Phones: one column. From 640px (tablets, sideways phones): day details beside the month.
 * From 1024px: event names inside the day cells.
 */
export default function PhoneApp() {
  const { state: live, error, refresh } = useCalendar(true);
  const { data: state, online } = useOfflineCopy(live);
  const [adding, setAdding] = useState<CalendarEvent | 'all' | null>(null);
  const [newEvent, setNewEvent] = useState(false);
  const [today, setToday] = useState(() => toIso(new Date()));
  const [view, setView] = useState<'month' | 'list'>('month');
  const [grade, setGrade] = useState<string>(ALL_GRADES);
  const filtered = grade !== ALL_GRADES;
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
  const offline = !online || (!live && !!error);
  const week = weekWhatsapp(events.filter((e) => !e.teachersOnly), today, grade, `${location.origin}/phone`);
  const actionBtn = 'flex-1 min-h-11 px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold inline-flex items-center justify-center gap-1.5';
  const actions = (
    <div className="flex flex-wrap gap-2">
      {week ? (
        <a href={week} target="_blank" rel="noopener noreferrer" className={actionBtn}>
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          שיתוף השבוע ב-WhatsApp
        </a>
      ) : null}
      <button type="button" onClick={() => setAdding('all')} className={actionBtn}>
        <CalendarPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
        הוספת הלוח ליומן
      </button>
    </div>
  );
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
          <div className="flex gap-2 basis-full md:order-2 md:basis-auto md:flex-1 md:max-w-md">
            <div className={`relative flex-1 min-w-0 rounded-xl ${filtered ? 'bg-amber-300 text-slate-900' : 'bg-white/15 text-white'}`}>
              <Filter className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4" aria-hidden="true" />
              <select aria-label="סינון לפי כיתה" value={grade} onChange={(e) => setGrade(e.target.value)} className="w-full min-h-11 appearance-none rounded-xl bg-transparent ps-9 pe-9 text-[15px] font-bold cursor-pointer">
                {[ALL_GRADES, ...GRADES].map((g) => (
                  <option key={g} value={g} className="bg-white text-slate-900">
                    {gradeLabel(g)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4" aria-hidden="true" />
            </div>
            <button type="button" onClick={() => setNewEvent(true)} className="shrink-0 min-h-11 px-3 rounded-xl bg-white text-slate-900 text-[15px] font-bold inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" aria-hidden="true" />
              הוספת אירוע
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-3 sm:px-5 pt-3 lg:pt-5">
        {offline && (
          <p role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-100 px-3 py-2 text-sm font-bold">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            אין חיבור. מוצג הלוח שנשמר ב-{new Date(state.savedAt).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </p>
        )}
        {filtered && (
          <div role="status" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 ps-3 pe-1 text-sm">
            <p className="min-w-0 py-2">
              <strong>מסונן לפי {gradeLabel(grade)}</strong>
              <span className="font-semibold text-slate-600"> · כולל אירועים של כלל הישיבה</span>
            </p>
            <button type="button" onClick={() => setGrade(ALL_GRADES)} className="shrink-0 min-h-11 px-2 inline-flex items-center gap-1 font-bold text-emerald-800">
              <X className="w-4 h-4" aria-hidden="true" />
              ביטול
            </button>
          </div>
        )}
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
                <EventCard key={e.id} e={e} colors={theme.categoryColors} onAdd={setAdding} />
              ))}
              {!selectedEvents.length && <p className="rounded-xl bg-white border border-slate-200 px-3 py-4 text-center text-sm font-semibold text-slate-600">אין אירועים ביום זה</p>}
              <div className="pt-2">{actions}</div>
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
            <div className="mt-2">{actions}</div>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3 items-start">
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
                    <EventCard key={e.id} e={e} colors={theme.categoryColors} onAdd={setAdding} />
                  ))}
                </section>
              ))}
              {!groups.length && <p className="rounded-xl bg-white border border-slate-200 px-3 py-6 text-center text-sm font-semibold text-slate-600 sm:col-span-full">אין אירועים קרובים</p>}
            </div>
          </>
        )}
      </div>
      {newEvent && (
        <TeacherEventSheet
          date={view === 'month' ? selected : today}
          targetClass={filtered ? gradeLabel(grade) : 'כלל הישיבה'}
          theme={theme}
          onAdded={(d) => {
            refresh();
            setMonth(hebrewOf(isoToDate(d)));
            setSelected(d);
          }}
          onClose={() => setNewEvent(false)}
        />
      )}
      {adding && <CalendarSheet target={adding} grade={grade} onClose={() => setAdding(null)} />}
    </main>
  );
}
