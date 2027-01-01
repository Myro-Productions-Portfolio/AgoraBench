// Read-only caching proxy: lets the wireframe pages (served from :4517) read the live public API.
// agorabench.com answers 500 to any request carrying a foreign Origin, so the browser cannot call it directly.
import http from 'node:http';

const PORT = Number(process.env.PORT) || 4519;
const HOST = '127.0.0.1';
const UPSTREAM = 'https://agorabench.com';
const TTL_MS = 60_000;
const TIMEOUT_MS = 10_000;
const MAX_ENTRIES = 500;
const ALLOWED_ORIGINS = new Set([
  'http://127.0.0.1:4517', 'http://localhost:4517',
  'http://127.0.0.1:4518', 'http://localhost:4518',
]);

const cache = new Map();
const inflight = new Map();
const startedAt = Date.now();

function send(res, status, body, extra = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': buf.length, ...extra });
  res.end(buf);
}

function corsHeaders(origin) {
  const h = { vary: 'Origin' };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    h['access-control-allow-origin'] = origin;
    h['access-control-allow-methods'] = 'GET, OPTIONS';
    h['access-control-allow-headers'] = 'content-type';
    h['access-control-expose-headers'] = 'x-proxy-cache, x-proxy-fetched-at';
    h['access-control-max-age'] = '600';
  }
  return h;
}

async function fetchUpstream(key) {
  let up;
  try {
    up = await fetch(UPSTREAM + key, {
      method: 'GET',
      headers: { accept: 'application/json', 'user-agent': 'agorabench-mockup-proxy' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return { error: true, status: timedOut ? 504 : 502, message: timedOut ? `upstream timed out after ${TIMEOUT_MS / 1000}s` : `upstream unreachable: ${err?.cause?.code || err?.message}` };
  }
  const body = Buffer.from(await up.arrayBuffer());
  return { status: up.status, body, fetchedAt: new Date().toISOString(), type: up.headers.get('content-type') || 'application/json' };
}

async function lookup(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return { entry: hit, cached: true };
  if (!inflight.has(key)) {
    inflight.set(key, fetchUpstream(key).then((r) => {
      if (!r.error && r.status < 500) {
        if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
        cache.set(key, { ...r, at: Date.now() });
      }
      return r;
    }).finally(() => inflight.delete(key)));
  }
  const r = await inflight.get(key);
  return r.error ? { error: r } : { entry: r, cached: false };
}

const server = http.createServer(async (req, res) => {
  const cors = corsHeaders(req.headers.origin);
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    if (req.method !== 'GET') return send(res, 405, { success: false, error: 'method not allowed' }, { ...cors, allow: 'GET, OPTIONS' });

    const raw = req.url || '';
    if (raw === '/health') return send(res, 200, { ok: true, upstream: UPSTREAM, cacheEntries: cache.size, uptimeSec: Math.round((Date.now() - startedAt) / 1000) }, cors);
    if (!raw.startsWith('/api/')) return send(res, 404, { success: false, error: 'only /api/* and /health are served' }, cors);

    // Rebuilding the URL against a fixed origin normalises dot segments; the checks keep the target inside /api/.
    const target = new URL(UPSTREAM + raw);
    if (target.origin !== UPSTREAM || !target.pathname.startsWith('/api/')) return send(res, 404, { success: false, error: 'only /api/* is served' }, cors);

    const key = target.pathname + target.search;
    const r = await lookup(key);
    if (r.error) return send(res, r.error.status, { success: false, error: r.error.message }, cors);
    const { entry, cached } = r;
    res.writeHead(entry.status, {
      'content-type': entry.type,
      'content-length': entry.body.length,
      'x-proxy-cache': cached ? 'HIT' : 'MISS',
      'x-proxy-fetched-at': entry.fetchedAt,
      ...cors,
    });
    res.end(entry.body);
  } catch (err) {
    console.error('[live-server]', err);
    if (!res.headersSent) send(res, 500, { success: false, error: 'proxy error' }, cors);
    else res.end();
  }
});

server.listen(PORT, HOST, () => console.log(`live-server on http://${HOST}:${PORT} -> ${UPSTREAM}`));
