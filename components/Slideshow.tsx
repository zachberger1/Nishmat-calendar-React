'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Maximize,
  Minimize,
  Minus,
  Pause,
  Play,
  Plus,
  Scan,
  Settings2,
  Shrink,
  Sparkles,
  Square,
  TriangleAlert,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Slide } from '@/lib/types';
import type { SlideshowConfig } from '@/lib/theme';
import { POSTER_TEMPLATES, transitionFor, transitionVariant, youtubeId } from '@/lib/slides';
import PosterSlide from './PosterSlide';

const DAY_NAMES = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת קודש'];

function VideoSlide({ slide, paused, fit, onDuration }: { slide: Slide; paused: boolean; fit: 'contain' | 'cover'; onDuration?: (seconds: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const durCb = useRef(onDuration);
  durCb.current = onDuration;
  const [failed, setFailed] = useState(false);
  const src = slide.videoUrl || slide.imageDataUrl || '';
  const yt = youtubeId(src);
  const muted = slide.videoMuted !== false;

  useEffect(() => setFailed(false), [src]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = muted;
    if (paused) v.pause();
    else
      v.play().catch(() => {
        v.muted = true;
        v.play().catch(() => {});
      });
  }, [paused, muted, src]);

  // YouTube reports the video length through its embed API messages.
  useEffect(() => {
    if (!yt) return;
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frameRef.current?.contentWindow || !/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(e.origin)) return;
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        const sec = Number(d?.info?.duration);
        if (sec > 0) durCb.current?.(sec);
      } catch {
        /* not ours */
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [yt]);

  if (yt) {
    const origin = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
    const url = `https://www.youtube.com/embed/${encodeURIComponent(yt)}?autoplay=1&mute=${muted ? 1 : 0}&controls=0&loop=1&playlist=${encodeURIComponent(yt)}&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${origin}`;
    const listen = () => frameRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
    return (
      <div className="relative w-full h-full bg-black overflow-hidden">
        <iframe ref={frameRef} onLoad={listen} src={url} title={slide.title || 'סרטון'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" className="w-full h-full border-0 pointer-events-none select-none scale-[1.02]" />
      </div>
    );
  }
  if (failed || !src) {
    return (
      <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center text-center px-6 text-white">
        <TriangleAlert className="w-10 h-10 text-amber-400 mb-3" />
        <p className="text-lg font-extrabold">לא ניתן לטעון את קובץ הווידאו</p>
        <p className="text-sm text-white/65 mt-1">{slide.title || src}</p>
      </div>
    );
  }
  return (
    <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
      {fit === 'contain' && <video src={src} muted loop playsInline autoPlay aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 brightness-75 pointer-events-none" />}
      <video ref={ref} src={src} muted={muted} loop playsInline autoPlay onLoadedMetadata={(e) => durCb.current?.(e.currentTarget.duration)} onError={() => setFailed(true)} className={`relative z-10 w-full h-full ${fit === 'contain' ? 'object-contain' : 'object-cover'}`} />
    </div>
  );
}

function WebsiteSlide({ slide, hud }: { slide: Slide; hud: boolean }) {
  const url = (slide.websiteUrl || slide.imageDataUrl || '').trim();
  const [loaded, setLoaded] = useState(false);
  const hasTitle = !!slide.title?.trim();
  useEffect(() => setLoaded(false), [url]);
  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden flex flex-col">
      {!loaded && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950 text-white gap-3 pointer-events-none">
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center animate-pulse">
            <Globe className="w-6 h-6 text-sky-400" />
          </div>
          <p className="text-sm font-bold text-white/80">טוען עמוד אינטרנט חי...</p>
          <p className="text-xs text-white/45 font-mono max-w-md truncate">{url}</p>
        </div>
      )}
      <iframe src={url} title={slide.title || 'אתר אינטרנט'} onLoad={() => setLoaded(true)} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" className="w-full h-full border-0 bg-white relative z-20" />
      {(hud || hasTitle) && (
        <div className="absolute bottom-4 left-4 z-30 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur-md border border-white/15 text-white/90 text-xs">
          <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="max-w-[220px] truncate font-medium">{hasTitle ? slide.title : url}</span>
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 mr-1 underline" title="פתח קישור בלשונית חדשה (אם האתר חוסם הטמעה)">
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}

const GLOBAL_TRANSITIONS: [string, string][] = [
  ['fade', 'מעבר: עמעום חלק'],
  ['slide', 'מעבר: החלקה אופקית'],
  ['slide_up', 'מעבר: עלייה מלמטה'],
  ['zoom3d', 'מעבר: זום עומק 3D'],
  ['wipe', 'מעבר: חשיפת אור חלקה'],
  ['curtain', 'מעבר: פתיחת מסך מלכותית'],
  ['flip', 'מעבר: היפוך תלת־ממד'],
  ['kenburns', 'מעבר: קן־ברנס חי'],
  ['auto', 'מעבר: מעורב אוטומטי'],
];
const SLIDE_TRANSITIONS: [string, string][] = [
  ['default', 'מעבר: כללי'],
  ['auto', 'מעורב אוטומטי'],
  ['kenburns', 'קן־ברנס חי'],
  ['fade', 'עמעום חלק'],
  ['slide', 'החלקה אופקית'],
  ['slide_up', 'עלייה מלמטה'],
  ['zoom3d', 'זום עומק 3D'],
  ['curtain', 'פתיחת מסך מלכותית'],
  ['flip', 'היפוך 3D'],
  ['wipe', 'חשיפת אור חלקה'],
];

export default function Slideshow({
  slides,
  config,
  now,
  hebrewTodayLabel,
  isAdmin = false,
  personalPreview = false,
  initialSlideId = null,
  logoUrl,
  onUpdateSlide,
  onUpdateGlobalTransition,
  onOpenSettings,
  onBroadcastStartAll,
  onStopAllScreens,
  onExit,
  renderLiveCalendar,
}: {
  slides: Slide[];
  config: SlideshowConfig;
  now: Date;
  hebrewTodayLabel: string;
  isAdmin?: boolean;
  personalPreview?: boolean;
  initialSlideId?: string | null;
  logoUrl?: string;
  onUpdateSlide?: (id: string, patch: Partial<Slide>) => void;
  onUpdateGlobalTransition?: (t: string) => void;
  onOpenSettings?: () => void;
  onBroadcastStartAll?: () => void;
  onStopAllScreens?: () => void;
  onExit: () => void;
  renderLiveCalendar?: (slide: Slide) => ReactNode;
}) {
  const [index, setIndex] = useState(() => {
    const i = initialSlideId ? slides.findIndex((s) => s.id === initialSlideId) : -1;
    return i >= 0 ? i : 0;
  });
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [hud, setHud] = useState(true);
  const [isFs, setIsFs] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  const [fitOverride, setFitOverride] = useState<'contain' | 'cover' | null>(null);
  const [transOverride, setTransOverride] = useState<string | null>(null);
  const hudTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onFs = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFs = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen?.();
      else await document.documentElement.requestFullscreen?.();
    } catch {
      /* browser refused */
    }
  }, []);

  const i = slides.length > 0 ? index % slides.length : 0;
  const slide = slides[i];

  useEffect(() => {
    if (!initialSlideId) return;
    const k = slides.findIndex((s) => s.id === initialSlideId);
    if (k >= 0) {
      setIndex(k);
      setProgress(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSlideId]);

  useEffect(() => setFitOverride(null), [slide?.id]);

  // Video slides stay up for the whole video unless set to a fixed time.
  const [mediaDur, setMediaDur] = useState<Record<string, number>>({});
  const playFull = slide?.type === 'video' && slide.videoPlayFull !== false;
  const known = slide ? mediaDur[slide.id] : undefined;
  const duration = playFull
    ? known && Number.isFinite(known) ? Math.min(3600, Math.ceil(known) + 1) : Math.max(60, slide?.durationSeconds || 0)
    : Math.max(3, slide?.durationSeconds || config.defaultDurationSeconds || 10);

  // Preload the next image.
  useEffect(() => {
    if (slides.length <= 1) return;
    const n = slides[(i + 1) % slides.length];
    const src = n?.type === 'image' ? n.imageDataUrl : n?.type === 'custom_slide' ? n.customSlideData?.bgImageUrl : undefined;
    if (src?.trim()) {
      const img = new Image();
      img.src = src;
    }
  }, [i, slides]);

  const next = useCallback(() => {
    if (slides.length <= 1) return;
    setDir(1);
    setIndex((k) => (k + 1) % slides.length);
    setProgress(0);
  }, [slides.length]);
  const prev = useCallback(() => {
    if (slides.length <= 1) return;
    setDir(-1);
    setIndex((k) => (k - 1 + slides.length) % slides.length);
    setProgress(0);
  }, [slides.length]);

  const poke = useCallback(() => {
    setHud(true);
    if (hudTimer.current) clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => setHud(false), 4500);
  }, []);
  useEffect(() => {
    poke();
    return () => {
      if (hudTimer.current) clearTimeout(hudTimer.current);
    };
  }, [poke]);

  useEffect(() => {
    if (!slide || paused || slides.length === 0) return;
    const total = duration * 1000;
    const start = Date.now();
    const t = setInterval(() => {
      const el = Date.now() - start;
      setProgress(Math.min(100, (el / total) * 100));
      if (el >= total) {
        if (slides.length > 1) next();
        else setProgress(0);
      }
    }, 50);
    return () => clearInterval(t);
  }, [i, duration, paused, slides.length, slide, next]);

  const fit = fitOverride ?? slide?.fitMode ?? 'contain';
  const toggleFit = useCallback(() => {
    const f = fit === 'contain' ? 'cover' : 'contain';
    setFitOverride(f);
    if (slide && onUpdateSlide) onUpdateSlide(slide.id, { fitMode: f });
  }, [fit, slide, onUpdateSlide]);
  const globalTransition = transOverride ?? config.transitionEffect;
  const setGlobalTransition = (t: string) => {
    setTransOverride(t);
    onUpdateGlobalTransition?.(t);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExit();
      else if (e.key === 'ArrowLeft') {
        next();
        poke();
      } else if (e.key === 'ArrowRight') {
        prev();
        poke();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
        poke();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFs();
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        toggleFit();
        poke();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onExit, poke, toggleFs, toggleFit]);

  if (!slide) return null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const kind = transitionFor(slide, globalTransition, i);
  const v = transitionVariant(kind, dir);
  const isLive = slide.type === 'live_calendar';
  const isPoster = slide.type === 'custom_slide';
  const isVideo = slide.type === 'video';
  const isWeb = slide.type === 'website';
  const kenburns = !isLive && !isPoster && !isVideo && !isWeb && kind === 'kenburns' && fit === 'cover';
  const caption = !isLive && !isPoster && !isWeb && !!(slide.title?.trim() || slide.subtitle?.trim());
  const hudBtn = 'w-9 h-9 rounded-xl hover:bg-white/15 active:bg-white/20 flex items-center justify-center transition-colors cursor-pointer';

  return (
    <div
      dir="rtl"
      onMouseMove={poke}
      onTouchStart={(e) => {
        poke();
        const t = e.touches[0];
        if (t) touch.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current || slides.length <= 1) return;
        const t = e.changedTouches[0];
        const s = touch.current;
        touch.current = null;
        if (!t) return;
        const dx = t.clientX - s.x;
        const dy = t.clientY - s.y;
        if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx > 0) next();
          else prev();
        }
      }}
      style={{ perspective: '1600px' }}
      className="fixed inset-0 z-[70] bg-slate-950 text-white overflow-hidden select-none flex items-center justify-center"
    >
      <AnimatePresence initial={false} custom={dir} mode="sync">
        <motion.div
          key={`${slide.id}-${i}`}
          initial={v.initial}
          animate={v.animate}
          exit={v.exit}
          transition={v.transition}
          style={{ transformStyle: 'preserve-3d', willChange: 'transform, opacity' }}
          className="absolute inset-0 w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden"
        >
          {isLive && renderLiveCalendar ? (
            <div className="w-full h-full bg-slate-100 text-slate-900 overflow-hidden">{renderLiveCalendar(slide)}</div>
          ) : isPoster ? (
            <PosterSlide design={slide.customSlideData || POSTER_TEMPLATES[0].defaultDesign} animateEntrance logoUrl={logoUrl} />
          ) : isVideo ? (
            <VideoSlide slide={slide} paused={paused} fit={fit} onDuration={(sec) => setMediaDur((m) => (m[slide.id] === sec ? m : { ...m, [slide.id]: sec }))} />
          ) : isWeb ? (
            <WebsiteSlide slide={slide} hud={hud} />
          ) : (
            <>
              {/* eslint-disable @next/next/no-img-element */}
              {fit === 'contain' && <img src={slide.imageDataUrl} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45 brightness-75 pointer-events-none" />}
              <img
                src={slide.imageDataUrl}
                alt={slide.title || 'שקופית מצגת'}
                referrerPolicy="no-referrer"
                style={kenburns ? ({ '--kb-duration': `${duration + 1.5}s` } as React.CSSProperties) : undefined}
                className={`relative z-10 w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${kenburns ? 'animate-kenburns' : ''}`}
              />
              {/* eslint-enable @next/next/no-img-element */}
              {caption && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent z-[15]" />}
            </>
          )}
        </motion.div>
      </AnimatePresence>

      {config.showClockOverlay && !isLive && (
        <div className="pointer-events-none absolute top-3 left-3 sm:top-5 sm:left-6 z-20 flex flex-col items-end bg-slate-950/65 backdrop-blur-md border border-white/15 rounded-xl sm:rounded-2xl px-3 py-1.5 sm:px-5 sm:py-3 shadow-2xl">
          <div dir="ltr" className="font-clock font-extrabold text-lg sm:text-4xl tracking-tight text-white flex items-baseline leading-none">
            <span>
              {pad(now.getHours())}:{pad(now.getMinutes())}
            </span>
            <span className="text-xs sm:text-xl text-sky-400 ml-0.5 sm:ml-1 font-bold">:{pad(now.getSeconds())}</span>
          </div>
          <div className="mt-0.5 sm:mt-1.5 text-[10px] sm:text-sm font-semibold text-white/90 flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
            <span className="text-amber-300 font-bold hidden sm:inline">{DAY_NAMES[now.getDay()]}</span>
            <span className="text-white/35 hidden sm:inline">·</span>
            <span>{hebrewTodayLabel}</span>
            <span className="text-white/35 hidden sm:inline">·</span>
            <span className="text-white/70 tabular-nums hidden sm:inline">
              {pad(now.getDate())}.{pad(now.getMonth() + 1)}.{now.getFullYear()}
            </span>
          </div>
        </div>
      )}

      {caption && (
        <div className="pointer-events-none absolute bottom-10 right-4 left-4 sm:right-8 sm:left-auto z-20 max-w-2xl">
          <div className="inline-flex flex-col px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-2xl bg-slate-950/70 backdrop-blur-md border border-white/15 shadow-2xl">
            {slide.title?.trim() && <h2 className="text-base sm:text-2xl font-extrabold text-white tracking-tight drop-shadow-xs">{slide.title}</h2>}
            {slide.subtitle?.trim() && <p className="text-xs sm:text-base font-bold text-amber-200/95 mt-0.5 leading-snug">{slide.subtitle}</p>}
          </div>
        </div>
      )}

      <div className={`absolute top-3 right-3 sm:top-5 sm:right-5 z-30 flex flex-col items-start gap-2 max-w-[calc(100vw-8.5rem)] sm:max-w-none transition-opacity duration-300 ${hud ? 'opacity-100' : 'opacity-0 pointer-events-none hover:opacity-100'}`}>
        <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap bg-slate-950/80 backdrop-blur-md border border-white/15 rounded-2xl p-1.5 shadow-2xl">
          {slides.length > 1 && (
            <>
              <button type="button" onClick={prev} className={hudBtn} title="שקופית קודמת">
                <ChevronRight className="w-5 h-5" />
              </button>
              <button type="button" onClick={() => setPaused((p) => !p)} className={hudBtn} title={paused ? 'המשך ניגון' : 'השהה מצגת'}>
                {paused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
              </button>
              <button type="button" onClick={next} className={hudBtn} title="שקופית הבאה">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="px-2 text-xs font-bold text-white/85 tabular-nums border-r border-white/15">
                {i + 1} / {slides.length}
              </span>
            </>
          )}
          <button type="button" onClick={toggleFs} className={hudBtn} title={isFs ? 'צא ממסך מלא (F)' : 'מסך מלא (F)'}>
            {isFs ? <Minimize className="w-4 h-4 text-sky-300" /> : <Maximize className="w-4 h-4 text-white" />}
          </button>
          {!isLive && !isWeb && (
            <button
              type="button"
              onClick={toggleFit}
              className={`h-9 px-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${fit === 'contain' ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40 shadow-xs' : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'}`}
              title={fit === 'contain' ? 'כרגע בלי זום (תמונה שלמה ללא שום חיתוך, מקש Z). לחץ למילוי מסך' : 'כרגע מילוי מסך. לחץ למצב בלי זום (תמונה שלמה, מקש Z)'}
            >
              {fit === 'contain' ? (
                <>
                  <Shrink className="w-4 h-4 text-amber-300" />
                  <span className="font-extrabold whitespace-nowrap">בלי זום</span>
                </>
              ) : (
                <>
                  <Scan className="w-4 h-4 text-white/70" />
                  <span className="whitespace-nowrap">מילוי מסך</span>
                </>
              )}
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1 px-2 h-9 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs transition-colors" title="בחר סוג מעבר חלק בין שקופיות">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <select aria-label="בחר מעבר בין שקופיות" value={globalTransition} onChange={(e) => setGlobalTransition(e.target.value)} className="bg-transparent text-white text-xs font-bold outline-none cursor-pointer pr-1 py-1">
              {GLOBAL_TRANSITIONS.map(([v2, l]) => (
                <option key={v2} value={v2} className="text-slate-900">
                  {l}
                </option>
              ))}
            </select>
          </div>
          {isVideo && onUpdateSlide && (
            <button type="button" onClick={() => onUpdateSlide(slide.id, { videoMuted: slide.videoMuted === false })} className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer" title={slide.videoMuted === false ? 'השתק סרטון' : 'הפעל שמע בסרטון'}>
              {slide.videoMuted === false ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-amber-300" />}
              <span className="hidden sm:inline">{slide.videoMuted === false ? 'שמע פעיל' : 'מושתק'}</span>
            </button>
          )}
          <span className="px-2 py-1 text-[11px] font-extrabold text-sky-200 whitespace-nowrap border-l border-white/15 ml-0.5 hidden sm:inline">{personalPreview ? 'מוצג רק לך' : 'שידור במסכים'}</span>
          <button type="button" onClick={onExit} className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors mr-0.5 cursor-pointer" title="סגור מצגת במסך זה בלבד וחזור ללוח השנה">
            <X className="w-4 h-4" />
            <span>{personalPreview ? 'סגור מצגת' : 'סגור רק לי'}</span>
          </button>
          {isAdmin && (
            <>
              {personalPreview && onBroadcastStartAll && (
                <button type="button" onClick={onBroadcastStartAll} className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer" title="הפעל מצגת זו עכשיו בכל המסכים והטלוויזיות בישיבה">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>שדר לכולם</span>
                </button>
              )}
              {!personalPreview && onStopAllScreens && (
                <button type="button" onClick={onStopAllScreens} className="h-9 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer" title="עצור וסגור את המצגת בכל המסכים והטלוויזיות בישיבה">
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>עצור בכל המסכים</span>
                </button>
              )}
              {onOpenSettings && (
                <button type="button" onClick={onOpenSettings} className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer" title="פתח ניהול ועריכת שקופיות">
                  <Settings2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">עריכת מצגת</span>
                </button>
              )}
            </>
          )}
        </div>
        {isAdmin && onUpdateSlide && (
          <div className="hidden sm:flex items-center gap-2 flex-wrap bg-slate-950/85 backdrop-blur-md border border-sky-400/30 rounded-2xl px-3 py-1.5 shadow-2xl">
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400 ml-0.5" />
              <span className="text-[11px] font-bold text-white/80 ml-1">זמן שקופית:</span>
              <button type="button" onClick={() => onUpdateSlide(slide.id, { durationSeconds: Math.max(3, duration - 2), ...(slide.type === 'video' ? { videoPlayFull: false } : {}) })} className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer" title="קצר ב־2 שניות">
                <Minus className="w-3 h-3" />
              </button>
              <span className="px-2 text-xs font-extrabold text-sky-300 tabular-nums min-w-[44px] text-center">{duration} ש׳</span>
              <button type="button" onClick={() => onUpdateSlide(slide.id, { durationSeconds: Math.min(3600, duration + 2), ...(slide.type === 'video' ? { videoPlayFull: false } : {}) })} className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer" title="הארך ב־2 שניות">
                <Plus className="w-3 h-3" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 border-r border-white/15 pr-2.5 mr-0.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <select aria-label="אפקט מעבר לשקופית זו" value={slide.transitionEffect || 'default'} onChange={(e) => onUpdateSlide(slide.id, { transitionEffect: e.target.value })} className="h-6 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white px-2 outline-none cursor-pointer border border-white/15">
                {SLIDE_TRANSITIONS.map(([v2, l]) => (
                  <option key={v2} value={v2} className="text-slate-900">
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {slides.length > 1 && slides.length <= 14 && hud && (
        <div className="absolute bottom-3.5 inset-x-0 z-20 flex items-center justify-center gap-1.5 pointer-events-auto">
          {slides.map((s, k) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setDir(k > i ? 1 : -1);
                setIndex(k);
                setProgress(0);
              }}
              aria-label={`עבור לשקופית ${k + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${k === i ? 'w-6 bg-sky-400 shadow-xs' : 'w-2 bg-white/40 hover:bg-white/75'}`}
            />
          ))}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/10 z-20">
        <div style={{ width: `${progress}%` }} className="h-full bg-gradient-to-l from-sky-400 via-blue-500 to-amber-300 transition-[width] duration-75 ease-linear" />
      </div>
    </div>
  );
}
