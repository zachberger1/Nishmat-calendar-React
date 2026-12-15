'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CalendarCheck, PenLine, Plus, Search, X } from 'lucide-react';
import type { CalendarEvent } from '@/lib/types';
import type { ThemeSettings } from '@/lib/theme';
import { categoryLabel, categoryStyle } from '@/lib/theme';
import { hebrewDateLabel } from '@/lib/hebrew';
import { matchesClass } from '@/lib/board';

const WEEKDAY_LETTERS = ['יום א׳', 'יום ב׳', 'יום ג׳', 'יום ד׳', 'יום ה׳', 'יום ו׳', 'שבת קודש'];

const dotted = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return !y || !m || !d ? iso : `${d}.${m}.${y}`;
};
const weekday = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return !y || !m || !d ? '' : WEEKDAY_LETTERS[new Date(y, m - 1, d, 12).getDay()] || '';
};
function relative(start: string, end: string, today: string): string {
  if (today >= start && today <= end) return 'היום';
  const [y, m, d] = start.split('-').map(Number);
  const [y2, m2, d2] = today.split('-').map(Number);
  const diff = Math.round((new Date(y, m - 1, d, 12).getTime() - new Date(y2, m2 - 1, d2, 12).getTime()) / 864e5);
  return diff === 1 ? 'מחר' : diff === 2 ? 'מחרתיים' : diff > 2 && diff <= 30 ? `בעוד ${diff} ימים` : diff < 0 ? 'עבר' : '';
}

