'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Window on the teachers' page: slides up from the bottom on phones, centred on larger screens. */
export default function PhoneSheet({ title, onClose, keepOnOutsideTap = false, children }: { title: string; onClose: () => void; keepOnOutsideTap?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(ev) => !keepOnOutsideTap && ev.target === ev.currentTarget && onClose()}
      aria-labelledby="phone-sheet-title"
      className="fixed m-0 mx-auto mt-auto sm:my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-slate-50 p-0 text-slate-900 backdrop:bg-black/50"
    >
      <div className="p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <h2 id="phone-sheet-title" className="min-w-0 pt-2 text-lg font-extrabold leading-snug break-words">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="סגירה" className="w-11 h-11 shrink-0 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
