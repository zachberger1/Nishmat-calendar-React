'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, Check, Clock, Pencil, TriangleAlert, Users, Volume2, VolumeX, X } from 'lucide-react';
import type { CalendarEvent } from '@/lib/types';
import type { ThemeSettings } from '@/lib/theme';
import { categoryLabel, categoryStyle } from '@/lib/theme';

const DISMISSED_KEY = 'nishmat_dismissed_important_alerts_v1';
const MUTED_KEY = 'nishmat_important_alert_muted_v1';
const LEAD_MS = 10 * 60 * 1000;

/** Exact HH:MM if present in the time text, otherwise an estimate from words like ערב / בוקר. */
export function parseEventTime(text: string | undefined) {
  const t = (text || '').trim();
  const m = t.match(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?:[^\d]|$)/);
  if (m) {
    const hour = Number(m[1]);
    const minute = Number(m[2]);
    return { hour, minute, isEstimated: false, displayTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
  }
  if (t.includes('לילה')) return { hour: 21, minute: 0, isEstimated: true, displayTime: '21:00' };
  if (t.includes('ערב')) return { hour: 19, minute: 30, isEstimated: true, displayTime: '19:30' };
  if (t.includes('אחה"צ') || t.includes('אחהצ') || t.includes('אחר הצה')) return { hour: 16, minute: 0, isEstimated: true, displayTime: '16:00' };
  if (t.includes('צהר')) return { hour: 13, minute: 0, isEstimated: true, displayTime: '13:00' };
  return { hour: 8, minute: 0, isEstimated: true, displayTime: '08:00' };
}

function countdown(ms: number) {
  if (ms <= 0) return { label: 'האירוע מתחיל כעת!', isUrgent: true };
  const s = Math.ceil(ms / 1000);
  const min = Math.floor(s / 60);
  const sec = s % 60;
  if (min === 0) return { label: `מתחיל בעוד ${sec} שניות`, isUrgent: true };
  if (min === 1) return { label: sec > 0 ? `מתחיל בעוד דקה ו-${sec} שניות` : 'מתחיל בעוד דקה', isUrgent: true };
  return { label: `מתחיל בעוד ${min}:${String(sec).padStart(2, '0')} דקות`, isUrgent: min <= 3 };
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const t0 = ctx.currentTime;
    [587.33, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const at = t0 + i * 0.16;
      o.type = 'sine';
      o.frequency.setValueAtTime(f, at);
      g.gain.setValueAtTime(1e-4, at);
      g.gain.exponentialRampToValueAtTime(0.11, at + 0.03);
      g.gain.exponentialRampToValueAtTime(1e-4, at + 0.55);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(at);
      o.stop(at + 0.6);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1500);
  } catch {
    /* audio not available */
  }
}

