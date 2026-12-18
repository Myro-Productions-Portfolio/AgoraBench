export interface ApiResult<T> {
  data: T;
  meta?: unknown;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  meta?: unknown;
  error?: string;
}

export type ApiParams = Record<string, string | number | boolean | null | undefined>;

export function buildQuery(params?: ApiParams): string {
  if (!params) return '';
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

async function get<T>(path: string, params?: ApiParams, signal?: AbortSignal): Promise<ApiResult<T>> {
  const res = await fetch(`/api${path}${buildQuery(params)}`, { headers: { Accept: 'application/json' }, signal });
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new Error(`Expected JSON from ${path} (status ${res.status})`);
  const body = (await res.json()) as Envelope<T>;
  if (!res.ok || !body.success) throw new Error(body.error ?? `Request to ${path} failed (${res.status})`);
  return { data: body.data as T, meta: body.meta };
}

export const api = { get };
