import type { FlaggableRouteId } from './routes';

export type UiMode = 'old' | 'new';

export interface UiFlags {
  pages: Partial<Record<FlaggableRouteId, UiMode>>;
}

const FLAGGABLE_IDS: readonly FlaggableRouteId[] = ['laws', 'not-found'];
const MODES: readonly UiMode[] = ['old', 'new'];

export const DEFAULT_UI_FLAGS: UiFlags = { pages: {} };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFlaggableId(id: string): id is FlaggableRouteId {
  return (FLAGGABLE_IDS as readonly string[]).includes(id);
}

function isMode(v: unknown): v is UiMode {
  return (MODES as readonly unknown[]).includes(v);
}

export function normalizeUiFlags(stored: unknown): UiFlags {
  if (!isRecord(stored) || !isRecord(stored.pages)) return { pages: {} };
  const pages: UiFlags['pages'] = {};
  for (const [id, mode] of Object.entries(stored.pages)) {
    if (isFlaggableId(id) && isMode(mode)) pages[id] = mode;
  }
  return { pages };
}

export function parseUiFlagsPatch(
  input: unknown,
): { ok: true; patch: UiFlags } | { ok: false; error: string } {
  if (!isRecord(input) || !isRecord(input.pages)) {
    return { ok: false, error: 'uiFlags must be an object with a pages object' };
  }
  const pages: UiFlags['pages'] = {};
  for (const [id, mode] of Object.entries(input.pages)) {
    if (!isFlaggableId(id)) return { ok: false, error: `unknown page id: ${id}` };
    if (!isMode(mode)) return { ok: false, error: `invalid mode for ${id}` };
    pages[id] = mode;
  }
  return { ok: true, patch: { pages } };
}

export function mergeUiFlags(current: UiFlags, patch: UiFlags): UiFlags {
  return { pages: { ...current.pages, ...patch.pages } };
}