export default function ListView({
  events,
  todayIso,
  selectedClass,
  categoryFilter,
  theme,
  todayFocusSignal = 0,
  isAdmin,
  onEditEvent,
  onAddNew,
}: {
  events: CalendarEvent[];
  todayIso: string;
  selectedClass: string;
  categoryFilter: string | null;
  theme: ThemeSettings;
  todayFocusSignal?: number;
  isAdmin: boolean;
  onEditEvent: (e: CalendarEvent) => void;
  onAddNew: () => void;
}) {
  const [range, setRange] = useState<'upcoming' | 'all'>('upcoming');
  const [query, setQuery] = useState('');
  const firstRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events
      .filter(
        (e) =>
          !(
            (range === 'upcoming' && e.endDate < todayIso) ||
            (categoryFilter && e.category !== categoryFilter) ||
            !matchesClass(e.targetClass || 'כלל הישיבה', selectedClass) ||
            (q && !`${e.title} ${e.category} ${e.hebrewDateLabel || ''} ${e.startDate} ${e.targetClass || ''}`.toLowerCase().includes(q))
          ),
      )
      .sort((a, b) => {
        if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
        const sa = typeof a.sortOrder === 'number' ? a.sortOrder : 0;
        const sb = typeof b.sortOrder === 'number' ? b.sortOrder : 0;
        return sa === sb ? a.title.localeCompare(b.title, 'he') : sa - sb;
      });
  }, [events, range, todayIso, categoryFilter, selectedClass, query]);

  const firstId = useMemo(() => filtered.find((e) => e.endDate >= todayIso)?.id || null, [filtered, todayIso]);

  const jumpToday = () => {
    setRange('upcoming');
    setQuery('');
    setTimeout(() => firstRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  useEffect(() => {
    if (todayFocusSignal > 0) jumpToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayFocusSignal]);

  const sections = useMemo(() => {
    const out: { title: string; items: CalendarEvent[] }[] = [];
    for (const e of filtered) {
      const label = hebrewDateLabel(e.startDate);
      const month = label.split(' ').slice(1).join(' ') || label;
      const title = `חודש ${month} · ${e.startDate.split('-')[0]}`;
      const last = out[out.length - 1];
      if (last && last.title === title) last.items.push(e);
      else out.push({ title, items: [e] });
    }
    return out;
  }, [filtered]);

  return (
    <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="px-3 sm:px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-xl border border-slate-200">
            <button type="button" onClick={() => setRange('upcoming')} className={`min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${range === 'upcoming' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
              מהיום והלאה
            </button>
            <button type="button" onClick={() => setRange('all')} className={`min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${range === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
              כל השנה ({events.length})
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={jumpToday} className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-xl sm:rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors">
              <CalendarCheck className="w-3.5 h-3.5" />
              היום
            </button>
            <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">{filtered.length} אירועים מוצגים</span>
          </div>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="חיפוש אירוע, שיעור או תאריך"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="חיפוש אירוע, שיעור או תאריך..."
              className="h-10 sm:h-8 w-full sm:w-64 md:w-72 rounded-xl sm:rounded-lg border border-slate-200 bg-white pr-9 pl-8 text-base sm:text-xs text-slate-900 focus:border-slate-800 outline-none transition-colors"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="w-8 h-8 flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700" aria-label="נקה חיפוש">
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            )}
          </div>
          {isAdmin && (
            <button type="button" onClick={onAddNew} className="h-10 sm:h-8 px-3.5 rounded-xl sm:rounded-lg bg-gradient-to-l from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0 shadow-2xs transition-all">
              <Plus className="w-3.5 h-3.5" />
              <span>הוסף</span>
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-3 sm:py-4 space-y-5 cell-scroll">
        {sections.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-1.5">
            <p className="text-sm font-bold text-slate-800">לא נמצאו אירועים התואמים לסינון הנוכחי</p>
            <p className="text-xs text-slate-500">נסה לעבור לתצוגת &quot;כל השנה&quot; או לנקות את שדה החיפוש.</p>
          </div>
        ) : (
          sections.map((s) => (
            <section key={s.title}>
              <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-xs py-2 border-b border-slate-200 flex items-baseline justify-between">
                <h2 className="font-board-heading text-xs font-extrabold tracking-tight text-slate-900">{s.title}</h2>
                <span className="text-[11px] text-slate-500 tabular-nums">{s.items.length} אירועים</span>
              </div>
              <div className="divide-y divide-slate-100">
                {s.items.map((e) => {
                  const st = categoryStyle(e.category, theme.categoryColors);
                  const now = todayIso >= e.startDate && todayIso <= e.endDate;
                  const past = e.endDate < todayIso;
                  const rel = relative(e.startDate, e.endDate, todayIso);
                  const multi = e.endDate > e.startDate;
                  return (
                    <div
                      key={e.id}
                      ref={e.id === firstId ? firstRef : undefined}
                      onClick={() => isAdmin && onEditEvent(e)}
                      className={`py-3 px-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${isAdmin ? 'cursor-pointer' : ''} ${now ? 'bg-blue-50/70 ring-1 ring-inset ring-blue-200 rounded-lg my-0.5' : 'hover:bg-slate-50'} ${past ? 'opacity-50' : ''}`}
                    >
                      <div className="sm:w-64 shrink-0 flex flex-col">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-bold text-slate-900">{e.hebrewDateLabel || hebrewDateLabel(e.startDate)}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600">{weekday(e.startDate)}</span>
                          {rel && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className={rel === 'היום' ? 'px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10.5px] font-bold' : 'text-slate-500 font-medium'}>{rel}</span>
                            </>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 tabular-nums mt-0.5">{multi ? `${dotted(e.startDate)} – ${dotted(e.endDate)}` : dotted(e.startDate)}</span>
                      </div>
                      <div className="flex-1 min-w-0 flex items-center gap-2.5">
                        <span style={{ backgroundColor: st.bg, color: st.text }} className="px-2 py-0.5 rounded text-[11px] font-bold shrink-0">
                          {categoryLabel(e.category, theme)}
                        </span>
                        <span className="text-sm font-bold text-slate-900 break-words flex items-center gap-1.5 flex-wrap">
                          {e.isImportant && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                              <BellRing className="w-3 h-3" />
                              חשוב
                            </span>
                          )}
                          <span>{e.title}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600 shrink-0 tabular-nums">
                        <span className="font-semibold">{e.timeOfDay || 'כל היום'}</span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold">{e.targetClass || 'כלל הישיבה'}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onEditEvent(e);
                            }}
                            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors"
                            title="ערוך אירוע"
                          >
                            <PenLine className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
