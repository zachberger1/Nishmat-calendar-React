'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { CalendarEvent, CalendarState, SettingKey, Slide } from '../types';

export type SaveState = 'idle' | 'saving' | 'error';

export interface SettingPatch {
  key: SettingKey;
  value: unknown;
  replace?: boolean;
}

const POLL_MS = 15_000; // while the live connection is down
const LIVE_POLL_MS = 300_000; // safety net while live

async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `HTTP ${res.status}`) as Error & { status?: number; data?: unknown };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

/**
 * Board state with optimistic, granular writes.
 * Every change is sent as its own small request (one event, one slide, one setting key),
 * so two admins editing different things never overwrite each other.
 * Other screens pick changes up through Supabase Realtime (with polling as a fallback).
 */
export function useCalendar(forTeachers = false) {
  const [state, setState] = useState<CalendarState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const stateRef = useRef<CalendarState | null>(null);
  stateRef.current = state;
  const pending = useRef(0);
  const refetchQueued = useRef(false);
  const lastRevision = useRef(-1);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((text: string, kind: 'ok' | 'error' = 'ok') => {
    setToast({ text, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), kind === 'error' ? 6000 : 3000);
  }, []);

  const refresh = useCallback(async () => {
    if (pending.current > 0) {
      // Don't overwrite optimistic changes with older server data; reload once writes finish.
      refetchQueued.current = true;
      return;
    }
    try {
      const s = await api<CalendarState>(forTeachers ? '/api/state?for=teachers' : '/api/state');
      if (pending.current > 0) {
        refetchQueued.current = true;
        return;
      }
      lastRevision.current = s.revision;
      setState(s);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [forTeachers]);

  const checkRevision = useCallback(async () => {
    try {
      const { revision } = await api<{ revision: number }>('/api/state?only=rev');
      if (revision !== lastRevision.current) await refresh();
    } catch {
      /* offline - try again next tick */
    }
  }, [refresh]);

  // Initial load + admin status.
  useEffect(() => {
    refresh();
    api<{ admin: boolean }>('/api/auth').then((r) => setIsAdmin(!!r.admin)).catch(() => {});
  }, [refresh]);

  // Live updates: Supabase Realtime on the revision row, plus a slow poll as a safety net.
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    let cleanup = () => {};
    let live = false;
    let lastCheck = Date.now();
    if (url && key) {
      const sb = createClient(url, key, { auth: { persistSession: false } });
      const ch = sb
        .channel('calendar-revision')
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'calendar_revision' }, (payload) => {
          const rev = Number((payload.new as { revision?: number })?.revision);
          if (rev !== lastRevision.current) refresh();
        })
        .subscribe((status) => {
          const wasLive = live;
          live = status === 'SUBSCRIBED';
          if (live && !wasLive) checkRevision(); // catch anything missed while offline
        });
      cleanup = () => {
        sb.removeChannel(ch);
      };
    }
    const t = setInterval(() => {
      if (live && Date.now() - lastCheck < LIVE_POLL_MS) return;
      lastCheck = Date.now();
      checkRevision();
    }, POLL_MS);
    const onVis = () => document.visibilityState === 'visible' && checkRevision();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('online', onVis);
    return () => {
      cleanup();
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('online', onVis);
    };
  }, [refresh, checkRevision]);

  /** Run a write: apply locally first, send, then re-sync. */
  const write = useCallback(
    async (apply: (s: CalendarState) => CalendarState, url: string, body: unknown) => {
      if (stateRef.current) {
        const next = apply(stateRef.current);
        stateRef.current = next;
        setState(next);
      }
      pending.current += 1;
      setSaveState('saving');
      try {
        const r = await api<{ revision?: number }>(url, { method: 'POST', body: JSON.stringify(body) });
        if (typeof r.revision === 'number') lastRevision.current = Math.max(lastRevision.current, r.revision);
        pending.current -= 1;
        if (pending.current === 0) setSaveState('idle');
        return true;
      } catch (e) {
        pending.current -= 1;
        setSaveState(pending.current === 0 ? 'error' : 'saving');
        const status = (e as { status?: number }).status;
        if (status === 401) {
          setIsAdmin(false);
          showToast('פג תוקף כניסת המנהל – יש להיכנס שוב עם הקוד', 'error');
        } else {
          showToast(`השמירה נכשלה: ${e instanceof Error ? e.message : ''}`, 'error');
        }
        refetchQueued.current = true;
        return false;
      } finally {
        if (pending.current === 0 && refetchQueued.current) {
          refetchQueued.current = false;
          refresh();
        }
      }
    },
    [refresh, showToast],
  );

  const saveEvents = useCallback(
    (events: CalendarEvent[]) =>
      write(
        (s) => {
          const map = new Map(s.events.map((e) => [e.id, e]));
          for (const e of events) map.set(e.id, e);
          return { ...s, events: Array.from(map.values()) };
        },
        '/api/events',
        { upsert: events },
      ),
    [write],
  );

  const deleteEvents = useCallback(
    (ids: string[]) =>
      write((s) => ({ ...s, events: s.events.filter((e) => !ids.includes(e.id)) }), '/api/events', { delete: ids }),
    [write],
  );

  /** Save and delete events in one request (used by AI changes and undo). */
  const applyEventChanges = useCallback(
    (upsert: CalendarEvent[], del: string[]) =>
      write(
        (s) => {
          const map = new Map(s.events.filter((e) => !del.includes(e.id)).map((e) => [e.id, e]));
          for (const e of upsert) map.set(e.id, e);
          return { ...s, events: Array.from(map.values()) };
        },
        '/api/events',
        { upsert, delete: del },
      ),
    [write],
  );

  const saveSlides = useCallback(
    (slides: Slide[]) =>
      write(
        (s) => {
          const map = new Map(s.slides.map((x) => [x.id, x]));
          for (const x of slides) map.set(x.id, x);
          return { ...s, slides: Array.from(map.values()).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)) };
        },
        '/api/slides',
        { upsert: slides },
      ),
    [write],
  );

  const deleteSlides = useCallback(
    (ids: string[]) =>
      write((s) => ({ ...s, slides: s.slides.filter((x) => !ids.includes(x.id)) }), '/api/slides', { delete: ids }),
    [write],
  );

  const patchSettings = useCallback(
    (patches: SettingPatch[]) =>
      write(
        (s) => {
          const next = { ...s } as Record<string, unknown>;
          for (const p of patches) {
            const cur = next[p.key];
            next[p.key] =
              !p.replace && cur && typeof cur === 'object' && p.value && typeof p.value === 'object'
                ? { ...(cur as object), ...(p.value as object) }
                : p.value;
          }
          return next as unknown as CalendarState;
        },
        '/api/settings',
        { patches },
      ),
    [write],
  );

  const login = useCallback(async (pin: string) => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; remaining?: number; lockSeconds?: number };
    if (res.ok && data.ok) setIsAdmin(true);
    return { ok: !!data.ok, remaining: data.remaining ?? 0, lockSeconds: data.lockSeconds ?? 0 };
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
    setIsAdmin(false);
  }, []);

  return {
    state,
    error,
    isAdmin,
    saveState,
    toast,
    showToast,
    refresh,
    saveEvents,
    deleteEvents,
    applyEventChanges,
    saveSlides,
    deleteSlides,
    patchSettings,
    login,
    logout,
  };
}

export type CalendarStore = ReturnType<typeof useCalendar>;

export function newId(prefix = 'ev'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Upload a file to Supabase Storage through the server. */
export async function uploadMedia(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch('/api/media', { method: 'POST', body: fd });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || 'ההעלאה נכשלה');
  return data.url;
}
