'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Delete, Eye, EyeOff, Lock, X } from 'lucide-react';

type Status = 'idle' | 'checking' | 'error' | 'success' | 'locked';

export default function PinPad({
  open,
  onClose,
  onLogin,
}: {
  open: boolean;
  onClose: () => void;
  onLogin: (pin: string) => Promise<{ ok: boolean; remaining: number; lockSeconds: number }>;
}) {
  const [digits, setDigits] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [lockUntil, setLockUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [showDigits, setShowDigits] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDigits('');
    setStatus(lockUntil > Date.now() ? 'locked' : 'idle');
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open, lockUntil]);

  useEffect(() => {
    if (lockUntil <= Date.now()) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= lockUntil) {
        setStatus('idle');
        setRemaining(null);
      }
    }, 250);
    return () => clearInterval(t);
  }, [lockUntil]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const locked = lockUntil > now;

  const submit = async (pin: string) => {
    if (locked || status === 'checking') return;
    setStatus('checking');
    const r = await onLogin(pin);
    if (r.ok) {
      setStatus('success');
      setTimeout(() => {
        setDigits('');
        onClose();
      }, 180);
      return;
    }
    setShakeKey((k) => k + 1);
    setDigits('');
    if (r.lockSeconds > 0) {
      setLockUntil(Date.now() + r.lockSeconds * 1000);
      setNow(Date.now());
      setStatus('locked');
    } else {
      setRemaining(r.remaining);
      setStatus('error');
    }
    inputRef.current?.focus();
  };

  const setValue = (v: string) => {
    if (locked) return;
    const clean = v.replace(/\D/g, '').slice(0, 4);
    setDigits(clean);
    if (status === 'error') setStatus('idle');
    if (clean.length === 4) submit(clean);
  };

  const press = (d: string) => setValue(digits + d);
  const back = () => setValue(digits.slice(0, -1));

  const message = locked
    ? `נעילה זמנית · נסו בעוד ${Math.max(1, Math.ceil((lockUntil - now) / 1000))} שניות`
    : status === 'error'
      ? `קוד שגוי (נשארו עוד ${remaining ?? 0} ניסיונות)`
      : status === 'success'
        ? 'הקוד אומת בהצלחה! פותח ניהול...'
        : status === 'checking'
          ? 'בודק...'
          : 'הקש במקלדת או בלוח המקשים למטה';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="כניסה לניהול"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 no-print"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.focus();
        }}
        className="bg-[#FAF8F4] text-[#1C1C1E] rounded-3xl border border-[#D6D0C4] shadow-2xl w-full max-w-sm p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1B365D] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">כניסה לניהול לוח השנה</h2>
              <p className="text-xs text-slate-600 font-medium">הקש קוד מנהל לפתיחת עריכה</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="סגור" className="w-8 h-8 rounded-lg hover:bg-black/5 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={inputRef}
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={digits}
          disabled={locked}
          onChange={(e) => setValue(e.target.value)}
          onPaste={(e) => {
            e.preventDefault();
            setValue(e.clipboardData.getData('text'));
          }}
          className="sr-only"
          aria-label="קוד מנהל"
        />

        <div key={shakeKey} dir="ltr" className={`flex items-center justify-center gap-3 mb-3 ${status === 'error' || status === 'locked' ? 'animate-pin-shake' : ''}`}>
          {[0, 1, 2, 3].map((i) => {
            const filled = i < digits.length;
            const active = i === digits.length && !locked && status !== 'success';
            const cls =
              status === 'success'
                ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                : status === 'error' || locked
                  ? 'bg-red-50 border-red-400'
                  : active
                    ? 'bg-white border-[#1B365D] ring-4 ring-[#1B365D]/15'
                    : filled
                      ? 'bg-white border-[#1B365D]/60'
                      : 'bg-[#F4F1EA]/70 border-[#D6D0C4]';
            return (
              <div key={i} className={`w-13 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-black transition-all ${cls}`}>
                {status === 'success' ? (
                  <Check className="w-5 h-5" />
                ) : filled ? (
                  showDigits ? digits[i] : <span className="w-4 h-4 rounded-full bg-[#1B365D]" />
                ) : null}
              </div>
            );
          })}
        </div>

        <p
          role="status"
          className={`text-center text-xs font-bold min-h-[18px] mb-2 ${status === 'error' || locked ? 'text-red-700' : status === 'success' ? 'text-emerald-700' : 'text-slate-500'}`}
        >
          {message}
        </p>

        <div className="flex justify-center mb-3">
          <button
            type="button"
            onClick={() => setShowDigits((v) => !v)}
            className="text-[11px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
          >
            {showDigits ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showDigits ? 'הסתר ספרות' : 'הצג ספרות'}
          </button>
        </div>

        <div dir="ltr" className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} type="button" disabled={locked} onClick={() => press(d)} className="min-h-[50px] rounded-2xl border border-[#E5E0D8] bg-white font-black text-xl hover:bg-slate-50 active:scale-95 transition disabled:opacity-40 cursor-pointer">
              {d}
            </button>
          ))}
          <button type="button" disabled={locked} onClick={() => setValue('')} className="min-h-[50px] rounded-2xl border border-[#E5E0D8] bg-white font-bold text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
            נקה
          </button>
          <button type="button" disabled={locked} onClick={() => press('0')} className="min-h-[50px] rounded-2xl border border-[#E5E0D8] bg-white font-black text-xl hover:bg-slate-50 active:scale-95 transition disabled:opacity-40 cursor-pointer">
            0
          </button>
          <button type="button" disabled={locked} onClick={back} aria-label="מחק ספרה" className="min-h-[50px] rounded-2xl border border-[#E5E0D8] bg-white flex items-center justify-center hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
            <Delete className="w-5 h-5 text-slate-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
