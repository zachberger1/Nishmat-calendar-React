'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, BellRing, CalendarDays, Check, Copy, LoaderCircle, Paperclip, PenLine, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import type { CalendarEvent } from '@/lib/types';
import type { ThemeSettings } from '@/lib/theme';
import { CATEGORIES, categoryLabel, categoryStyle, classList } from '@/lib/theme';
import { addDaysIso, hebrewDateLabel, isHiddenDay, toIso } from '@/lib/hebrew';
import { daysBetween } from '@/lib/board';
import { newId } from '@/lib/client/useCalendar';
import { parseEventTime } from './ImportantAlerts';

const TIME_PRESETS = ['כל היום', 'בוקר', 'צהרים', 'אחה"צ', 'ערב', '18:30', '20:00'];

type Mode = 'choose' | 'ai' | 'manual';

export interface AiChange {
  upserts: CalendarEvent[];
  deletes: string[];
  tickerMessage: string | null;
  summary: string;
}

interface AiOp {
  action: 'add' | 'update' | 'delete';
  eventId: string | null;
  event: Omit<CalendarEvent, 'id' | 'hebrewDateLabel' | 'sortOrder'> | null;
}

function fromAi(e: NonNullable<AiOp['event']>, base?: CalendarEvent): CalendarEvent {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(e.startDate) ? e.startDate : base?.startDate || toIso(new Date());
  const end = /^\d{4}-\d{2}-\d{2}$/.test(e.endDate) && e.endDate >= start ? e.endDate : start;
  return {
    ...(base || {}),
    id: base?.id || newId(),
    title: e.title.trim() || base?.title || 'אירוע',
    category: e.category,
    startDate: start,
    endDate: end,
    hebrewDateLabel: hebrewDateLabel(start),
    timeOfDay: e.timeOfDay?.trim() || 'כל היום',
    targetClass: e.targetClass?.trim() || 'כלל הישיבה',
    isImportant: !!e.isImportant,
  };
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error('שגיאה בקריאת הקובץ'));
    r.onload = () => resolve(String(r.result || ''));
    r.readAsDataURL(file);
  });
}

