'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CircleAlert, CircleCheck, LayoutList, LoaderCircle, Palette, Plus, Presentation, Settings, Square, X } from 'lucide-react';
import type { CalendarEvent, CalendarState, Slide, SlotOverride } from '@/lib/types';
import { SETTING_KEYS } from '@/lib/types';
import { fontStack, mergeTheme, normalizeCategory, type EmptyCellsConfig, type SlideshowConfig, type ThemeSettings, DEFAULT_EMPTY_CELLS, DEFAULT_SLIDESHOW } from '@/lib/theme';
import { hebrewDateLabel, hebrewOf, monthCells, monthLabel, monthOptions, stepMonth, toIso, upcomingWeeks, yearGematriya, yearMonths, yearOptions } from '@/lib/hebrew';
import { dropEventRelative, groupByDate, matchesClass, moveEventToDate, nudgeEvent } from '@/lib/board';
import { scheduleState } from '@/lib/slides';
import { newId, useCalendar } from '@/lib/client/useCalendar';
import Header, { type ControlTab, type ViewMode } from './Header';
import MonthGrid from './MonthGrid';
import YearView from './YearView';
import ListView from './ListView';
import Ticker from './Ticker';
import PinPad from './PinPad';
import EventEditor, { type AiChange } from './EventEditor';
import SlotEditor from './SlotEditor';
import ImportantAlerts from './ImportantAlerts';
import Slideshow from './Slideshow';
import ControlCenter from './ControlCenter';
import type { DesignZone } from './DesignPanel';
import { OFFICIAL_LOGO } from './Logo';

const LS_VIEW = 'nishmat_view_mode_v1';
const LS_CLASS = 'nishmat_selected_class_v1';
const LS_CATEGORY = 'nishmat_category_filter_v1';
const LS_SCREEN = 'nishmat_screen_display_mode_v1';
const SS_DISMISSED = 'nishmat_slideshow_dismissed_v1';
const SS_RELOAD_TS = 'nishmat_force_reload_seen_v1';
const SS_REFULLSCREEN = 'nishmat_refullscreen_v1';

interface UndoEntry {
  restore: CalendarEvent[];
  removeIds: string[];
  ticker: string | null;
}

