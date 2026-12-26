'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LoaderCircle } from 'lucide-react';
import { hebrewDateLabel } from '@/lib/hebrew';
import { dayTitle, shortDate } from '@/lib/share';
import { CATEGORIES, categoryLabel, classList, type ThemeSettings } from '@/lib/theme';
import PhoneSheet from './PhoneSheet';

const FIELD = 'mt-1 block w-full min-w-0 min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold';
const LABEL = 'block text-sm font-bold';
const PRIMARY = 'w-full min-h-12 rounded-xl bg-[#0f3d2e] px-4 text-base font-bold text-white disabled:opacity-60';
const TIMES = ['כל היום', 'בוקר', 'צהרים', 'אחה"צ', 'ערב'];
const EXACT = 'שעה מדויקת';

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  if (!res) return { status: 0, data: { error: 'אין חיבור לאינטרנט. נסו שוב.' } as { error?: string; name?: string | null } };
  return { status: res.status, data: (await res.json().catch(() => ({}))) as { error?: string; name?: string | null } };
}

/** Adding an event from the teachers' page. The first time on each phone it asks for a name and the teachers' password. */
export default function TeacherEventSheet({ date, targetClass, theme, onAdded, onClose }: { date: string; targetClass: string; theme: ThemeSettings; onAdded: (date: string) => void; onClose: () => void }) {
  const [step, setStep] = useState<'loading' | 'signin' | 'form' | 'done'>('loading');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('אירועים');
  const [start, setStart] = useState(date);
  const [end, setEnd] = useState(date);
  const [time, setTime] = useState(TIMES[0]);
  const [clock, setClock] = useState('');
  const classes = Array.from(new Set(['כלל הישיבה', ...classList(theme), 'שיעור א1', 'שיעור א2', targetClass]));
  const [forClass, setForClass] = useState(targetClass);
  const [forEveryone, setForEveryone] = useState(false);

  useEffect(() => {
    let on = true;
    send('/api/teacher', 'GET').then(({ status, data }) => {
      if (!on) return;
      if (status !== 200) setError(data.error || 'משהו השתבש. נסו שוב.');
      if (data.name) setName(data.name);
      setStep(data.name ? 'form' : 'signin');
    });
    return () => {
      on = false;
    };
  }, []);

  const signIn = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError('');
    const { status, data } = await send('/api/teacher', 'POST', { name, password });
    setBusy(false);
    if (status !== 200) return setError(data.error || 'משהו השתבש. נסו שוב.');
    setName(data.name || name);
    setPassword('');
    setStep('form');
  };
  const signOut = async () => {
    await send('/api/teacher', 'DELETE');
    setName('');
    setError('');
    setStep('signin');
  };
  const add = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError('');
    const { status, data } = await send('/api/teacher/events', 'POST', { title, category, startDate: start, endDate: end < start ? start : end, timeOfDay: time === EXACT ? clock : time, targetClass: forClass, forEveryone });
    setBusy(false);
    if (status === 200) {
      setStep('done');
      onAdded(start);
      return;
    }
    setError(data.error || 'האירוע לא נשמר. נסו שוב.');
    if (status === 401) setStep('signin');
  };
  const problem = error && (
    <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-bold text-red-800">
      {error}
    </p>
  );

  return (
    <PhoneSheet title={step === 'signin' ? 'כניסה להוספת אירועים' : step === 'done' ? 'האירוע נוסף ללוח' : 'הוספת אירוע'} onClose={onClose} keepOnOutsideTap>
      {step === 'loading' && <LoaderCircle aria-label="טוען" className="mx-auto my-6 w-7 h-7 animate-spin text-slate-500" />}

      {step === 'signin' && (
        <form onSubmit={signIn} className="space-y-3">
          <p className="text-sm font-semibold text-slate-600">ממלאים פעם אחת בלבד בכל טלפון. השם יופיע ברשימת בעלי הגישה.</p>
          <label className={LABEL}>
            שם מלא
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoComplete="name" className={FIELD} />
          </label>
          <label className={LABEL}>
            סיסמה
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" className={FIELD} />
          </label>
          <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm font-bold">סיסמה ניתן להשיג אצל הרב ליזרוביץ&apos; / זכריה ברגר</p>
          {problem}
          <button type="submit" disabled={busy} className={PRIMARY}>
            {busy ? 'בודק...' : 'כניסה'}
          </button>
        </form>
      )}

      {step === 'form' && (
        <form onSubmit={add} className="space-y-3">
          <p className="flex flex-wrap items-center justify-between gap-x-3 text-sm font-semibold text-slate-600">
            <span className="min-w-0 break-words">מחובר/ת בשם {name}</span>
            <button type="button" onClick={signOut} className="min-h-11 font-bold text-emerald-800 underline">
              החלפת שם
            </button>
          </p>
          <label className={LABEL}>
            שם האירוע
            <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} className={FIELD} />
          </label>
          <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3">
            <label className={`${LABEL} min-w-0`}>
              מתאריך
              <input
                type="date"
                value={start}
                required
                onChange={(e) => {
                  if (end === start || end < e.target.value) setEnd(e.target.value);
                  setStart(e.target.value);
                }}
                className={FIELD}
              />
            </label>
            <label className={`${LABEL} min-w-0`}>
              עד תאריך
              <input type="date" value={end} min={start} required onChange={(e) => setEnd(e.target.value)} className={FIELD} />
            </label>
          </div>
          {start && (
            <p className="text-sm font-semibold text-slate-600">
              {dayTitle(start)}, {hebrewDateLabel(start)}
              {end > start && ` עד ${dayTitle(end)}, ${hebrewDateLabel(end)}`}
            </p>
          )}
          <label className={LABEL}>
            שעה
            <select value={time} onChange={(e) => setTime(e.target.value)} className={FIELD}>
              {[...TIMES, EXACT].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {time === EXACT && (
            <label className={LABEL}>
              באיזו שעה?
              <input type="time" value={clock} onChange={(e) => setClock(e.target.value)} required className={FIELD} />
            </label>
          )}
          <label className={LABEL}>
            עבור
            <select value={forClass} onChange={(e) => setForClass(e.target.value)} className={FIELD}>
              {classes.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            סוג האירוע
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={FIELD}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c, theme)}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className={LABEL}>מי יראה את האירוע?</legend>
            <div className="mt-1 divide-y divide-slate-200 rounded-xl border border-slate-300 bg-white">
              {(
                [
                  [false, 'מורים בלבד', 'יופיע רק בלוח המורים'],
                  [true, 'כולם', 'יופיע גם בלוח התלמידים ובמסך הגדול'],
                ] as const
              ).map(([v, label, note]) => (
                <label key={label} className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2">
                  <input type="radio" name="audience" checked={forEveryone === v} onChange={() => setForEveryone(v)} className="h-5 w-5 shrink-0 accent-[#0f3d2e]" />
                  <span>
                    <span className="block text-base font-bold">{label}</span>
                    <span className="block text-sm font-semibold text-slate-600">{note}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {problem}
          <button type="submit" disabled={busy} className={PRIMARY}>
            {busy ? 'שומר...' : 'הוספת האירוע'}
          </button>
        </form>
      )}

      {step === 'done' && (
        <>
          <p role="status" className="text-base font-semibold break-words">
            {title} · {dayTitle(start)}, {shortDate(start)} · {forEveryone ? 'גלוי לכולם' : 'למורים בלבד'}
          </p>
          <button type="button" onClick={onClose} className={PRIMARY}>
            חזרה ללוח
          </button>
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setForEveryone(false);
              setStep('form');
            }}
            className="w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base font-bold"
          >
            הוספת אירוע נוסף
          </button>
        </>
      )}
    </PhoneSheet>
  );
}
