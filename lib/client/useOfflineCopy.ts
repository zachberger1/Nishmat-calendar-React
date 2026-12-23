'use client';

import { useEffect, useState } from 'react';
import type { CalendarState } from '../types';

const KEY = 'nishmat_phone_copy_v1';
export type PhoneData = Pick<CalendarState, 'events' | 'themeSettings'> & { savedAt: number };

/** Keeps the last loaded events on the phone, and returns them until (or instead of) a live answer. */
export function useOfflineCopy(live: CalendarState | null) {
  const [saved, setSaved] = useState<PhoneData | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (Array.isArray(d?.events) && d.savedAt) setSaved(d);
    } catch {
      /* nothing saved */
    }
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js', { scope: '/phone', updateViaCache: 'none' }).catch(() => {});
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    const copy: PhoneData = { events: live.events, themeSettings: live.themeSettings, savedAt: Date.now() };
    setSaved(copy);
    try {
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch {
      /* private mode or full */
    }
  }, [live]);

  return { data: saved, online };
}
