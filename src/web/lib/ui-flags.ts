import { useSyncExternalStore } from 'react';
import { normalizeUiFlags, type UiFlags, type UiMode } from '@shared/uiFlags';
import type { FlaggableRouteId } from '@shared/routes';

export const UI_FLAGS_TIMEOUT_MS = 1500;
const PREVIEW_KEY = 'agora.ui';

type Status = { state: 'pending' } | { state: 'ready'; flags: UiFlags } | { state: 'failed' };

const PENDING: Status = { state: 'pending' };
const FAILED: Status = { state: 'failed' };

let status: Status = PENDING;
let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function settle(next: Status): void {
  if (status !== PENDING) return;
  status = next;
  if (timer) clearTimeout(timer);
  timer = null;
  listeners.forEach((fn) => fn());
}

function applyUrlOverride(): void {
  const url = new URL(window.location.href);
  const ui = url.searchParams.get('ui');
  if (ui !== 'new' && ui !== 'old') return;
  try {
    if (ui === 'new') localStorage.setItem(PREVIEW_KEY, 'preview');
    else localStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* storage blocked: preview unavailable, flags still apply */
  }
  url.searchParams.delete('ui');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

function startFetch(): void {
  if (started) return;
  started = true;
  timer = setTimeout(() => settle(FAILED), UI_FLAGS_TIMEOUT_MS);
  fetch('/api/ui-flags', { headers: { Accept: 'application/json' } })
    .then(async (res) => {
      const body = (await res.json()) as { success?: boolean; data?: unknown };
      if (!res.ok || !body.success) throw new Error('ui-flags unavailable');
      settle({ state: 'ready', flags: normalizeUiFlags(body.data) });
    })
    .catch(() => settle(FAILED));
}

export function bootUiFlags(): void {
  applyUrlOverride();
  startFetch();
}

export function resetUiFlagsForTests(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  status = PENDING;
  started = false;
}

function isPreview(): boolean {
  try {
    return localStorage.getItem(PREVIEW_KEY) === 'preview';
  } catch {
    return false;
  }
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function getStatus(): Status {
  return status;
}

export function useUiMode(id: FlaggableRouteId | null): UiMode | 'pending' {
  startFetch();
  const s = useSyncExternalStore(subscribe, getStatus, getStatus);
  if (id === null) return 'old';
  if (isPreview()) return 'new';
  if (s.state === 'pending') return 'pending';
  if (s.state === 'failed') return 'old';
  return s.flags.pages[id] ?? 'old';
}
