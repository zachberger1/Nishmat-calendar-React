'use client';

import { useState, type FormEvent } from 'react';
import { KeyRound, LockKeyhole } from 'lucide-react';

const INPUT = 'mt-1 block w-full h-10 rounded-lg border border-slate-300 px-2.5 text-sm';
const PRIMARY = 'h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-50';

async function send(method: string, body?: unknown): Promise<{ ok: boolean; error: string }> {
  try {
    const res = await fetch('/api/owner', { method, cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const d = await res.json().catch(() => ({}));
    return { ok: res.ok, error: d.setup ? 'כדי להפעיל, מריצים פעם אחת את הקובץ supabase/add-owner.sql ב-Supabase.' : d.error || 'שגיאת שרת' };
  } catch {
    return { ok: false, error: 'אין חיבור לשרת' };
  }
}

/** Shown instead of the permissions tab until the private code is entered (once per device). */
export function OwnerGate({ onUnlock }: { onUnlock: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    const r = await send('POST', { code });
    setBusy(false);
    if (r.ok) onUnlock();
    else setError(r.error);
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-6 max-w-sm rounded-2xl border border-slate-200 bg-white p-4 space-y-3 text-sm">
      <h3 className="font-extrabold flex items-center gap-1.5">
        <LockKeyhole className="w-4 h-4 text-blue-600" aria-hidden="true" />
        נדרש קוד פרטי
      </h3>
      <p className="font-medium text-slate-600">האזור הזה פתוח למנהל הראשי בלבד. מזינים את הקוד פעם אחת בכל מכשיר.</p>
      <label className="block font-bold">
        קוד פרטי
        <input type="password" value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" autoCapitalize="none" className={INPUT} />
      </label>
      {error && (
        <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 font-bold text-red-800">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${PRIMARY} w-full`}>
        {busy ? 'בודק...' : 'כניסה'}
      </button>
    </form>
  );
}

/** Change the private code, or lock this device again. */
export function OwnerSettings({ onLocked, onToast, onError }: { onLocked: () => void; onToast: (m: string) => void; onError: (m: string) => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const change = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    const r = await send('POST', { newCode: code });
    setBusy(false);
    if (!r.ok) return onError(r.error);
    setCode('');
    onToast('הקוד הפרטי הוחלף');
  };
  const lock = async () => {
    const r = await send('DELETE');
    if (r.ok) onLocked();
    else onError(r.error);
  };
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5">
      <h3 className="text-sm font-extrabold flex items-center gap-1.5">
        <KeyRound className="w-4 h-4 text-blue-600" aria-hidden="true" />
        הקוד הפרטי
      </h3>
      <form onSubmit={change} className="flex flex-wrap items-end gap-2">
        <label className="flex-1 min-w-[180px] font-bold">
          החלפת הקוד הפרטי
          <input type="text" value={code} onChange={(e) => setCode(e.target.value)} required minLength={6} maxLength={100} autoComplete="off" autoCapitalize="none" placeholder="לפחות 6 תווים" className={INPUT} />
        </label>
        <button type="submit" disabled={busy} className={PRIMARY}>
          שמירה
        </button>
        <button type="button" onClick={lock} className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold cursor-pointer">
          נעילת האזור במכשיר זה
        </button>
      </form>
      <p className="text-slate-600 font-medium">החלפת הקוד נועלת את האזור בכל שאר המכשירים.</p>
    </section>
  );
}

/** Change the general 4-digit admin code that everyone shares. */
export function AdminCodeForm({ onToast, onError }: { onToast: (m: string) => void; onError: (m: string) => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const change = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    const r = await send('POST', { adminCode: code });
    setBusy(false);
    if (!r.ok) return onError(r.error);
    setCode('');
    onToast('קוד הניהול הכללי הוחלף');
  };
  return (
    <form onSubmit={change} className="flex flex-wrap items-end gap-2">
      <label className="flex-1 min-w-[180px] font-bold">
        החלפת קוד הניהול הכללי
        <input type="text" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} required pattern="[0-9]{4}" title="4 ספרות" autoComplete="off" placeholder="4 ספרות" className={INPUT} />
      </label>
      <button type="submit" disabled={busy} className={PRIMARY}>
        שמירה
      </button>
    </form>
  );
}
