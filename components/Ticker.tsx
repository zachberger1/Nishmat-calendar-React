'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Megaphone, Palette, PenLine, X } from 'lucide-react';

export default function Ticker({
  message,
  heightPx,
  fontSizePx,
  speedSeconds,
  scrolling,
  direction = 'ltr',
  showBadge = true,
  badgeText = 'כרוז',
  separator = '✦',
  pauseOnHover = false,
  bgColor,
  textColor,
  borderColor,
  isAdminUnlocked,
  onSaveMessage,
  onOpenTickerDesign,
}: {
  message: string;
  heightPx: number;
  fontSizePx: number;
  speedSeconds: number;
  scrolling: boolean;
  direction?: 'ltr' | 'rtl';
  showBadge?: boolean;
  badgeText?: string;
  separator?: string;
  pauseOnHover?: boolean;
  bgColor: string;
  textColor: string;
  borderColor: string;
  isAdminUnlocked: boolean;
  onSaveMessage: (m: string) => void;
  onOpenTickerDesign?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const original = useRef('');
  const viewport = useRef<HTMLDivElement>(null);
  const unit = useRef<HTMLDivElement>(null);
  const [viewportW, setViewportW] = useState(1600);
  const [unitW, setUnitW] = useState(0);

  const text = message.trim() || 'ברוכים הבאים לישיבת נשמת התורה';
  const badge = badgeText.trim() || 'כרוז';
  const sep = separator.trim() || '✦';
  const parts = useMemo(() => {
    const p = text.split(/\s*(?:•|\||✦|—)\s*/).map((s) => s.trim()).filter(Boolean);
    return p.length > 0 ? p : [text];
  }, [text]);

  useEffect(() => {
    const measure = () => {
      if (viewport.current) {
        const w = viewport.current.getBoundingClientRect().width;
        if (w > 0) setViewportW(Math.ceil(w));
      }
      if (unit.current) {
        const w = unit.current.getBoundingClientRect().width;
        if (w > 0) setUnitW(w);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (viewport.current) ro.observe(viewport.current);
    if (unit.current) ro.observe(unit.current);
    return () => ro.disconnect();
  }, [parts, fontSizePx, scrolling, direction, sep, showBadge]);

  const repeats = useMemo(() => {
    const need = Math.max(viewportW + 360, 2400);
    let n: number;
    if (unitW > 20) n = Math.max(2, Math.min(48, Math.ceil(need / unitW)));
    else {
      const chars = parts.reduce((a, s) => a + s.length, 0);
      const est = Math.max(110, fontSizePx * 0.58 * chars + parts.length * 56);
      n = Math.max(4, Math.min(36, Math.ceil(need / est)));
    }
    return Array.from({ length: n }, (_, i) => i);
  }, [viewportW, unitW, parts, fontSizePx]);

  const pxPerSec = Math.max(32, Math.min(220, Math.round(2000 / Math.max(6, speedSeconds || 26))));
  const trackW = unitW > 0 ? unitW * repeats.length : 0;
  const duration = trackW > 0 ? Math.max(6, Number((trackW / pxPerSec).toFixed(2))) : Math.max(14, Math.round((speedSeconds || 26) * 1.25));

  const startEdit = () => {
    if (!isAdminUnlocked) return;
    original.current = message;
    setDraft(message);
    setEditing(true);
  };
  const cancel = () => {
    setDraft(original.current);
    setEditing(false);
  };

  return (
    <section
      role="region"
      aria-label="הודעות כרוז"
      dir="rtl"
      style={{ height: `${heightPx}px`, backgroundColor: bgColor, borderColor }}
      className="group/ticker w-full rounded-xl border px-2 sm:px-3 flex items-center justify-between gap-2 sm:gap-3 overflow-hidden relative shrink-0 shadow-[0_2px_10px_rgba(15,23,42,0.08)] transition-colors duration-200"
    >
      {isAdminUnlocked && editing ? (
        <div className="flex items-center gap-2 w-full z-20" dir="rtl">
          <Megaphone style={{ color: textColor }} className="w-4 h-4 shrink-0 opacity-90" />
          <input
            type="text"
            aria-label="תוכן הודעת הכרוז"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onSaveMessage(draft);
                setEditing(false);
              } else if (e.key === 'Escape') cancel();
            }}
            className="flex-1 bg-white text-slate-900 border border-slate-300 rounded-lg px-3 py-1 text-base sm:text-sm font-semibold outline-none focus:border-blue-600"
            placeholder="הקלד הודעה לכרוז (אפשר להפריד הודעות עם • או |)..."
            autoFocus
          />
          <button
            type="button"
            onClick={() => {
              onSaveMessage(draft);
              setEditing(false);
            }}
            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            שמור
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(original.current);
              setEditing(false);
            }}
            className="p-1 rounded-lg bg-white/90 hover:bg-white text-slate-700 border border-slate-200 shrink-0 transition-colors cursor-pointer"
            aria-label="ביטול שינוי"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <>
          {(showBadge || isAdminUnlocked) && (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 z-20 pl-2 sm:pl-2.5 border-l border-current/15 relative">
              {showBadge && (
                <div style={{ color: textColor, borderColor: `${textColor}30` }} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/10 border select-none">
                  <Megaphone className="w-3.5 h-3.5 shrink-0 opacity-95" />
                  <span className="text-[11px] sm:text-xs font-extrabold tracking-wide">{badge}</span>
                </div>
              )}
              {isAdminUnlocked && (
                <div className="flex items-center gap-1">
                  <button type="button" onClick={startEdit} className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 hover:bg-white text-slate-900 border border-slate-300/80 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer shadow-2xs" title="ערוך הודעת כרוז">
                    <PenLine className="w-3 h-3" />
                    <span className="hidden sm:inline">עריכה</span>
                  </button>
                  {onOpenTickerDesign && (
                    <button type="button" onClick={onOpenTickerDesign} className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 hover:bg-white text-blue-700 border border-slate-300/80 text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer shadow-2xs" title="עיצוב צבעים, גודל ומהירות הכרוז">
                      <Palette className="w-3 h-3" />
                      <span className="hidden sm:inline">עיצוב</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          <div
            ref={viewport}
            dir="ltr"
            onClick={isAdminUnlocked ? startEdit : undefined}
            title={isAdminUnlocked ? 'לחץ לעריכה מהירה של הודעת הכרוז' : undefined}
            className={`min-w-0 flex-1 h-full overflow-hidden relative flex items-center ticker-edge-mask ${isAdminUnlocked ? 'cursor-pointer' : ''}`}
          >
            {scrolling ? (
              <div
                dir="ltr"
                style={{ animationDuration: `${duration}s` }}
                className={`ticker-seamless-track ${direction === 'rtl' ? 'ticker-dir-rtl' : 'ticker-dir-ltr'} ${pauseOnHover ? 'ticker-pause-hover' : ''}`}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} dir={direction === 'rtl' ? 'ltr' : 'rtl'} aria-hidden={copy === 1} className="flex items-center shrink-0">
                    {repeats.map((r) => (
                      <div key={`${copy}-${r}`} ref={copy === 0 && r === 0 ? unit : undefined} dir={direction === 'rtl' ? 'ltr' : 'rtl'} className="flex items-center shrink-0">
                        {parts.map((p, i) => (
                          <Fragment key={`${copy}-${r}-${i}`}>
                            <bdi dir="rtl" style={{ color: textColor, fontSize: `clamp(13px, ${fontSizePx}px, 36px)` }} className="font-bold tracking-tight whitespace-nowrap leading-none px-4 sm:px-5 select-none">
                              {p}
                            </bdi>
                            <span aria-hidden="true" style={{ color: textColor }} className="opacity-45 text-xs select-none px-1.5 shrink-0">
                              {sep}
                            </span>
                          </Fragment>
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div dir="rtl" style={{ color: textColor, fontSize: `clamp(13px, ${fontSizePx}px, 34px)` }} className="w-full text-center font-bold tracking-tight truncate leading-none px-3">
                <bdi dir="rtl">{parts.join(`  ${sep}  `)}</bdi>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