export default function ImportantAlerts({
  events,
  theme,
  isAdmin,
  onEditEvent,
}: {
  events: CalendarEvent[];
  theme: ThemeSettings;
  isAdmin: boolean;
  onEditEvent?: (e: CalendarEvent) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [muted, setMuted] = useState(false);
  const beeped = useRef(new Set<string>());

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DISMISSED_KEY);
      const arr = raw ? JSON.parse(raw) : null;
      if (Array.isArray(arr)) setDismissed(new Set(arr.filter((x) => typeof x === 'string')));
      setMuted(localStorage.getItem(MUTED_KEY) === '1');
    } catch {
      /* storage blocked */
    }
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 1000);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  const active = useMemo(() => {
    const out: { event: CalendarEvent; key: string; start: number; diff: number; isEstimated: boolean; displayTime: string }[] = [];
    for (const e of events) {
      if (!e.isImportant || !/^\d{4}-\d{2}-\d{2}$/.test(e.startDate || '')) continue;
      const [y, m, d] = e.startDate.split('-').map(Number);
      const tm = parseEventTime(e.timeOfDay);
      const start = new Date(y, m - 1, d, tm.hour, tm.minute).getTime();
      if (Number.isNaN(start)) continue;
      const diff = start - now;
      if (diff > LEAD_MS || diff < -90_000) continue;
      const key = `${e.id}__${e.startDate}__${(e.timeOfDay || '').trim()}`;
      if (dismissed.has(key)) continue;
      out.push({ event: e, key, start, diff, isEstimated: tm.isEstimated, displayTime: tm.displayTime });
    }
    return out.sort((a, b) => a.start - b.start);
  }, [events, now, dismissed]);

  useEffect(() => {
    if (muted || active.length === 0) return;
    let fresh = false;
    for (const a of active)
      if (!beeped.current.has(a.key)) {
        beeped.current.add(a.key);
        fresh = true;
      }
    if (fresh) beep();
  }, [active, muted]);

  const persist = (s: Set<string>) => {
    try {
      sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(Array.from(s).slice(-120)));
    } catch {
      /* ignore */
    }
  };
  const dismiss = (k: string) =>
    setDismissed((prev) => {
      const n = new Set(prev);
      n.add(k);
      persist(n);
      return n;
    });
  const dismissAll = () =>
    setDismissed((prev) => {
      const n = new Set(prev);
      active.forEach((a) => n.add(a.key));
      persist(n);
      return n;
    });
  const toggleMute = () =>
    setMuted((m) => {
      try {
        localStorage.setItem(MUTED_KEY, m ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !m;
    });

  if (active.length === 0) return null;
  return (
    <div dir="rtl" role="status" aria-live="assertive" aria-label="התראות לפני אירועים חשובים" className="fixed top-3 sm:top-5 left-1/2 -translate-x-1/2 z-[95] w-[94vw] max-w-xl flex flex-col gap-2.5 pointer-events-none no-print">
      <AnimatePresence initial={false}>
        {active.map((a, i) => {
          const st = categoryStyle(a.event.category, theme.categoryColors);
          const cd = countdown(a.diff);
          return (
            <motion.div
              key={a.key}
              initial={{ opacity: 0, y: -24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-auto rounded-2xl border-2 bg-white/98 backdrop-blur-md shadow-[0_20px_50px_-12px_rgba(15,23,42,0.42)] overflow-hidden ${cd.isUrgent ? 'border-rose-500 ring-4 ring-rose-500/20' : 'border-amber-500 ring-4 ring-amber-400/20'}`}
            >
              <div className={`px-3.5 py-2 flex items-center justify-between gap-2 text-white ${cd.isUrgent ? 'bg-gradient-to-l from-rose-600 via-red-600 to-amber-600' : 'bg-gradient-to-l from-amber-600 via-orange-600 to-amber-500'}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0 animate-pulse">
                    <BellRing className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-[13px] font-extrabold tracking-tight truncate">התראה לפני תחילת אירוע חשוב</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {i === 0 && active.length > 1 && (
                    <button type="button" onClick={dismissAll} className="h-7 px-2.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-extrabold cursor-pointer transition-colors">
                      סגור הכל ({active.length})
                    </button>
                  )}
                  {i === 0 && (
                    <button type="button" onClick={toggleMute} title={muted ? 'הפעל צליל התראה' : 'השתק צליל התראה'} aria-label={muted ? 'הפעל צליל התראה' : 'השתק צליל התראה'} className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition-colors">
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <button type="button" onClick={() => dismiss(a.key)} aria-label="סגור התראה" className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-3.5 sm:p-4 space-y-2.5">
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span style={{ backgroundColor: st.bg, color: st.text, borderColor: st.badgeBg }} className="px-2 py-0.5 rounded-md border text-[11px] font-extrabold">
                      {categoryLabel(a.event.category, theme)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-extrabold">
                      <TriangleAlert className="w-3 h-3 text-amber-700" />
                      חשוב
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums ${cd.isUrgent ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-slate-900 text-white'}`}>
                      <Clock className="w-3 h-3" />
                      <span>{cd.label}</span>
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words">{a.event.title}</h3>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-600 flex-wrap">
                    <span className="inline-flex items-center gap-1 tabular-nums text-slate-900">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      שעה: {a.event.timeOfDay || a.displayTime}
                      {a.isEstimated && ` (משוער ${a.displayTime})`}
                    </span>
                    {a.event.targetClass && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-slate-500" />
                          {a.event.targetClass}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {isAdmin && onEditEvent ? (
                    <button type="button" onClick={() => onEditEvent(a.event)} className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                      <Pencil className="w-3.5 h-3.5" />
                      <span>ערוך אירוע</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">התראת לוח ישיבת נשמת התורה</span>
                  )}
                  <button type="button" onClick={() => dismiss(a.key)} className="h-9 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors">
                    <Check className="w-4 h-4" />
                    <span>הבנתי, סגור</span>
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
