/* MallBG: National Mall top-down background with 44 agent dots walking real footways.
   Needs mall-data.js loaded first (window.MALL_DATA, OpenStreetMap data, ODbL).
   MallBG.mount(el, {dim, paused, view, agents, quiet, labels, tooltip, credit, speed, seed})
     -> {pause, play, setActivity, ...}
   Honours prefers-reduced-motion (static, dots settle where the activity puts them),
   pauses when the tab is hidden or the element is off screen, one canvas, requestAnimationFrame. */
(function (root) {
  'use strict';
  var D = root.MALL_DATA;
  var PARTY = { progressive: '#338CED', libertarian: '#E76624', technocrat: '#00A888', moderate: '#9887EF', conservative: '#E24D8B' };
  var BGC = '16,17,20';
  var COL = { park: '#1C241E', water: '#1E3046', r1: '#6E727A', r2: '#50545C', r3: '#8A7F66', bld: '#3A3E48', key: '#505665' };
  var COST = { 1: 2.2, 2: 1.5, 3: 1 };
  var DOT_ALPHA = 0.9, QUIET_ALPHA = 0.30, QUIET_STEPS = [20, 16, 12, 8, 4, 0];
  var STATS = null;

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------- decode the data (once) ---------- */
  var W_ = null;
  function world() {
    if (W_) return W_;
    var d = D, i, x, y;
    function ring(a) { var o = [], px = a[0], py = a[1]; o.push(px, py); for (var k = 2; k < a.length; k += 2) { px += a[k]; py += a[k + 1]; o.push(px, py); } return o; }
    var NX = [], NY = [];
    x = 0; y = 0;
    for (i = 0; i < d.n.length; i += 2) { x += d.n[i]; y += d.n[i + 1]; NX.push(x); NY.push(y); }
    var edges = [], adj = NX.map(function () { return []; });
    d.e.forEach(function (e, ei) {
      var a = e[1], b = e[2], pts = [NX[a], NY[a]], px = 0, py = 0;
      for (var k = 3; k < e.length; k += 2) { px += e[k]; py += e[k + 1]; pts.push(px, py); }
      pts.push(NX[b], NY[b]);
      var len = 0; for (k = 2; k < pts.length; k += 2) len += Math.hypot(pts[k] - pts[k - 2], pts[k + 1] - pts[k - 1]);
      edges.push({ c: e[0], a: a, b: b, pts: pts, len: len });
      adj[a].push([ei, b]); adj[b].push([ei, a]);
    });
    var places = d.places.map(function (p) { return { id: p[0], label: p[1], kind: p[2], x: p[3], y: p[4], node: p[5], size: p[6] }; });
    var byId = {}; places.forEach(function (p) { byId[p.id] = p; });
    var bl = d.b.map(ring), pk = d.p.map(ring), wt = d.w.map(ring);
    function inPoly(r, px, py) { var c = false; for (var a = 0, b = r.length - 2; a < r.length; b = a, a += 2) { if ((r[a + 1] > py) !== (r[b + 1] > py) && px < (r[b] - r[a]) * (py - r[a + 1]) / (r[b + 1] - r[a + 1]) + r[a]) c = !c; } return c; }
    var keyIdx = {};
    places.forEach(function (p) { for (var k = 0; k < bl.length; k++) if (inPoly(bl[k], p.x, p.y)) { keyIdx[k] = 1; } });
    function mk(list, only) { var P = new Path2D(); list.forEach(function (r, k) { if (only && (keyIdx[k] ? 1 : 0) !== only.v) return; P.moveTo(r[0], r[1]); for (var j = 2; j < r.length; j += 2) P.lineTo(r[j], r[j + 1]); P.closePath(); }); return P; }
    W_ = {
      NX: NX, NY: NY, edges: edges, adj: adj, places: places, byId: byId, ext: d.ext,
      rings: { bld: bl, park: pk, water: wt, keyIdx: keyIdx },
      paths: function () {
        if (this._p) return this._p;
        var rp = { 1: new Path2D(), 2: new Path2D(), 3: new Path2D() };
        edges.forEach(function (e) { var P = rp[e.c]; P.moveTo(e.pts[0], e.pts[1]); for (var k = 2; k < e.pts.length; k += 2) P.lineTo(e.pts[k], e.pts[k + 1]); });
        return (this._p = { bld: mk(bl, { v: 0 }), key: mk(bl, { v: 1 }), park: mk(pk), water: mk(wt), road: rp });
      }
    };
    return W_;
  }

  /* ---------- routing over footways and roads ---------- */
  var routeCache = {};
  function nearestNode(w, x, y) { var best = 0, bd = 1e18; for (var i = 0; i < w.NX.length; i++) { var dd = (w.NX[i] - x) * (w.NX[i] - x) + (w.NY[i] - y) * (w.NY[i] - y); if (dd < bd) { bd = dd; best = i; } } return best; }
  function route(w, from, to) {
    var key = from + '>' + to; if (routeCache[key]) return routeCache[key];
    var n = w.NX.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), pe = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    var heap = [[0, from]]; dist[from] = 0;
    function push(it) { heap.push(it); var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; var t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } }
    function pop() { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; var t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m; } } return top; }
    while (heap.length) {
      var it = pop(), u = it[1]; if (done[u]) continue; done[u] = 1; if (u === to) break;
      w.adj[u].forEach(function (ed) { var e = w.edges[ed[0]], v = ed[1], nd = dist[u] + e.len * COST[e.c]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; pe[v] = ed[0]; push([nd, v]); } });
    }
    var pts = null;
    if (from === to) pts = [w.NX[from], w.NY[from]];
    else if (prev[to] >= 0) {
      var chain = [], c = to; while (c !== from) { chain.push([pe[c], c]); c = prev[c]; } chain.reverse();
      pts = [w.NX[from], w.NY[from]]; var cur = from;
      chain.forEach(function (st) { var e = w.edges[st[0]], seg = e.pts; if (e.a === cur) { for (var k = 2; k < seg.length; k += 2) pts.push(seg[k], seg[k + 1]); } else { for (var k2 = seg.length - 4; k2 >= 0; k2 -= 2) pts.push(seg[k2], seg[k2 + 1]); } cur = st[1]; });
    }
    return (routeCache[key] = pts);
  }
  function mkRoute(pts) { var cum = [0]; for (var i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1])); return { pts: pts, cum: cum, len: cum[cum.length - 1] }; }
  function pointAt(r, s) {
    if (s >= r.len) return [r.pts[r.pts.length - 2], r.pts[r.pts.length - 1]];
    var lo = 0, hi = r.cum.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; }
    var seg = r.cum[hi] - r.cum[lo] || 1, f = (s - r.cum[lo]) / seg;
    return [r.pts[lo * 2] + (r.pts[hi * 2] - r.pts[lo * 2]) * f, r.pts[lo * 2 + 1] + (r.pts[hi * 2 + 1] - r.pts[lo * 2 + 1]) * f];
  }

  /* ---------- the agent simulation (no DOM) ---------- */
  var ACTIVITIES = {
    idle: { label: 'Idle', note: 'Agents drift between buildings, long pauses' },
    vote: { label: 'Vote', note: 'About 70% gather at the Capitol', hub: 'capitol', share: 0.7 },
    court: { label: 'Court case', note: '14 agents gather at the Supreme Court', hub: 'court', share: 0.32 },
    campaign: { label: 'Campaigning', note: 'Everyone spreads out, short stops at many places', spread: true },
    crowd: { label: 'Crowd (stress test)', note: 'All 44 stacked across the strip, only to measure contrast', crowd: true }
  };
  function createSim(opts) {
    var w = world(), R = rng(opts.seed == null ? 7 : opts.seed), N = opts.agents.length;
    var order = opts.agents.map(function (_, i) { return i; });
    for (var i = N - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
    var rank = []; order.forEach(function (ai, r) { rank[ai] = r; });
    var view = null, act = 'idle', speed = opts.speed || 1;
    var agents = opts.agents.map(function (a, i) {
      return { i: i, name: a.name, party: a.party, color: PARTY[a.party] || '#CDD0D6', rank: rank[i], x: 0, y: 0, mode: 'dwell', t: 0, route: null, s: 0, spd: 30 + R() * 14, at: null, delay: 0, off: [0, 0], place: null, pinned: false };
    });
    function visible(p) { if (!view) return true; return Math.abs(p.x - view.cx) < view.w / 2 + 60 && Math.abs(p.y - view.cy) < view.h / 2 + 90; }
    function offsetFor(p, k, n) { var ang = k * 2.39996, r = Math.min(p.size * 0.55, 10 + 11 * Math.sqrt(k)); return [Math.cos(ang) * r, Math.sin(ang) * r]; }
    function pickPlace(a, exclude) {
      var list = w.places.filter(function (p) { return p.id !== exclude && p.id !== 'pool'; }), tot = 0, ws = list.map(function (p) { var v = visible(p) ? 1 : 0.1; tot += v; return v; });
      var r = R() * tot; for (var i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; } return list[0];
    }
    var counters = {};
    function targetFor(a) {
      var A = ACTIVITIES[act];
      if (A.hub && a.rank < Math.round(A.share * N)) return w.byId[A.hub];
      return pickPlace(a, a.at);
    }
    function dwellFor(a) {
      var A = ACTIVITIES[act];
      if (A.hub && a.rank < Math.round(A.share * N)) return Infinity;
      if (A.spread) return 3 + R() * 6;
      return 12 + R() * 22;
    }
    function send(a, p) {
      var k = counters[p.id] = (counters[p.id] || 0) + 1;
      a.place = p; a.off = offsetFor(p, k, N);
      var from = a.at && w.byId[a.at] ? w.byId[a.at].node : nearestNode(w, a.x, a.y);
      var pts = route(w, from, p.node);
      if (!pts) pts = [p.x, p.y];
      var all = [a.x, a.y].concat(pts, [p.x + a.off[0], p.y + a.off[1]]);
      a.route = mkRoute(all); a.s = 0; a.mode = 'walk'; a.at = null;
    }
    function arrive(a) { var p = a.place; a.x = p.x + a.off[0]; a.y = p.y + a.off[1]; a.mode = 'dwell'; a.at = p.id; a.t = dwellFor(a); a.route = null; }
    function place0() {
      counters = {};
      agents.forEach(function (a, i) { var p = w.places[(i * 7 + 3) % w.places.length]; if (p.id === 'pool') p = w.byId.monument; a.place = p; a.off = offsetFor(p, ++counters[p.id] || (counters[p.id] = 1), N); a.x = p.x + a.off[0]; a.y = p.y + a.off[1]; a.at = p.id; a.mode = 'dwell'; a.t = R() * 15; });
    }
    function crowdLayout() {
      if (!view) return;
      agents.forEach(function (a, i) { a.x = view.cx + (R() - 0.5) * view.w * 0.98; a.y = view.cy + (R() - 0.5) * view.h * 0.9; a.mode = 'dwell'; a.t = Infinity; a.at = null; a.route = null; });
    }
    function settle() {
      var A = ACTIVITIES[act]; counters = {};
      if (A.crowd) { crowdLayout(); return; }
      agents.forEach(function (a) { var p = targetFor(a); var k = counters[p.id] = (counters[p.id] || 0) + 1; a.place = p; a.off = offsetFor(p, k, N); arrive(a); a.t = A.hub ? Infinity : R() * 10; });
    }
    function setActivity(name) {
      if (!ACTIVITIES[name]) return; act = name; var A = ACTIVITIES[name]; counters = {};
      if (A.crowd) { crowdLayout(); return; }
      agents.forEach(function (a) { a.delay = R() * 2.2; a.pending = true; });
    }
    function step(dt) {
      dt *= speed;
      agents.forEach(function (a) {
        if (a.pending) { a.delay -= dt; if (a.delay > 0) return; a.pending = false; send(a, targetFor(a)); return; }
        if (a.mode === 'walk') { a.s += a.spd * dt; var p = pointAt(a.route, a.s); a.x = p[0]; a.y = p[1]; if (a.s >= a.route.len) arrive(a); }
        else if (ACTIVITIES[act].crowd) { }
        else { a.t -= dt; if (a.t <= 0) send(a, targetFor(a)); }
      });
    }
    function stats() { var at = {}, walking = 0; agents.forEach(function (a) { if (a.mode === 'walk' || a.pending) walking++; else if (a.at) at[a.at] = (at[a.at] || 0) + 1; }); return { activity: act, at: at, walking: walking, total: N }; }
    place0();
    return { agents: agents, step: step, setActivity: setActivity, settle: settle, stats: stats, setView: function (v) { view = v; }, get activity() { return act; }, setSpeed: function (s) { speed = s; } };
  }

  /* ---------- default 44 anonymous agents (real names are passed in by the page) ---------- */
  function defaultAgents() {
    var mix = [['progressive', 12], ['moderate', 8], ['technocrat', 8], ['conservative', 8], ['libertarian', 8]], out = [];
    mix.forEach(function (m) { for (var i = 0; i < m[1]; i++) out.push({ name: 'Agent ' + (out.length + 1), party: m[0] }); });
    return out;
  }

  /* ---------- mount ---------- */
  function mount(el, o) {
    o = o || {};
    var w = world();
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true'); cv.setAttribute('role', 'presentation');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;' + (o.tooltip ? '' : 'pointer-events:none;');
    el.insertBefore(cv, el.firstChild);
    var ctx = cv.getContext('2d');
    var st = document.createElement('canvas'), qc = document.createElement('canvas');
    var sctx = st.getContext('2d'), qctx = qc.getContext('2d');
    var sim = createSim({ agents: o.agents || defaultAgents(), seed: o.seed, speed: o.speed });
    var S = { dim: o.dim == null ? 0.25 : o.dim, userPaused: !!o.paused, hidden: document.hidden, offscreen: false, forcedRM: o.reduced == null ? null : !!o.reduced, labels: !!o.labels, W: 0, H: 0, dpr: 1, raf: 0, last: 0, quiet: o.quiet || [], viewSpec: o.view || 'strip', view: null, dot: o.dot || 3.5 };
    var mql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    function rm() { return S.forcedRM == null ? !!mql.matches : S.forcedRM; }
    function running() { return !S.userPaused && !S.hidden && !S.offscreen && !rm(); }
    function emit() { try { el.dispatchEvent(new CustomEvent('mallbg:state', { detail: state() })); } catch (e) { } }
    function state() { return { paused: S.userPaused, reduced: rm(), running: running(), activity: sim.activity, dim: S.dim }; }

    function computeView() {
      var ext = w.ext, ew = ext[2] - ext[0], eh = ext[3] - ext[1], sp = S.viewSpec, v;
      if (sp === 'strip') v = { cx: (ext[0] + ext[2]) / 2, cy: 345, w: ew };
      else if (sp === 'full') v = { cx: (ext[0] + ext[2]) / 2, cy: (ext[1] + ext[3]) / 2, w: Math.max(ew, eh * S.W / (S.H || 1)) };
      else v = { cx: sp.cx, cy: sp.cy, w: sp.w };
      v.s = S.W / v.w; v.h = S.H / v.s; S.view = v; sim.setView(v);
    }
    function rects() {
      var cr = cv.getBoundingClientRect(), out = [];
      S.quiet.forEach(function (q) { if (typeof q === 'function') { var fr = q(); if (fr) out.push(fr); return; } var e = typeof q === 'string' ? document.querySelector(q) : q; if (!e) return; var r = e.getBoundingClientRect(); out.push([r.left - cr.left, r.top - cr.top, r.width, r.height]); });
      return out;
    }
    function buildStatic() {
      var v = S.view, d = S.dpr, P = w.paths();
      st.width = qc.width = Math.round(S.W * d); st.height = qc.height = Math.round(S.H * d);
      var c = sctx; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgb(' + BGC + ')'; c.fillRect(0, 0, st.width, st.height);
      var k = v.s * d; c.setTransform(k, 0, 0, k, (S.W / 2 - v.cx * v.s) * d, (S.H / 2 - v.cy * v.s) * d);
      c.fillStyle = COL.park; c.fill(P.park); c.fillStyle = COL.water; c.fill(P.water);
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.strokeStyle = COL.r2; c.lineWidth = 1.2 / v.s; c.stroke(P.road[2]);
      c.strokeStyle = COL.r3; c.lineWidth = 1 / v.s; c.stroke(P.road[3]);
      c.strokeStyle = COL.r1; c.lineWidth = 1.8 / v.s; c.stroke(P.road[1]);
      c.fillStyle = COL.bld; c.fill(P.bld); c.fillStyle = COL.key; c.fill(P.key);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = 'rgba(' + BGC + ',' + S.dim + ')'; c.fillRect(0, 0, st.width, st.height);
      if (S.labels) {
        c.font = '600 ' + 12 * d + 'px Inter, system-ui, sans-serif'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        w.places.forEach(function (p) {
          var x = ((p.x - v.cx) * v.s + S.W / 2) * d, y = ((p.y - v.cy) * v.s + S.H / 2) * d; if (x < 0 || y < 0 || x > st.width || y > st.height) return;
          var tx = x + 8 * d; c.lineWidth = 3 * d; c.strokeStyle = 'rgb(' + BGC + ')'; c.strokeText(p.label, tx, y); c.fillStyle = '#CDD0D6'; c.fillText(p.label, tx, y);
          c.strokeStyle = '#CDD0D6'; c.lineWidth = d; c.beginPath(); c.arc(x, y, 3 * d, 0, 6.2832); c.stroke();
        });
      }
      var q = qctx; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, qc.width, qc.height); q.fillStyle = 'rgba(' + BGC + ',' + QUIET_ALPHA + ')';
      rects().forEach(function (r) { QUIET_STEPS.forEach(function (inf) { q.fillRect((r[0] - inf) * d, (r[1] - inf) * d, (r[2] + 2 * inf) * d, (r[3] + 2 * inf) * d); }); });
    }
    function draw() {
      if (!S.W) return; var d = S.dpr, v = S.view;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(st, 0, 0);
      ctx.globalAlpha = DOT_ALPHA; ctx.lineWidth = d; var r = S.dot * d;
      sim.agents.forEach(function (a) {
        var x = ((a.x - v.cx) * v.s + S.W / 2) * d, y = ((a.y - v.cy) * v.s + S.H / 2) * d; if (x < -r || y < -r || x > cv.width + r || y > cv.height + r) return;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fillStyle = a.color; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgb(' + BGC + ')'; ctx.stroke(); ctx.globalAlpha = DOT_ALPHA;
      });
      ctx.globalAlpha = 1; ctx.drawImage(qc, 0, 0);
    }
    function resize() {
      var r = el.getBoundingClientRect(); var W = Math.round(r.width), H = Math.round(r.height); if (!W || !H) return;
      S.W = W; S.H = H; S.dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(W * S.dpr); cv.height = Math.round(H * S.dpr);
      computeView(); buildStatic(); if (rm()) sim.settle(); draw();
    }
    function frame(ts) { S.raf = 0; if (!running()) return; var dt = Math.min(0.1, (ts - S.last) / 1000); S.last = ts; sim.step(dt); draw(); S.raf = requestAnimationFrame(frame); }
    function kick() { if (S.raf || !running()) return; S.last = performance.now(); S.raf = requestAnimationFrame(frame); }
    function halt() { if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } }
    function sync() { if (running()) kick(); else { halt(); draw(); } emit(); }

    var ro = window.ResizeObserver ? new ResizeObserver(function () { cancelAnimationFrame(S.rz); S.rz = requestAnimationFrame(resize); }) : null;
    if (ro) { ro.observe(el); S.quiet.forEach(function (q) { if (typeof q === 'function') return; var e = typeof q === 'string' ? document.querySelector(q) : q; if (e) ro.observe(e); }); }
    var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { S.offscreen = !es[es.length - 1].isIntersecting; sync(); }) : null; if (io) io.observe(el);
    function vis() { S.hidden = document.hidden; sync(); } document.addEventListener('visibilitychange', vis);
    function mq() { if (S.forcedRM == null) { if (rm()) sim.settle(); sync(); } } if (mql.addEventListener) mql.addEventListener('change', mq);

    var tip = null;
    if (o.tooltip) {
      tip = document.createElement('div'); tip.style.cssText = 'position:absolute;z-index:3;pointer-events:none;display:none;background:#2E3036;border:1px solid #E6C48E;color:#F7F5F1;font:500 12px Inter,system-ui,sans-serif;padding:2px 8px;white-space:nowrap'; el.appendChild(tip);
      cv.addEventListener('pointermove', function (e) {
        var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, v = S.view, best = null, bd = 100;
        sim.agents.forEach(function (a) { var x = (a.x - v.cx) * v.s + S.W / 2, y = (a.y - v.cy) * v.s + S.H / 2, dd = (x - mx) * (x - mx) + (y - my) * (y - my); if (dd < bd) { bd = dd; best = [a, x, y]; } });
        if (best) { tip.textContent = best[0].name + ' · ' + best[0].party; tip.style.display = 'block'; tip.style.left = Math.min(S.W - 150, best[1] + 10) + 'px'; tip.style.top = Math.max(0, best[2] - 26) + 'px'; } else tip.style.display = 'none';
      });
      cv.addEventListener('pointerleave', function () { tip.style.display = 'none'; });
    }
    var credit = null;
    if (o.credit !== false) {
      credit = document.createElement('div'); credit.className = 'mallbg-credit';
      credit.style.cssText = 'position:absolute;right:6px;bottom:4px;z-index:2;background:rgba(16,17,20,.92);padding:1px 6px;font:400 12px Inter,system-ui,sans-serif;color:#CDD0D6';
      var ca = document.createElement('a'); ca.href = 'https://www.openstreetmap.org/copyright'; ca.target = '_blank'; ca.rel = 'noopener'; ca.style.color = '#CDD0D6'; ca.textContent = '\u00A9 OpenStreetMap contributors'; credit.appendChild(ca); el.appendChild(credit);
    }

    resize();
    if (o.activity) sim.setActivity(o.activity);
    if (rm()) { sim.settle(); draw(); }
    sync();

    var api = {
      pause: function () { S.userPaused = true; sync(); },
      play: function () { S.userPaused = false; sync(); },
      toggle: function () { S.userPaused ? api.play() : api.pause(); return S.userPaused; },
      setActivity: function (n) { sim.setActivity(n); if (rm()) sim.settle(); draw(); sync(); },
      setReduced: function (b) { S.forcedRM = b == null ? null : !!b; if (rm()) sim.settle(); sync(); },
      setDim: function (v) { S.dim = v; buildStatic(); draw(); },
      setLabels: function (b) { S.labels = !!b; buildStatic(); draw(); },
      setView: function (v, dim) { if (dim != null) S.dim = dim; S.viewSpec = v; computeView(); buildStatic(); draw(); },
      refresh: function () { buildStatic(); draw(); },
      sample: function (rect) { var d = S.dpr, x = Math.max(0, Math.floor(rect[0] * d)), y = Math.max(0, Math.floor(rect[1] * d)), ww = Math.max(1, Math.min(cv.width - x, Math.floor(rect[2] * d))), hh = Math.max(1, Math.min(cv.height - y, Math.floor(rect[3] * d))); try { return ctx.getImageData(x, y, ww, hh).data; } catch (e) { return null; } },
      stats: function () { return sim.stats(); },
      state: state,
      canvas: cv,
      destroy: function () { halt(); if (ro) ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', vis); if (mql.removeEventListener) mql.removeEventListener('change', mq); cv.remove(); if (credit) credit.remove(); if (tip) tip.remove(); }
    };
    el._mallbg = api;
    return api;
  }

  root.MallBG = {
    mount: mount, activities: ACTIVITIES, party: PARTY,
    places: function () { return world().places; }, extent: function () { return world().ext; },
    limits: { dotAlpha: DOT_ALPHA, quietAlpha: QUIET_ALPHA, quietSteps: QUIET_STEPS.length, bg: [16, 17, 20], mapMax: [0x6E, 0x72, 0x7A] },
    _core: { world: world, createSim: createSim, route: route, nearestNode: nearestNode, mkRoute: mkRoute, pointAt: pointAt }
  };
})(typeof window !== 'undefined' ? window : globalThis);
