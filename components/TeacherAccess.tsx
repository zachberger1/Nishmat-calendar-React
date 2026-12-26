'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LockKeyhole, RefreshCw, Trash2, Users } from 'lucide-react';
import { hebrewDateLabel } from '@/lib/hebrew';
import type { TeacherInfo } from '@/lib/types';

interface Overview {
  teachers: TeacherInfo[];
  hasPassword: boolean;
  events: { id: string; title: string; startDate: string; targetClass: string }[];
}

const day = (iso: string) => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
const BTN = 'h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50';

/** Admin: the teachers' password, and who used it to get access. */
export default function TeacherAccess({ onToast, onError }: { onToast: (m: string) => void; onError: (m: string) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (body?: unknown): Promise<string | null> => {
    setBusy(true);
    try {
      const res = await fetch('/api/teachers', { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return d.setup ? 'כדי להפעיל, מריצים פעם אחת את הקבצים add-teachers.sql ו-add-owner.sql מתיקיית supabase ב-SQL Editor של Supabase.' : d.error || 'שגיאת שרת';
      setData(d);
      setProblem(null);
      return null;
    } catch {
      return 'אין חיבור לשרת';
    } finally {
      setBusy(false);
    }
  }, []);
  const load = useCallback(() => call().then(setProblem), [call]);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    const err = await call({ password });
    if (err) return onError(err);
    setPassword('');
    onToast('סיסמת המורים נשמרה');
  };
  const setRevoked = async (t: TeacherInfo) => {
    const err = await call({ id: t.id, revoked: !t.revoked });
    if (err) onError(err);
    else onToast(t.revoked ? `הגישה של ${t.name} הוחזרה` : `הגישה של ${t.name} הוסרה`);
  };
  const remove = async (id: string) => {
    setConfirming(null);
    const err = await call({ deleteEvent: id });
    if (err) onError(err);
    else onToast('האירוע נמחק');
  };
  const active = data?.teachers.filter((t) => !t.revoked).length ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold flex items-center gap-1.5">
          <Users className="w-4 h-4 text-blue-600" />
          מורים שיכולים להוסיף אירועים{data ? ` (${active})` : ''}
        </h3>
        <button type="button" onClick={load} disabled={busy} className={BTN}>
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          רענון
        </button>
      </div>
      {problem && <p role="alert" className="rounded-xl bg-amber-100 px-3 py-2 font-bold">{problem}</p>}
      {data && (
        <>
          <form onSubmit={save} className="flex flex-wrap items-end gap-2">
            <label className="flex-1 min-w-[180px] font-bold">
              {data.hasPassword ? 'החלפת סיסמת המורים' : 'קביעת סיסמה למורים (עדיין לא נקבעה)'}
              <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} maxLength={100} autoComplete="off" placeholder="לפחות 6 תווים" className="mt-1 block w-full h-9 rounded-lg border border-slate-300 px-2.5 text-sm" />
            </label>
            <button type="submit" disabled={busy} className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-50">
              שמירה
            </button>
          </form>
          {data.teachers.length ? (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
              {data.teachers.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold break-words">
                      {t.name}
                      {t.revoked && <span className="ms-2 rounded-md bg-red-100 px-1.5 py-0.5 text-xs text-red-800">הגישה הוסרה</span>}
                    </div>
                    <div className="mt-0.5 text-slate-600 font-medium">
                      מ-{day(t.createdAt)} · {t.eventsAdded === 1 ? 'הוסיף אירוע אחד' : `הוסיף ${t.eventsAdded} אירועים`}
                      {t.lastEventAt && ` · לאחרונה ${day(t.lastEventAt)}`}
                      {t.signIns > 1 && ` · נכנס ${t.signIns} פעמים`}
                    </div>
                  </div>
                  <button type="button" disabled={busy} onClick={() => setRevoked(t)} className={`${BTN} shrink-0 ${t.revoked ? '' : 'text-red-700'}`}>
                    {t.revoked ? 'החזרת גישה' : 'הסרת גישה'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-3 text-center font-semibold text-slate-600">עדיין אף מורה לא נכנס</p>
          )}
          <p className="text-slate-600 font-medium leading-relaxed">מי שהגישה שלו הוסרה ויודע את הסיסמה יכול להירשם בשם אחר, לכן כדאי גם להחליף סיסמה. החלפת סיסמה לא מנתקת מורים שכבר ברשימה.</p>
          <h3 className="pt-2 text-sm font-extrabold flex items-center gap-1.5">
            <LockKeyhole className="w-4 h-4 text-blue-600" />
            אירועים למורים בלבד ({data.events.length})
          </h3>
          {data.events.length ? (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 max-h-80 overflow-y-auto">
              {data.events.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold break-words">{e.title}</div>
                    <div className="mt-0.5 text-slate-600 font-medium">
                      {hebrewDateLabel(e.startDate)} · {day(`${e.startDate}T12:00:00`)} · {e.targetClass}
                    </div>
                  </div>
                  <button type="button" disabled={busy} onClick={() => (confirming === e.id ? remove(e.id) : setConfirming(e.id))} className={`${BTN} shrink-0 text-red-700`}>
                    <Trash2 className="w-3.5 h-3.5" />
                    {confirming === e.id ? 'למחוק לצמיתות?' : 'מחיקה'}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-3 text-center font-semibold text-slate-600">אין כרגע אירועים למורים בלבד</p>
          )}
        </>
      )}
    </section>
  );
}