function AiPanel({
  todayIso,
  selectedDateIso,
  editingEvent,
  currentEvents,
  tickerMessage,
  canUndo,
  onUndo,
  onApply,
  onFillDraft,
  onEditingUpdated,
  onEditingDeleted,
}: {
  todayIso: string;
  selectedDateIso: string;
  editingEvent: CalendarEvent | null;
  currentEvents: CalendarEvent[];
  tickerMessage: string;
  canUndo: boolean;
  onUndo?: () => void;
  onApply: (c: AiChange) => Promise<boolean>;
  onFillDraft: (e: CalendarEvent) => void;
  onEditingUpdated: (e: CalendarEvent) => void;
  onEditingDeleted: () => void;
}) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; mediaType?: string; data?: string; text?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, []);

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setMsg(null);
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
      setFile({ name: f.name, text: (await f.text()).slice(0, 35000) });
      return;
    }
    const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
    if (!ok.includes(f.type)) {
      setMsg({ ok: false, text: 'אפשר לצרף תמונה (JPG/PNG/WEBP), PDF או קובץ טבלה (CSV/TXT)' });
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setMsg({ ok: false, text: 'הקובץ גדול מדי (עד 5MB)' });
      return;
    }
    const url = await readFile(f);
    setFile({ name: f.name, mediaType: f.type, data: url.includes(',') ? url.split(',')[1] : url });
  };

  const run = async (override?: string) => {
    const prompt = (override ?? text).trim();
    if ((!prompt && !file) || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const fullPrompt = file?.text ? `${prompt || 'ייבא את האירועים מהקובץ המצורף:'}\n\n${file.text}` : prompt || 'ייבא את האירועים מהקובץ המצורף';
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: fullPrompt,
          attachments: file?.data && file.mediaType ? [{ mediaType: file.mediaType, data: file.data }] : [],
          events: currentEvents,
          todayIso,
          selectedDateIso: selectedDateIso || editingEvent?.startDate || todayIso,
          editingEventId: editingEvent?.id,
          tickerMessage,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        reply?: string;
        operations?: AiOp[];
        tickerMessage?: string | null;
        warnings?: string[];
      };
      if (!res.ok) {
        setMsg({ ok: false, text: data.error || 'לא ניתן היה לעבד את הבקשה. נסו לנסח בקצרה.' });
        return;
      }
      const ops = data.operations || [];
      const byId = new Map(currentEvents.map((e) => [e.id, e]));
      let adds = ops.filter((o) => o.action === 'add' && o.event).map((o) => fromAi(o.event!));
      let updates = ops
        .filter((o) => o.action === 'update' && o.event && o.eventId && byId.has(o.eventId))
        .map((o) => fromAi(o.event!, byId.get(o.eventId!)));
      const deletes = ops.filter((o) => o.action === 'delete' && o.eventId && byId.has(o.eventId)).map((o) => o.eventId!);
      const ticker = data.tickerMessage && data.tickerMessage.trim() ? data.tickerMessage.trim() : null;
      let summary = data.reply || 'השינוי בוצע ונשמר אוטומטית בלוח!';
      const warn = (data.warnings || []).filter(Boolean).join(' · ');

      // Editing one event and the model proposed a single "new" event: treat it as an edit.
      if (editingEvent && adds.length === 1 && updates.length === 0 && deletes.length === 0 && !/^(?:תוסיף|הוסף|להוסיף|צור|תצור|ליצור|אירוע\s+חדש)/.test(prompt)) {
        updates = [{ ...adds[0], id: editingEvent.id, sortOrder: editingEvent.sortOrder }];
        adds = [];
        summary = `עודכן האירוע "${updates[0].title}"`;
      }
      // New event with a single add: fill the manual form so the admin can check it.
      if (!editingEvent && adds.length === 1 && updates.length === 0 && deletes.length === 0 && !ticker) {
        onFillDraft(adds[0]);
        setText('');
        setFile(null);
        setMsg({ ok: true, text: 'האירוע החדש מולא ונשמר אוטומטית בלוח!' });
        return;
      }
      if (adds.length || updates.length || deletes.length || ticker) {
        const ok = await onApply({ upserts: [...adds, ...updates], deletes, tickerMessage: ticker, summary });
        if (!ok) return;
        setText('');
        setFile(null);
        if (editingEvent && deletes.includes(editingEvent.id)) {
          onEditingDeleted();
          return;
        }
        const mine = editingEvent && updates.find((u) => u.id === editingEvent.id);
        if (mine) onEditingUpdated(mine);
        setMsg({ ok: true, text: warn ? `${summary} (${warn})` : summary });
        return;
      }
      setMsg({ ok: false, text: data.reply || warn || 'לא נמצא אירוע מתאים. נסו למשל: "תוזיז את האירוע הקרוב לשבוע הבא" או "תמחק את המבחן".' });
    } catch {
      setMsg({ ok: false, text: 'אין חיבור לשרת. נסו שוב.' });
    } finally {
      setBusy(false);
    }
  };

  const quick = (s: string, submit = false) => {
    setMsg(null);
    setText(s);
    if (submit) run(s);
    else
      setTimeout(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(s.length, s.length);
        }
      }, 10);
  };

  const chip = (label: string, onClick: () => void, tone: 'indigo' | 'red' | 'emerald' = 'indigo') => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`min-h-[32px] sm:min-h-0 px-2.5 py-1 sm:py-0.5 rounded-lg sm:rounded-md bg-white border text-xs sm:text-[10.5px] font-bold cursor-pointer ${tone === 'red' ? 'hover:bg-red-50 border-red-200 text-red-700' : tone === 'emerald' ? 'hover:bg-emerald-50 border-emerald-200 text-emerald-800' : 'hover:bg-indigo-100 border-indigo-200 text-indigo-900'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="rounded-xl border border-indigo-200/90 bg-indigo-50/50 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-950">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>AI מהיר — הזזה, שינוי, מחיקה או הוספה (לא חייב ליצור אירוע)</span>
        </div>
        {canUndo && onUndo && (
          <button type="button" onClick={onUndo} className="text-[11px] font-bold text-amber-800 hover:text-amber-950 inline-flex items-center gap-1 cursor-pointer">
            <RotateCcw className="w-3 h-3" />
            <span>בטל שינוי אחרון</span>
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input ref={fileRef} type="file" accept="image/*,.pdf,.csv,.tsv,.txt" onChange={pickFile} className="hidden" />
        <button type="button" onClick={() => fileRef.current?.click()} title="צרף קובץ טבלה או תמונה של לוח" className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg bg-white hover:bg-slate-100 border border-indigo-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer">
          <Paperclip className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
        </button>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              run();
            }
          }}
          placeholder={editingEvent ? 'למשל: "תוזיז לשבוע הבא", "תשנה שעה ל-20:30", "תמחק"...' : 'למשל: "תוזיז את האירוע מחר לשבוע הבא", "תמחק...", או אירוע חדש'}
          className="flex-1 min-w-0 h-10 sm:h-8 rounded-xl sm:rounded-lg border border-indigo-200 bg-white px-3 sm:px-2.5 text-base sm:text-xs font-medium text-slate-900 focus:border-indigo-600 outline-none"
        />
        <button type="button" disabled={busy || (!text.trim() && !file)} onClick={() => run()} className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-xl sm:rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors">
          {busy ? <LoaderCircle className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" /> : <span>בצע</span>}
        </button>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-1 flex-wrap pt-0.5">
        {editingEvent
          ? [
              chip('הזז לשבוע הבא', () => quick('תוזיז לשבוע הבא', true)),
              chip('הזז למחרתיים', () => quick('תוזיז למחרתיים', true)),
              chip('שנה שעה/שם...', () => quick('תשנה את השעה ל-')),
              chip('מחק אירוע', () => quick('תמחק את האירוע הזה', true), 'red'),
            ]
          : [
              chip('להזיז אירוע...', () => quick('תוזיז את ')),
              chip('לשנות אירוע...', () => quick('תשנה את ')),
              chip('למחוק אירוע...', () => quick('תמחק את '), 'red'),
              chip('ליצור אירוע...', () => quick('מחר בערב '), 'emerald'),
            ]}
      </div>
      {file && (
        <div className="flex items-center justify-between text-[11px] font-bold text-indigo-900 bg-white/80 rounded-md px-2 py-1">
          <span className="truncate">קובץ: {file.name}</span>
          <button type="button" onClick={() => setFile(null)} className="text-red-600 hover:underline mr-2 cursor-pointer">
            הסר
          </button>
        </div>
      )}
      {busy && <p className="text-[11px] font-bold text-indigo-800">ה-AI מעבד את הבקשה...</p>}
      {msg && <p className={`text-[11px] font-bold leading-snug ${msg.ok ? 'text-emerald-700' : 'text-amber-800'}`}>{msg.text}</p>}
    </div>
  );
}

export default function EventEditor({
  isOpen,
  initialEvent,
  defaultDateIso,
  initialMode,
  todayIso,
  theme,
  currentEvents,
  tickerMessage,
  canUndoAi,
  onUndoAi,
  onApplyAi,
  onClose,
  onSave,
  onDuplicate,
  onDelete,
}: {
  isOpen: boolean;
  initialEvent: CalendarEvent | null;
  defaultDateIso?: string | null;
  initialMode?: Mode;
  todayIso: string;
  theme: ThemeSettings;
  currentEvents: CalendarEvent[];
  tickerMessage: string;
  canUndoAi: boolean;
  onUndoAi?: () => void;
  onApplyAi: (c: AiChange) => Promise<boolean>;
  onClose: () => void;
  onSave: (e: CalendarEvent) => void;
  onDuplicate?: (e: CalendarEvent) => void;
  onDelete?: (id: string) => void;
}) {
  const [mode, setMode] = useState<Mode>('choose');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('כל היום');
  const [targetClass, setTargetClass] = useState('כלל הישיבה');
  const [important, setImportant] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const opened = useRef(false);
  const original = useRef<CalendarEvent | null>(null);
  const idRef = useRef('');
  const createdNew = useRef(false);
  const deleted = useRef(false);
  const lastSig = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const titleRef = useRef<HTMLInputElement>(null);

  const sigOf = (e: { title: string; category: string; startDate: string; endDate: string; timeOfDay: string; targetClass: string; isImportant?: boolean }) =>
    JSON.stringify({ title: e.title.trim(), category: e.category, startDate: e.startDate, endDate: e.endDate, timeOfDay: e.timeOfDay.trim(), targetClass: e.targetClass.trim(), isImportant: !!e.isImportant });

  const loadInto = (e: CalendarEvent) => {
    setTitle(e.title);
    setCategory(e.category);
    setStartDate(e.startDate);
    setEndDate(e.endDate);
    setTimeOfDay(e.timeOfDay || 'כל היום');
    setTargetClass(e.targetClass || 'כלל הישיבה');
    setImportant(!!e.isImportant);
  };

  useEffect(() => {
    if (isOpen && !opened.current) {
      opened.current = true;
      deleted.current = false;
      setSaveStatus('idle');
      if (initialEvent) {
        setMode(initialMode === 'ai' ? 'ai' : 'manual');
        original.current = { ...initialEvent };
        idRef.current = initialEvent.id;
        createdNew.current = false;
        loadInto(initialEvent);
        lastSig.current = sigOf({ ...initialEvent, timeOfDay: initialEvent.timeOfDay || 'כל היום', targetClass: initialEvent.targetClass || 'כלל הישיבה' });
      } else {
        setMode(initialMode || 'choose');
        const d = defaultDateIso || todayIso;
        original.current = null;
        idRef.current = newId();
        createdNew.current = false;
        setTitle('');
        setCategory(CATEGORIES[0]);
        setStartDate(d);
        setEndDate(d);
        setTimeOfDay('כל היום');
        setTargetClass('כלל הישיבה');
        setImportant(false);
        lastSig.current = '';
      }
    } else if (!isOpen && opened.current) {
      opened.current = false;
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialEvent, defaultDateIso, initialMode]);

  useEffect(() => {
    if (isOpen && mode === 'manual' && !initialEvent && !title) {
      const t = setTimeout(() => titleRef.current?.focus(), 70);
      return () => clearTimeout(t);
    }
  }, [isOpen, mode, initialEvent, title]);

  const hidden = isHiddenDay(title);

  const build = useCallback(() => {
    const t = title.trim();
    if (!t || !startDate || isHiddenDay(t)) return null;
    const end = endDate && endDate >= startDate ? endDate : startDate;
    const payload: CalendarEvent = {
      id: idRef.current,
      title: t,
      category,
      startDate,
      endDate: end,
      hebrewDateLabel: hebrewDateLabel(startDate),
      timeOfDay: timeOfDay.trim() || 'כל היום',
      targetClass: targetClass.trim() || 'כלל הישיבה',
      sortOrder: original.current?.sortOrder,
      isImportant: important,
    };
    return { payload, sig: sigOf(payload) };
  }, [title, category, startDate, endDate, timeOfDay, targetClass, important]);

  const flush = useCallback(() => {
    if (deleted.current) return false;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const b = build();
    if (!b) return false;
    if (b.sig !== lastSig.current) {
      lastSig.current = b.sig;
      if (!original.current) createdNew.current = true;
      saveRef.current(b.payload);
      setSaveStatus('saved');
    }
    return true;
  }, [build]);

  // Autosave 320 ms after the last change.
  useEffect(() => {
    if (!isOpen || deleted.current) return;
    const b = build();
    if (!b || b.sig === lastSig.current) return;
    setSaveStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      lastSig.current = b.sig;
      if (!original.current) createdNew.current = true;
      saveRef.current(b.payload);
      setSaveStatus('saved');
    }, 320);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [isOpen, build]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        flush();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, flush, onClose]);

  if (!isOpen) return null;

  const today = todayIso || toIso(new Date());
  const setStartKeepLength = (d: string) => {
    const len = startDate && endDate && endDate >= startDate ? Math.max(0, daysBetween(startDate, endDate)) : 0;
    setStartDate(d);
    setEndDate(addDaysIso(d, len));
  };
  const close = () => {
    flush();
    onClose();
  };
  const cancel = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!deleted.current) {
      if (original.current) onSave({ ...original.current });
      else if (createdNew.current && onDelete) onDelete(idRef.current);
    }
    onClose();
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hidden) return;
    if (!title.trim()) onClose();
    else if (startDate) {
      flush();
      onClose();
    }
  };
  const classes = Array.from(new Set([...classList(theme), 'שיעור א1', 'שיעור א2']));
  const hebStart = startDate ? hebrewDateLabel(startDate) : '';
  const estimate = important ? parseEventTime(timeOfDay) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialEvent ? 'עריכת אירוע' : 'הוספה או שינוי בלוח'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/35 p-0 sm:p-4 no-print"
      onClick={close}
    >
      <div className="bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-300 w-full sm:max-w-md max-h-[92dvh] sm:max-h-[85dvh] pb-[env(safe-area-inset-bottom)] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()} dir="rtl">
        <div className="sticky top-0 z-10 px-4 pt-2.5 pb-2.5 sm:py-3 border-b border-slate-100 bg-white/95 backdrop-blur-sm">
          <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-2 sm:hidden" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {!initialEvent && mode !== 'choose' && (
                <button type="button" onClick={() => setMode('choose')} className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer" title="חזרה לבחירת מצב" aria-label="חזרה לבחירה">
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <CalendarDays className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 truncate">
                  {initialEvent ? 'עריכת אירוע' : mode === 'choose' ? 'הוספה או שינוי בלוח' : mode === 'ai' ? 'שנה או הוסף עם AI' : 'הוספת אירוע ידנית'}
                </h2>
                {hebStart && mode === 'choose' && <p className="text-[11px] font-bold text-blue-700 truncate">{hebStart}</p>}
              </div>
              {saveStatus !== 'idle' && <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap mr-1">· {saveStatus === 'saving' ? 'שומר...' : 'נשמר אוטומטית'}</span>}
            </div>
            <button type="button" onClick={close} className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center transition-colors cursor-pointer shrink-0" aria-label="סגור">
              <X className="w-4 h-4 text-slate-600" />
            </button>
          </div>
          {mode !== 'choose' && (
            <div className="grid grid-cols-2 gap-1.5 mt-2.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              <button type="button" onClick={() => setMode('ai')} className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mode === 'ai' ? 'bg-indigo-600 text-white shadow-xs' : 'text-indigo-900 hover:bg-white/70'}`}>
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>שנה / הוסף עם AI</span>
              </button>
              <button type="button" onClick={() => setMode('manual')} className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mode === 'manual' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-800 hover:bg-white/70'}`}>
                <PenLine className="w-4 h-4 shrink-0" />
                <span>{initialEvent ? 'עריכה ידנית' : 'הוספה ידנית'}</span>
              </button>
            </div>
          )}
        </div>

        {mode === 'choose' ? (
          <div className="p-4 sm:p-5 space-y-3">
            <p className="text-xs font-bold text-slate-600 text-center">בחרו איך תרצו לעדכן את הלוח:</p>
            <button type="button" onClick={() => setMode('ai')} className="w-full text-right rounded-2xl p-4 bg-gradient-to-l from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 active:scale-[0.99] text-white shadow-[0_8px_24px_-6px_rgba(79,70,229,0.45)] transition-all flex items-center gap-3.5 cursor-pointer">
              <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/25 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-extrabold tracking-tight">שנה עם AI</span>
                  <span className="px-2 py-0.5 rounded-md bg-white/20 text-[10.5px] font-extrabold">מהיר וחכם</span>
                </div>
                <p className="text-xs sm:text-[13px] text-white/90 font-medium mt-0.5 leading-snug">כתבו בחופשיות להוסיף, להזיז, לשנות או למחוק אירועים — או צרפו תמונה/טבלה</p>
              </div>
            </button>
            <button type="button" onClick={() => setMode('manual')} className="w-full text-right rounded-2xl p-4 bg-white hover:bg-slate-50 active:bg-slate-100 active:scale-[0.99] text-slate-900 border-2 border-slate-200 hover:border-blue-500 shadow-xs transition-all flex items-center gap-3.5 cursor-pointer">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                <PenLine className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">הוספה ידנית</div>
                <p className="text-xs sm:text-[13px] text-slate-600 font-medium mt-0.5 leading-snug">מילוי פשוט ונוח של שם האירוע, תאריך, שעה, קטגוריה ושיעור</p>
              </div>
            </button>
          </div>
        ) : mode === 'ai' ? (
          <div className="p-4 space-y-3.5">
            {initialEvent && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[11px] font-bold text-slate-500">אירוע נבחר:</span>
                  <span className="block text-xs font-extrabold text-slate-900 truncate">
                    {title || initialEvent.title} · {hebrewDateLabel(startDate || initialEvent.startDate)}
                  </span>
                </div>
              </div>
            )}
            <AiPanel
              todayIso={today}
              selectedDateIso={startDate || today}
              editingEvent={initialEvent}
              currentEvents={currentEvents}
              tickerMessage={tickerMessage}
              canUndo={canUndoAi}
              onUndo={onUndoAi}
              onApply={onApplyAi}
              onFillDraft={(e) => {
                loadInto({ ...e, category: (CATEGORIES as readonly string[]).includes(e.category) ? e.category : CATEGORIES[0] });
                setMode('manual');
              }}
              onEditingUpdated={(e) => {
                original.current = { ...e };
                lastSig.current = sigOf({ ...e, timeOfDay: e.timeOfDay || 'כל היום', targetClass: e.targetClass || 'כלל הישיבה' });
                loadInto(e);
                setSaveStatus('saved');
              }}
              onEditingDeleted={() => {
                deleted.current = true;
                if (timer.current) {
                  clearTimeout(timer.current);
                  timer.current = null;
                }
                original.current = null;
                createdNew.current = false;
                onClose();
              }}
            />
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setMode('manual')} className="min-h-[42px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
                <PenLine className="w-3.5 h-3.5" />
                <span>מעבר לטופס ידני</span>
              </button>
              <button type="button" onClick={close} className="min-h-[42px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                <Check className="w-4 h-4" />
                <span>סיום</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="p-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">שם האירוע</label>
              <input
                ref={titleRef}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="לדוגמה: יציאה כיתתית – שיעור ב׳"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 sm:py-2 text-base sm:text-sm font-semibold text-slate-900 focus:border-blue-600 outline-none transition-all"
              />
              {hidden && <p className="text-xs font-semibold text-amber-800 mt-1">מועדים אזרחיים, נוצריים ויום הזיכרון לרבין הוסרו מהלוח ואינם נשמרים.</p>}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">קטגוריה</label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => {
                  const st = categoryStyle(c, theme.categoryColors);
                  const on = category === c;
                  return (
                    <button key={c} type="button" onClick={() => setCategory(c)} style={{ backgroundColor: st.bg, color: st.text }} className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-lg text-xs sm:text-[11px] font-bold border transition-all cursor-pointer ${on ? 'ring-2 ring-slate-900 border-slate-900 scale-[1.02]' : 'border-black/10 opacity-80 hover:opacity-100'}`}>
                      {categoryLabel(c, theme)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-slate-700">בחירת תאריך</label>
                <div className="flex items-center gap-1 flex-wrap">
                  <button type="button" onClick={() => setStartKeepLength(today)} className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer">
                    היום
                  </button>
                  <button type="button" onClick={() => setStartKeepLength(addDaysIso(today, 1))} className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-800 cursor-pointer">
                    מחר
                  </button>
                  {startDate && (
                    <>
                      <button type="button" onClick={() => setStartKeepLength(addDaysIso(startDate, 1))} className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-blue-800 cursor-pointer">
                        +יום
                      </button>
                      <button type="button" onClick={() => setStartKeepLength(addDaysIso(startDate, 7))} className="min-h-[30px] px-2.5 py-0.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-bold text-blue-800 cursor-pointer">
                        +שבוע
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">מתאריך</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => {
                      const v = e.target.value;
                      setStartDate(v);
                      if (!endDate || endDate < v) setEndDate(v);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-slate-900 tabular-nums focus:border-blue-600 outline-none"
                  />
                  {startDate && <span className="block text-[11px] font-semibold text-blue-700 mt-0.5">{hebrewDateLabel(startDate)}</span>}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-0.5">עד תאריך</label>
                  <input type="date" required min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-slate-900 tabular-nums focus:border-blue-600 outline-none" />
                  {endDate && <span className="block text-[11px] font-semibold text-slate-500 mt-0.5">{hebrewDateLabel(endDate)}</span>}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">כיתה / קהל יעד</label>
                <input list="class-options-list" value={targetClass} onChange={(e) => setTargetClass(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-slate-900 focus:border-blue-600 outline-none" />
                <datalist id="class-options-list">
                  {classes.map((c) => (
                    <option key={c} value={c} />
                  ))}
                  <option value="שיעור ג, שיעור ד" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">זמן / שעה</label>
                <input type="text" value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value)} placeholder="כל היום, ערב, 20:00..." className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 sm:py-1.5 text-base sm:text-sm text-slate-900 focus:border-blue-600 outline-none" />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-1">
              {TIME_PRESETS.map((p) => (
                <button key={p} type="button" onClick={() => setTimeOfDay(p)} className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 sm:py-0.5 rounded-lg text-xs sm:text-[11px] font-bold border transition-colors cursor-pointer ${timeOfDay === p ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}>
                  {p}
                </button>
              ))}
            </div>
            <div className={`rounded-xl border p-3 transition-colors ${important ? 'bg-amber-50 border-amber-300' : 'bg-slate-50/80 border-slate-200'}`}>
              <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${important ? 'bg-amber-500 text-white shadow-xs' : 'bg-white border border-slate-200 text-slate-500'}`}>
                    <BellRing className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900">סמן כאירוע &quot;חשוב&quot; (התראה אוטומטית)</div>
                    <p className="text-[11px] font-medium text-slate-600 leading-snug mt-0.5">יקפיץ התראה פנימית על המסכים כ־10 דקות לפני תחילת האירוע</p>
                  </div>
                </div>
                <input type="checkbox" checked={important} onChange={(e) => setImportant(e.target.checked)} className="mt-1 h-5 w-5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer shrink-0" />
              </label>
              {estimate?.isEstimated && (
                <p className="text-[11px] font-bold text-amber-900 bg-amber-100/80 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2 leading-snug">
                  לתזמון מדויק של ההתראה מומלץ להזין שעה מדויקת בשדה הזמן (כגון 19:30). כרגע ההתראה מתוזמנת משוער לשעה {estimate.displayTime}.
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 flex-wrap">
              <div className="flex items-center gap-1.5">
                {initialEvent && onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      if (timer.current) {
                        clearTimeout(timer.current);
                        timer.current = null;
                      }
                      deleted.current = true;
                      onDelete(initialEvent.id);
                      onClose();
                    }}
                    className="min-h-[42px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    <span>מחיקה</span>
                  </button>
                )}
                {initialEvent && onDuplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      flush();
                      const b = build();
                      onDuplicate(b ? b.payload : initialEvent);
                      onClose();
                    }}
                    title="צור עותק זהה של האירוע לעריכה מהירה"
                    className="min-h-[42px] sm:min-h-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>שכפל אירוע</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={cancel} className="min-h-[42px] sm:min-h-0 px-4 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">
                  ביטול
                </button>
                <button type="submit" disabled={hidden} className="min-h-[42px] sm:min-h-0 flex items-center gap-1.5 px-5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-extrabold transition-colors shadow-xs cursor-pointer">
                  <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  {title.trim() ? 'שמור וסגור' : 'סגור'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