function readLs(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeLs(key: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, v);
  } catch {
    /* private mode */
  }
}

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function CalendarApp() {
  const store = useCalendar();
  const { state, isAdmin, saveState, toast, showToast } = store;

  // ---- clock ----
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const todayIso = toIso(now);
  const hToday = useMemo(() => hebrewOf(new Date(`${todayIso}T12:00:00`)), [todayIso]);
  const hebrewTodayLabel = useMemo(() => hebrewDateLabel(todayIso), [todayIso]);

  // ---- view state ----
  const [viewMode, setViewModeState] = useState<ViewMode>('month');
  const [viewHYear, setViewHYear] = useState(hToday.hYear);
  const [viewHMonth, setViewHMonth] = useState(hToday.hMonth);
  const [selectedClass, setSelectedClassState] = useState('הכול');
  const [categoryFilter, setCategoryFilterState] = useState<string | null>(null);
  const [todayFocusSignal, setTodayFocusSignal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [screenMode, setScreenMode] = useState(false);
  const [boardTick, setBoardTick] = useState(0);

  useEffect(() => {
    const v = readLs(LS_VIEW);
    if (v === 'month' || v === 'rolling' || v === 'list' || v === 'year') setViewModeState(v);
    const c = readLs(LS_CLASS);
    if (c) setSelectedClassState(c);
    const cat = readLs(LS_CATEGORY);
    if (cat) setCategoryFilterState(cat);
    setScreenMode(readLs(LS_SCREEN) === '1');
  }, []);

  const setViewMode = useCallback((v: ViewMode) => {
    setViewModeState(v);
    writeLs(LS_VIEW, v);
  }, []);
  const setSelectedClass = useCallback((c: string) => {
    setSelectedClassState(c);
    writeLs(LS_CLASS, c === 'הכול' ? null : c);
  }, []);
  const setCategoryFilter = useCallback((c: string | null) => {
    setCategoryFilterState(c);
    writeLs(LS_CATEGORY, c);
  }, []);

  // ---- dialogs ----
  const [pinOpen, setPinOpen] = useState(false);
  const [editor, setEditor] = useState<{ open: boolean; event: CalendarEvent | null; date: string | null; mode?: 'choose' | 'ai' | 'manual' }>({ open: false, event: null, date: null });
  const [slotKeyOpen, setSlotKeyOpen] = useState<string | null>(null);
  const [control, setControl] = useState<{ open: boolean; tab: ControlTab; zone: DesignZone }>({ open: false, tab: 'events_ticker', zone: 'empty_cells' });
  const [preview, setPreview] = useState<{ slideId: string | null } | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [cursorHidden, setCursorHidden] = useState(false);

  useEffect(() => {
    try {
      setDismissedKey(sessionStorage.getItem(SS_DISMISSED));
    } catch {
      /* ignore */
    }
  }, []);

  // ---- derived data ----
  const theme: ThemeSettings = useMemo(() => {
    const t = mergeTheme(state?.themeSettings);
    return { ...t, globalFontScalePercent: Math.min(165, Math.max(75, Math.round(t.globalFontScalePercent || 100))) };
  }, [state?.themeSettings]);
  const emptyCells: EmptyCellsConfig = useMemo(() => ({ ...DEFAULT_EMPTY_CELLS, ...(state?.emptyCellsConfig || {}) }), [state?.emptyCellsConfig]);
  const slotOverrides: Record<string, SlotOverride> = useMemo(() => state?.perSlotOverrides || {}, [state?.perSlotOverrides]);
  const cfg: SlideshowConfig = useMemo(() => ({ ...DEFAULT_SLIDESHOW, ...(state?.slideshowConfig || {}) }), [state?.slideshowConfig]);
  const events = useMemo(() => state?.events || [], [state?.events]);
  const slides = useMemo(() => [...(state?.slides || [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)), [state?.slides]);
  const activeSlides = useMemo(() => slides.filter((s) => s.enabled !== false), [slides]);
  const tickerMessage = state?.tickerMessage ?? '';
  const logoSrc = theme.customHeaderLogoUrl || OFFICIAL_LOGO;
  const city = theme.zmanimCity || 'jerusalem';

  const filteredEvents = useMemo(
    () =>
      events.filter(
        (e) => matchesClass(e.targetClass || 'כלל הישיבה', selectedClass) && (!categoryFilter || normalizeCategory(e.category) === normalizeCategory(categoryFilter)),
      ),
    [events, selectedClass, categoryFilter],
  );
  const eventsByDate = useMemo(() => groupByDate(filteredEvents), [filteredEvents]);
  const allByDate = useMemo(() => groupByDate(events), [events]);

  const cells = useMemo(() => monthCells(viewHYear, viewHMonth, city), [viewHYear, viewHMonth, city]);
  const rolling = useMemo(() => (viewMode === 'rolling' ? upcomingWeeks(new Date(`${todayIso}T12:00:00`), city) : null), [viewMode, todayIso, city]);
  const yearData = useMemo(() => (viewMode === 'year' ? yearMonths(viewHYear, city) : []), [viewMode, viewHYear, city]);

  // ---- slideshow / broadcast ----
  const schedule = scheduleState(cfg, now);
  const forced = cfg.forceActive && !cfg.globalStopped;
  const broadcastActive = forced || schedule.active;
  const broadcastKey = forced ? `cmd-${cfg.commandTimestamp}` : schedule.active ? `win-${schedule.windowKey}` : '';
  const showBroadcast = broadcastActive && broadcastKey !== dismissedKey && activeSlides.length > 0 && !editor.open && !control.open;
  const showPreview = !!preview && activeSlides.length > 0;
  const slideshowOn = showPreview || showBroadcast;

  const dismissBroadcast = useCallback(() => {
    setPreview(null);
    if (broadcastKey) {
      setDismissedKey(broadcastKey);
      try {
        sessionStorage.setItem(SS_DISMISSED, broadcastKey);
      } catch {
        /* ignore */
      }
    }
  }, [broadcastKey]);

  // ---- writes ----
  const patchTheme = useCallback((p: Partial<ThemeSettings>) => store.patchSettings([{ key: 'themeSettings', value: p }]), [store]);
  const replaceTheme = useCallback((t: ThemeSettings) => store.patchSettings([{ key: 'themeSettings', value: t, replace: true }]), [store]);
  const patchEmptyCells = useCallback((p: Partial<EmptyCellsConfig>) => store.patchSettings([{ key: 'emptyCellsConfig', value: p }]), [store]);
  const patchSlideshow = useCallback((p: Partial<SlideshowConfig>) => store.patchSettings([{ key: 'slideshowConfig', value: p }]), [store]);
  const saveTicker = useCallback((m: string) => store.patchSettings([{ key: 'tickerMessage', value: m, replace: true }]), [store]);
  const saveOverride = useCallback(
    (key: string, o: SlotOverride | null) => {
      const next = { ...slotOverrides };
      if (o) next[key] = o;
      else delete next[key];
      store.patchSettings([{ key: 'perSlotOverrides', value: next, replace: true }]);
    },
    [slotOverrides, store],
  );

  const broadcastStart = useCallback(() => {
    if (!activeSlides.length) {
      showToast('אין שקופיות פעילות להצגה', 'error');
      return;
    }
    setPreview(null);
    setDismissedKey(null);
    patchSlideshow({ forceActive: true, globalStopped: false, commandTimestamp: Date.now() });
    showToast('המצגת שודרה לכל המסכים');
  }, [activeSlides.length, patchSlideshow, showToast]);
  const broadcastStop = useCallback(() => {
    setPreview(null);
    patchSlideshow({ forceActive: false, globalStopped: true, commandTimestamp: Date.now() });
    showToast('המצגת נעצרה בכל המסכים');
  }, [patchSlideshow, showToast]);

  const saveEventWithOrder = useCallback(
    (e: CalendarEvent) => {
      let ev = e;
      if (ev.sortOrder === undefined) {
        const same = allByDate.get(ev.startDate) || [];
        ev = { ...ev, sortOrder: (Math.max(0, ...same.filter((x) => x.id !== ev.id).map((x) => x.sortOrder ?? 0)) || same.length * 10) + 10 };
      }
      store.saveEvents([ev]);
    },
    [allByDate, store],
  );

  const duplicateEvent = useCallback(
    (e: CalendarEvent) => {
      const copy: CalendarEvent = { ...e, id: newId(), sortOrder: (e.sortOrder ?? 0) + 5 };
      store.saveEvents([copy]);
      showToast('האירוע שוכפל — אפשר לערוך את העותק');
      setEditor({ open: true, event: copy, date: null, mode: 'manual' });
    },
    [store, showToast],
  );

  const applyAi = useCallback(
    async (c: AiChange) => {
      const byId = new Map(events.map((e) => [e.id, e]));
      const restore: CalendarEvent[] = [];
      const removeIds: string[] = [];
      for (const u of c.upserts) {
        const prev = byId.get(u.id);
        if (prev) restore.push(prev);
        else removeIds.push(u.id);
      }
      for (const id of c.deletes) {
        const prev = byId.get(id);
        if (prev) restore.push(prev);
      }
      const ordered = c.upserts.map((u) => {
        if (u.sortOrder !== undefined) return u;
        const same = allByDate.get(u.startDate) || [];
        return { ...u, sortOrder: (Math.max(0, ...same.map((x) => x.sortOrder ?? 0)) || 0) + 10 };
      });
      const ok = await store.applyEventChanges(ordered, c.deletes);
      if (!ok) return false;
      if (c.tickerMessage !== null) await saveTicker(c.tickerMessage);
      setUndoStack((s) => [...s.slice(-19), { restore, removeIds, ticker: c.tickerMessage !== null ? tickerMessage : null }]);
      showToast(c.summary);
      return true;
    },
    [events, allByDate, store, saveTicker, tickerMessage, showToast],
  );
  const undoAi = useCallback(async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    await store.applyEventChanges(last.restore, last.removeIds);
    if (last.ticker !== null) await saveTicker(last.ticker);
    showToast('השינוי האחרון בוטל');
  }, [undoStack, store, saveTicker, showToast]);

  const exportCsv = useCallback(() => {
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['כותרת', 'קטגוריה', 'מתאריך', 'עד תאריך', 'תאריך עברי', 'זמן', 'שיעור', 'חשוב']];
    for (const e of [...events].sort((a, b) => a.startDate.localeCompare(b.startDate))) rows.push([e.title, e.category, e.startDate, e.endDate, e.hebrewDateLabel || hebrewDateLabel(e.startDate), e.timeOfDay, e.targetClass, e.isImportant ? 'כן' : '']);
    download(`nishmat-events-${todayIso}.csv`, '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }, [events, todayIso]);

  const exportBackup = useCallback(() => {
    if (!state) return;
    const data: Record<string, unknown> = { kind: 'nishmat-full-backup', exportedAt: new Date().toISOString(), events: state.events, slides: state.slides };
    for (const k of SETTING_KEYS) data[k] = state[k];
    download(`nishmat-backup-${todayIso}.json`, JSON.stringify(data, null, 2), 'application/json');
  }, [state, todayIso]);

  const importBackup = useCallback(
    async (file: File) => {
      try {
        const data = JSON.parse(await file.text()) as Partial<CalendarState>;
        if (!Array.isArray(data.events)) throw new Error('bad');
        if (!window.confirm(`לשחזר ${data.events.length} אירועים ואת כל ההגדרות מהקובץ? המצב הנוכחי יוחלף.`)) return;
        const keep = new Set(data.events.map((e) => e.id));
        await store.applyEventChanges(data.events, events.filter((e) => !keep.has(e.id)).map((e) => e.id));
        if (Array.isArray(data.slides)) {
          const keepS = new Set(data.slides.map((s) => s.id));
          const gone = slides.filter((s) => !keepS.has(s.id)).map((s) => s.id);
          if (gone.length) await store.deleteSlides(gone);
          if (data.slides.length) await store.saveSlides(data.slides);
        }
        const patches = SETTING_KEYS.filter((k) => data[k] !== undefined).map((k) => ({ key: k, value: data[k], replace: true }));
        if (patches.length) await store.patchSettings(patches);
        showToast('המערכת שוחזרה מהגיבוי');
      } catch {
        showToast('קובץ הגיבוי אינו תקין', 'error');
      }
    },
    [store, events, slides, showToast],
  );

  // ---- navigation ----
  const onStepMonth = useCallback(
    (d: number) => {
      const n = stepMonth(viewHYear, viewHMonth, d);
      setViewHYear(n.hYear);
      setViewHMonth(n.hMonth);
    },
    [viewHYear, viewHMonth],
  );
  const onStepYear = useCallback((d: number) => setViewHYear((y) => y + d), []);
  const jumpToday = useCallback(() => {
    setViewHYear(hToday.hYear);
    setViewHMonth(hToday.hMonth);
    setTodayFocusSignal((s) => s + 1);
  }, [hToday]);

  const doRefresh = useCallback(async () => {
    setRefreshing(true);
    setNow(new Date());
    await store.refresh();
    setBoardTick((t) => t + 1);
    setTimeout(() => setRefreshing(false), 400);
  }, [store]);

  // Screen-mode reload: seamless (refetch) or a hard browser reload.
  const lastReload = useRef(0);
  const screenReload = useCallback(() => {
    const t = Date.now();
    if (t - lastReload.current < 2000) return;
    lastReload.current = t;
    if (cfg.screenRefreshMode === 'hard_reload' && screenMode && !isAdmin) {
      try {
        if (document.fullscreenElement || cfg.screenAutoFullscreen) sessionStorage.setItem(SS_REFULLSCREEN, '1');
      } catch {
        /* ignore */
      }
      window.location.reload();
    } else doRefresh();
  }, [cfg.screenRefreshMode, cfg.screenAutoFullscreen, screenMode, isAdmin, doRefresh]);

  // Remote "F5 on all screens" command.
  const seenReloadTs = useRef<number | null>(null);
  useEffect(() => {
    if (!state) return;
    const ts = Number(cfg.screenForceReloadTs || 0);
    if (seenReloadTs.current === null) {
      seenReloadTs.current = ts;
      return;
    }
    if (ts > seenReloadTs.current) {
      seenReloadTs.current = ts;
      let seen = 0;
      try {
        seen = Number(sessionStorage.getItem(SS_RELOAD_TS) || 0);
      } catch {
        /* ignore */
      }
      if (ts > seen && Math.abs(Date.now() - ts) < 60_000) {
        try {
          sessionStorage.setItem(SS_RELOAD_TS, String(ts));
        } catch {
          /* ignore */
        }
        setTimeout(screenReload, 120);
      }
    }
  }, [state, cfg.screenForceReloadTs, screenReload]);

  // Periodic reload on display screens.
  const anyDialog = editor.open || control.open || pinOpen || !!slotKeyOpen;
  useEffect(() => {
    if (!screenMode || isAdmin) return;
    const m = Math.round(cfg.kioskHardReloadMinutes || 0);
    if (m <= 0) return;
    const t = setInterval(() => {
      if (!anyDialog && saveState === 'idle') screenReload();
    }, m * 60_000);
    return () => clearInterval(t);
  }, [screenMode, isAdmin, cfg.kioskHardReloadMinutes, anyDialog, saveState, screenReload]);

  // Fullscreen tracking + auto fullscreen on display screens.
  useEffect(() => {
    const on = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    on();
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const userExitedFs = useRef(false);
  const enterFullscreen = useCallback(() => {
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  }, []);
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      userExitedFs.current = true;
      document.exitFullscreen?.().catch(() => {});
    } else {
      userExitedFs.current = false;
      enterFullscreen();
    }
  }, [enterFullscreen]);
  useEffect(() => {
    let wanted = screenMode && cfg.screenAutoFullscreen;
    try {
      if (sessionStorage.getItem(SS_REFULLSCREEN) === '1') {
        sessionStorage.removeItem(SS_REFULLSCREEN);
        wanted = true;
      }
    } catch {
      /* ignore */
    }
    if (!wanted) return;
    // Browsers only allow fullscreen after a user gesture.
    const go = (e: Event) => {
      if (document.fullscreenElement || userExitedFs.current) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest?.('[role="dialog"], button, a, input, select, textarea')) return;
      enterFullscreen();
    };
    window.addEventListener('pointerdown', go);
    window.addEventListener('keydown', go);
    return () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
  }, [screenMode, cfg.screenAutoFullscreen, enterFullscreen]);

  // Keep display screens awake.
  useEffect(() => {
    if (!screenMode) return;
    let lock: { release?: () => Promise<void> } | null = null;
    let stop = false;
    const req = async () => {
      if (stop || document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<{ release?: () => Promise<void> }> } };
        lock = (await nav.wakeLock?.request('screen')) || null;
      } catch {
        /* not supported */
      }
    };
    req();
    const onVis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop = true;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.().catch(() => {});
    };
  }, [screenMode]);

  // Hide the mouse cursor on idle display screens.
  useEffect(() => {
    if (!(screenMode && !isAdmin && cfg.screenHideCursor)) {
      setCursorHidden(false);
      return;
    }
    let t = setTimeout(() => setCursorHidden(true), 3500);
    const wake = () => {
      setCursorHidden(false);
      clearTimeout(t);
      t = setTimeout(() => setCursorHidden(true), 3500);
    };
    const opts = { passive: true } as const;
    window.addEventListener('mousemove', wake, opts);
    window.addEventListener('pointerdown', wake, opts);
    window.addEventListener('keydown', wake, opts);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [screenMode, isAdmin, cfg.screenHideCursor]);

  // Keyboard: arrows move months/years, T or א jumps to today.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || anyDialog || slideshowOn) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || el.closest('[role="dialog"]'))) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (viewMode === 'year') onStepYear(-1);
        else onStepMonth(-1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (viewMode === 'year') onStepYear(1);
        else onStepMonth(1);
      } else if (e.key === 't' || e.key === 'T' || e.key === 'א') {
        e.preventDefault();
        jumpToday();
      } else if (e.key === 'F5' && screenMode && cfg.screenRefreshMode !== 'hard_reload') {
        e.preventDefault();
        screenReload();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [anyDialog, slideshowOn, viewMode, onStepMonth, onStepYear, jumpToday, screenMode, cfg.screenRefreshMode, screenReload]);

  // Global font scale: everything is rem-based, so scaling the root scales the board.
  useEffect(() => {
    document.documentElement.style.fontSize = `${theme.globalFontScalePercent}%`;
  }, [theme.globalFontScalePercent]);

  const openControl = useCallback((tab: ControlTab, section?: string) => {
    const zone = (section === 'ticker_design' ? 'ticker' : section) as DesignZone | undefined;
    setControl({ open: true, tab, zone: zone || 'empty_cells' });
  }, []);

  const lock = useCallback(async () => {
    await store.logout();
    setControl((c) => ({ ...c, open: false }));
    setEditor({ open: false, event: null, date: null });
    showToast('מצב עריכה ננעל');
  }, [store, showToast]);

  const closeEditor = useCallback(() => setEditor((e) => ({ ...e, open: false })), []);
  const closeControl = useCallback(() => setControl((c) => ({ ...c, open: false })), []);

  // ---- render helpers ----
  const boardHandlers = {
    onOpenSlotEditor: (k: string) => setSlotKeyOpen(k),
    onNewEventOnDate: (iso: string) => setEditor({ open: true, event: null, date: iso }),
    onEditEvent: (e: CalendarEvent) => setEditor({ open: true, event: e, date: null }),
    onDuplicateEvent: duplicateEvent,
    onDropOnDate: (id: string, iso: string) => {
      const changed = moveEventToDate(events, id, iso);
      if (changed.length) store.saveEvents(changed);
    },
    onDropRelative: (id: string, iso: string, targetId: string, placement: 'before' | 'after') => {
      const changed = dropEventRelative(events, id, iso, targetId, placement);
      if (changed.length) store.saveEvents(changed);
    },
    onNudge: (iso: string, id: string, dir: -1 | 1) => {
      const changed = nudgeEvent(events, eventsByDate.get(iso) || [], iso, id, dir);
      if (changed.length) store.saveEvents(changed);
    },
  };

  const isCurrentRealMonth = viewHYear === hToday.hYear && viewHMonth === hToday.hMonth;
  const monthTitle = viewMode === 'rolling' && rolling ? rolling.title : monthLabel(viewHYear, viewHMonth);
  const yearTitle = viewMode === 'rolling' && rolling ? rolling.yearTitle : `שנת ${yearGematriya(viewHYear)}`;

  const rootStyle = {
    backgroundColor: theme.canvasBgColor,
    backgroundImage: 'radial-gradient(at 15% 0%, rgba(37, 99, 235, 0.05) 0px, transparent 50%), radial-gradient(at 85% 100%, rgba(15, 23, 42, 0.04) 0px, transparent 50%)',
    ['--board-font' as string]: fontStack(theme.boardFontFamily),
    ['--heading-font' as string]: theme.headingFontFamily && theme.headingFontFamily !== 'inherit' ? fontStack(theme.headingFontFamily) : fontStack(theme.boardFontFamily),
  } as React.CSSProperties;

  const ticker = (embedded: boolean) =>
    theme.tickerVisible && (
      <footer className="shrink-0 pt-0.5">
        <Ticker
          message={tickerMessage}
          heightPx={theme.tickerHeightPx}
          fontSizePx={Math.round((theme.tickerFontSizePx || 18) * (theme.globalFontScalePercent / 100))}
          speedSeconds={theme.tickerSpeedSeconds}
          scrolling={theme.tickerScrolling}
          direction={theme.tickerDirection || 'ltr'}
          showBadge={theme.tickerShowBadge !== false}
          badgeText={theme.tickerBadgeText ?? 'כרוז'}
          separator={theme.tickerSeparator || '✦'}
          pauseOnHover={!!theme.tickerPauseOnHover}
          bgColor={theme.tickerBgColor}
          textColor={theme.tickerTextColor}
          borderColor={theme.tickerBorderColor}
          isAdminUnlocked={isAdmin && !embedded}
          onSaveMessage={saveTicker}
          onOpenTickerDesign={() => openControl('design', 'ticker')}
        />
      </footer>
    );

  const headerFor = (embedded: boolean, title: string, yTitle: string, hy: number, hm: number) => (
    <Header
      now={now}
      hebrewTodayLabel={hebrewTodayLabel}
      monthTitle={title}
      yearTitle={yTitle}
      viewMode={embedded ? 'month' : viewMode}
      onChangeViewMode={setViewMode}
      viewHYear={hy}
      viewHMonth={hm}
      isCurrentRealMonth={hy === hToday.hYear && hm === hToday.hMonth}
      isCurrentRealYear={hy === hToday.hYear}
      dropdownMonths={monthOptions(hToday.hYear, viewHYear)}
      dropdownYears={yearOptions(hToday.hYear, viewHYear)}
      theme={theme}
      selectedClass={selectedClass}
      onChangeSelectedClass={setSelectedClass}
      categoryFilter={categoryFilter}
      onChangeCategoryFilter={setCategoryFilter}
      onClearFilters={() => {
        setCategoryFilter(null);
        setSelectedClass('הכול');
      }}
      onStepMonth={onStepMonth}
      onSelectMonth={(y, m) => {
        setViewHYear(y);
        setViewHMonth(m);
      }}
      onStepYear={onStepYear}
      onSelectYear={(y) => setViewHYear(y)}
      onJumpToday={jumpToday}
      onRefresh={doRefresh}
      refreshing={refreshing}
      isFullscreen={isFullscreen}
      onToggleFullscreen={toggleFullscreen}
      onHiddenPinTrigger={() => (isAdmin ? openControl('events_ticker') : setPinOpen(true))}
      slidesCount={slides.length}
      activeSlidesCount={activeSlides.length}
      broadcastActive={broadcastActive}
      onStartSlideshowLocal={() => setPreview({ slideId: null })}
      onBroadcastStart={broadcastStart}
      onBroadcastStop={broadcastStop}
      onOpenControlCenter={openControl}
      isAdmin={isAdmin && !embedded}
      onLock={lock}
      saveState={saveState}
      onOpenNewEvent={() => setEditor({ open: true, event: null, date: todayIso })}
    />
  );

  const renderLiveCalendar = (slide: Slide) => {
    const scope = slide.calendarScope || 'current_month';
    let hy = hToday.hYear;
    let hm = hToday.hMonth;
    let c = monthCells(hy, hm, city);
    let title = monthLabel(hy, hm);
    let yTitle = `שנת ${yearGematriya(hy)}`;
    if (scope === 'upcoming_weeks') {
      const r = upcomingWeeks(new Date(`${todayIso}T12:00:00`), city);
      hy = r.startHYear;
      hm = r.startHMonth;
      c = r.cells;
      title = r.title;
      yTitle = r.yearTitle;
    } else if (scope === 'next_month') {
      const n = stepMonth(hy, hm, 1);
      hy = n.hYear;
      hm = n.hMonth;
      c = monthCells(hy, hm, city);
      title = `חודש הבא – ${monthLabel(hy, hm)}`;
      yTitle = `שנת ${yearGematriya(hy)}`;
    }
    return (
      <div dir="rtl" style={rootStyle} className="font-board h-screen w-full overflow-hidden flex flex-col text-slate-900 px-3 pt-2 pb-2 gap-1.5">
        {headerFor(true, title, yTitle, hy, hm)}
        <main className="flex-1 min-h-0 flex flex-col">
          <MonthGrid
            key={`slide-${slide.id}`}
            gridKey={scope === 'upcoming_weeks' ? `rolling-${title}` : `${hy}-${hm}`}
            cells={c}
            todayIso={todayIso}
            eventsByDate={allByDate}
            theme={theme}
            emptyCells={emptyCells}
            slotOverrides={slotOverrides}
            logoSrc={logoSrc}
            isAdmin={false}
            {...boardHandlers}
          />
        </main>
        {ticker(true)}
      </div>
    );
  };

  // ---- loading / error ----
  if (!state) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6" dir="rtl">
        {store.error ? (
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-6 text-center space-y-4">
            <h1 className="text-lg font-extrabold text-slate-900">לא ניתן לטעון את הלוח</h1>
            <p className="text-xs text-slate-600 break-words">{store.error}</p>
            <button type="button" onClick={() => store.refresh()} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer">
              נסה שוב
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-slate-600">
            <LoaderCircle className="w-8 h-8 animate-spin text-blue-600" />
            <span className="text-sm font-bold">טוען את לוח השנה...</span>
          </div>
        )}
      </div>
    );
  }

  const showMobileNav = !slideshowOn;

  return (
    <>
      <div
        dir="rtl"
        style={rootStyle}
        className={`font-board ${cursorHidden ? 'hide-cursor ' : ''}min-h-[100dvh] md:h-screen w-full max-w-[100vw] overflow-x-hidden overflow-y-auto md:overflow-hidden flex flex-col text-slate-900 px-2 md:px-3 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-2 gap-1.5`}
      >
        {headerFor(false, monthTitle, yearTitle, viewHYear, viewHMonth)}
        <main id="calendar-main-viewport" className="flex-1 min-h-0 flex flex-col">
          {viewMode === 'list' ? (
            <ListView
              events={events}
              todayIso={todayIso}
              selectedClass={selectedClass}
              categoryFilter={categoryFilter}
              theme={theme}
              todayFocusSignal={todayFocusSignal}
              isAdmin={isAdmin}
              onEditEvent={boardHandlers.onEditEvent}
              onAddNew={() => setEditor({ open: true, event: null, date: todayIso })}
            />
          ) : viewMode === 'year' ? (
            <YearView
              key={`year-${boardTick}`}
              hYear={viewHYear}
              months={yearData}
              todayIso={todayIso}
              todayFocusSignal={todayFocusSignal}
              eventsByDate={eventsByDate}
              theme={theme}
              emptyCells={emptyCells}
              slotOverrides={slotOverrides}
              logoSrc={logoSrc}
              isAdmin={isAdmin}
              onOpenMonth={(y, m) => {
                setViewHYear(y);
                setViewHMonth(m);
                setViewMode('month');
              }}
              onNewEventOnDate={boardHandlers.onNewEventOnDate}
              onEditEvent={boardHandlers.onEditEvent}
            />
          ) : (
            <MonthGrid
              key={`${viewMode}-${boardTick}`}
              gridKey={viewMode === 'rolling' && rolling ? `rolling-${rolling.title}` : `${viewHYear}-${viewHMonth}`}
              cells={viewMode === 'rolling' && rolling ? rolling.cells : cells}
              todayIso={todayIso}
              todayFocusSignal={todayFocusSignal}
              eventsByDate={eventsByDate}
              theme={theme}
              emptyCells={emptyCells}
              slotOverrides={slotOverrides}
              logoSrc={logoSrc}
              isAdmin={isAdmin}
              {...boardHandlers}
              onStepMonth={viewMode === 'month' ? onStepMonth : undefined}
            />
          )}
        </main>
        {ticker(false)}

        {showMobileNav && (
          <nav aria-label="ניווט מהיר לטלפון" className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-2.5 pt-2 pb-[calc(0.45rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(15,23,42,0.08)] no-print">
            {isAdmin ? (
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setEditor({ open: true, event: null, date: todayIso })} className="flex-[1.35] min-h-[46px] px-3 rounded-xl bg-gradient-to-l from-indigo-600 to-blue-600 active:from-indigo-700 active:to-blue-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm">
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>הוסף</span>
                </button>
                <button type="button" onClick={() => openControl('design', 'fonts')} className="flex-1 min-h-[46px] px-2 rounded-xl bg-indigo-50 active:bg-indigo-100 text-indigo-950 border border-indigo-200 text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap">
                  <Palette className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                  <span>פונט ועיצוב</span>
                </button>
                <button type="button" onClick={() => openControl('slideshow')} className="min-h-[46px] px-2.5 rounded-xl bg-slate-100 active:bg-slate-200 text-slate-900 border border-slate-200 text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap">
                  <Presentation className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                  <span>מצגת</span>
                </button>
                <button type="button" onClick={() => openControl('sync_security')} className="min-h-[46px] px-2.5 rounded-xl bg-slate-900 active:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap shadow-2xs">
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>הגדרות</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center bg-slate-100 rounded-xl p-0.5 flex-1">
                  {(
                    [
                      ['month', 'חודש', CalendarDays],
                      ['list', 'רשימה', LayoutList],
                      ['year', 'שנה', CalendarDays],
                    ] as const
                  ).map(([v, l, Icon]) => (
                    <button key={v} type="button" onClick={() => setViewMode(v)} className={`flex-1 min-h-[42px] px-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${viewMode === v ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {l}
                    </button>
                  ))}
                </div>
                {activeSlides.length > 0 && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {broadcastActive && broadcastKey === dismissedKey ? (
                      <button type="button" onClick={() => setDismissedKey(null)} className="min-h-[44px] px-2.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                        <Presentation className="w-3.5 h-3.5" />
                        מצגת
                      </button>
                    ) : (
                      <button type="button" onClick={() => setPreview({ slideId: null })} className="min-h-[44px] px-2.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                        <Presentation className="w-3.5 h-3.5" />
                        מצגת
                      </button>
                    )}
                    {showBroadcast && (
                      <button type="button" onClick={dismissBroadcast} className="min-h-[44px] px-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap">
                        <Square className="w-3 h-3 fill-current" />
                        סגור
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </nav>
        )}
      </div>

      {!slideshowOn && <ImportantAlerts events={events} theme={theme} isAdmin={isAdmin} onEditEvent={isAdmin ? boardHandlers.onEditEvent : undefined} />}

      {slideshowOn && (
        <Slideshow
          slides={activeSlides}
          config={cfg}
          now={now}
          hebrewTodayLabel={hebrewTodayLabel}
          isAdmin={isAdmin}
          personalPreview={showPreview}
          initialSlideId={preview?.slideId ?? null}
          logoUrl={theme.customHeaderLogoUrl || undefined}
          onUpdateSlide={isAdmin ? (id, patch) => {
            const s = slides.find((x) => x.id === id);
            if (s) store.saveSlides([{ ...s, ...patch }]);
          } : undefined}
          onUpdateGlobalTransition={isAdmin ? (t) => patchSlideshow({ transitionEffect: t }) : undefined}
          onOpenSettings={
            isAdmin
              ? () => {
                  dismissBroadcast();
                  openControl('slideshow');
                }
              : undefined
          }
          onBroadcastStartAll={isAdmin ? broadcastStart : undefined}
          onStopAllScreens={isAdmin ? broadcastStop : undefined}
          onExit={dismissBroadcast}
          renderLiveCalendar={renderLiveCalendar}
        />
      )}

      <PinPad
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onLogin={async (pin) => {
          const r = await store.login(pin);
          if (r.ok) showToast('מצב עריכה נפתח — כל שינוי נשמר אוטומטית');
          return r;
        }}
      />

      {isAdmin && (
        <EventEditor
          isOpen={editor.open}
          initialEvent={editor.event}
          defaultDateIso={editor.date}
          initialMode={editor.mode}
          todayIso={todayIso}
          theme={theme}
          currentEvents={events}
          tickerMessage={tickerMessage}
          canUndoAi={undoStack.length > 0}
          onUndoAi={undoAi}
          onApplyAi={applyAi}
          onClose={closeEditor}
          onSave={saveEventWithOrder}
          onDuplicate={duplicateEvent}
          onDelete={(id) => store.deleteEvents([id])}
        />
      )}

      {isAdmin && slotKeyOpen && (
        <SlotEditor
          slotKey={slotKeyOpen}
          override={slotOverrides[slotKeyOpen] || null}
          emptyCells={emptyCells}
          theme={theme}
          logoSrc={logoSrc}
          onSaveOverride={saveOverride}
          onPatchEmptyCells={patchEmptyCells}
          onPatchTheme={patchTheme}
          onClose={() => setSlotKeyOpen(null)}
          onError={(m) => showToast(m, 'error')}
        />
      )}

      {isAdmin && (
        <ControlCenter
          isOpen={control.open}
          initialTab={control.tab}
          initialZone={control.zone}
          onClose={closeControl}
          todayIso={todayIso}
          events={events}
          onOpenNewEvent={() => setEditor({ open: true, event: null, date: todayIso })}
          onEditEvent={boardHandlers.onEditEvent}
          onDuplicateEvent={duplicateEvent}
          onDeleteEvent={(id) => store.deleteEvents([id])}
          onExportCsv={exportCsv}
          tickerMessage={tickerMessage}
          onChangeTickerMessage={saveTicker}
          theme={theme}
          onPatchTheme={patchTheme}
          onReplaceTheme={replaceTheme}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          selectedClass={selectedClass}
          onChangeSelectedClass={setSelectedClass}
          categoryFilter={categoryFilter ?? 'all'}
          onChangeCategoryFilter={(c) => setCategoryFilter(c === 'all' ? null : c)}
          emptyCells={emptyCells}
          slotOverridesCount={Object.keys(slotOverrides).length}
          onPatchEmptyCells={patchEmptyCells}
          onClearAllSlotOverrides={() => store.patchSettings([{ key: 'perSlotOverrides', value: {}, replace: true }])}
          logoSrc={logoSrc}
          slides={slides}
          slideshowConfig={cfg}
          isSlideshowActiveNow={broadcastActive}
          onSaveSlides={store.saveSlides}
          onDeleteSlide={(id) => store.deleteSlides([id])}
          onPatchSlideshowConfig={patchSlideshow}
          onPreviewSlideshow={(id) => {
            closeControl();
            setPreview({ slideId: id ?? null });
          }}
          onBroadcastStartAll={broadcastStart}
          onBroadcastStopAll={broadcastStop}
          autoRefreshMinutes={state.autoRefreshMinutes || 2}
          onChangeAutoRefreshMinutes={(m) => store.patchSettings([{ key: 'autoRefreshMinutes', value: m, replace: true }])}
          onSyncNow={async () => {
            await doRefresh();
            showToast('הנתונים סונכרנו');
          }}
          isScreenDisplayMode={screenMode}
          onToggleScreenDisplayMode={(on) => {
            setScreenMode(on);
            writeLs(LS_SCREEN, on ? '1' : null);
          }}
          onTriggerRemoteF5={() => {
            patchSlideshow({ screenForceReloadTs: Date.now() });
            showToast('פקודת ריענון נשלחה לכל המסכים');
          }}
          onTriggerLocalF5={screenReload}
          onExportFullBackup={exportBackup}
          onImportFullBackup={importBackup}
          onLock={lock}
          onError={(m) => showToast(m, 'error')}
          onToast={(m) => showToast(m)}
        />
      )}

      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] max-w-md w-[92vw] no-print" role="status">
          <div className={`rounded-2xl border shadow-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs font-bold ${toast.kind === 'ok' ? 'bg-emerald-50/95 border-emerald-300 text-emerald-950' : 'bg-amber-50/95 border-amber-300 text-amber-950'}`}>
            {toast.kind === 'ok' ? <CircleCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> : <CircleAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />}
            <div className="flex-1 leading-snug">{toast.text}</div>
            <X className="w-4 h-4 opacity-0" />
          </div>
        </div>
      )}
    </>
  );
}
