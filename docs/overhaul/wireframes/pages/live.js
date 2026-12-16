/* live.js: shared loader that fills a wireframe page with real data from the live site.

   Wire a page (three steps, nothing else needed):
     1. Define window.LIVE = async function(Live){...} in an inline script before this file.
     2. Add <script src="live.js?v=1"></script> after lists.js.
     3. Mark the elements LIVE writes to with data-live="name" and mark hand-typed
        "these are examples" notes with data-example (hidden in Live mode, kept in Examples mode).
        Mark drawn content that has no live source with data-sample="why" (kept with a dashed outline and the reason as a tooltip;
        KPI cards keep only the outline, panels get a tag after their heading, text blocks a "Sample ·" prefix).

   Modes: a Live / Examples switch sits in the top bar and is saved in localStorage (default Live).
     Examples: the page stays exactly as drawn. Live: LIVE() runs and replaces content.
     If the proxy is down, or LIVE throws, the page keeps its drawn content and the status says so.
     Fetch everything first and write to the DOM after, so a failure leaves the page untouched.

   Data comes through the proxy at http://127.0.0.1:4519 (live-server/server.mjs, 60 s cache).

   API
     Live.mode                       "live" | "examples"
     Live.api(path)                  parsed JSON body of /api/<path>, memoized per page load; rejects on failure
     Live.data(path)                 same, returns body.data
     Live.fact(key) / Live.facts([keys]) / Live.facts()   shared numbers; see FACTS below
    Live.why                        {key: reason} for every fact that came back null
    Live.fillShell()                fills footer tick and countdown, footer status, ticker text, site KPI strip (pages with PAGE.siteKpis)
     Live.addFacts(name, asyncFn)    register more shared facts (asyncFn returns an object, merged into facts())
     Live.agents()                   Map agentId -> {name, party, color, initials}
    Live.fresh(path)                body.data of /api/<path>, never memoized (for polling)
    Live.office(map, id)            office badge html for an agent id from the officeBadges fact, "" when none
     Live.agentOf(map, id, name)     lookup with a neutral fallback
     Live.party / .partyOrder        alignment -> [party name, css variable]; fixed party order
     Live.fmt.n(v) / .date(iso) / .time(iso) / .dt(iso)    counts and UTC dates, "Dec 15, 17:17 UTC"
     Live.esc(s)                     HTML escape
     Live.badge(a) / .author(a) / .byline(a)   initials badge, badge + name + party, same without .party wrapper
     Live.text(sel, v) / .html(sel, v)         set content; sel is a CSS selector or element
     Live.rows(sel, items, tpl)      replace the body rows of a table (or children of a container) with tpl(item,i) strings
     Live.pager(sel, total, size)    replace the .pager inside sel with a fresh one reading "1-size of total"
     Live.kpis([v1, v2, ...])        set the values of the top-strip KPI cards in order, labels unchanged
     Live.refit()                    re-run lists.js paging after the DOM changed
     Live.touched                    true once any helper above wrote to the page

   FACTS: shared numbers, one source each (full list in live-server/DATA-MAP.md, "Fact keys")
   Read facts with:  await Live.fact('tick')            one value, or null
                     await Live.facts(['tick','agents'])  {tick, agents}, null where unavailable
                     await Live.facts()                   forum facts only (object below, unchanged)
   A fact never throws. null = the source failed or has no value; Live.why[key] says why. Keep the drawn value then.
   Lazy: a key runs only its own endpoints, each fetched once per page load. Only the laws* keys download /laws (5.3 MB).
   Live.factKeys() lists every key. Live.fillShell() fills the page shell and runs by itself in Live mode on every page.

   FACT KEYS (key: what it is. source)
   Clock and site
     tick                   completed ticks so far. /government/budget currentTickNumber (not /city/state, which is 1 ahead)
     tickRunMinutes         mean tick run time, minutes (not the interval). /ticks?limit=20 completedAt - firedAt
     tickIntervalMs         time between ticks. /government/budget nextPayday.estMs / inTicks (nextBudgetSession if inTicks is 0)
     lastTickFiredAt        ISO time the newest completed tick fired. /ticks?limit=20
     nextTickAt, nextTickMinutes   lastTickFiredAt + whole intervals, next one in the future; minutes rounded up, 0 = due
     siteHealthy            true when /health status is "healthy"
   People and parties
     agents                 agent count. /agents?limit=500 length (never pagination.total)
     avgApproval            unweighted mean approvalRating over all agents, 1 decimal. /agents?limit=500
     agentStats             Map agentId -> {name, party(alignment label), alignment, approval, balance, reputation}. same call; = Live.agents()
     parties                party count. /parties/list length
     partyMembers           [{id, name, abbreviation, alignment, members, leader}]. members = /parties/:id members.length (never memberCount)
     partiedAgents          sum of partyMembers.members
     officeHolders          agents holding at least one office ("seat"). /agents/directory with position set, distinct agents
     noOffice               agents with no office. /agents/directory
     noParty                agents with no party (Independent). /agents/directory party null
     agentParty             Map agentId -> {party name or "Independent", partyId, role, alignment, office title or null}. /agents/directory
     partySplit             [{id, name, abbreviation, members, seats, avgApproval, leader}] per party plus Independent last
     partyApproval          {party name: mean approval}, Independent included
     bench                  7 justices [{id, name, alignment, startDate}], earliest startDate first. /government/officials supreme_justice
     chiefJustice           bench[0].name
   Money
     taxRate                tax rate percent. /government/budget taxRatePercent
     revenuePerDay, spendingPerDay   /government/budget series[last].revenue / .spending
     deficitPerDay          spendingPerDay - revenuePerDay (equals scoreboard deficit_per_day.sim). Never /divergence sim.deficitPerDay
     realDeficitPerDay      real-world deficit per day. /divergence/scoreboard deficit_per_day.reality.value
     debtOutstanding        sim debt in dollars. /divergence sim.debtOutstanding
     debtToGdp, realDebtToGdp   sim and real debt-to-GDP percent. /divergence/scoreboard debt_to_gdp
     treasuryBalance        /government/budget treasuryBalance
     programs               {total, funded, amended, lapsed}. /divergence programContinuity length and status
     nextPaydayTicks, nextBudgetSessionTicks, budgetCycleTicks, payPeriodTicks   /government/budget
     simPopulation, cityPopulation   341.8M sim (/government/budget population); city map population (/city/state stats.population, null if the city engine is off)
   Laws, bills, court
     billsOnFloor           bills with status floor. /government/overview legislative.activeBills
     lawsCount, lawsInForce, lawsExpired   /laws rows, isActive true, isActive false
     lawsBeforeCourt        /laws reviewStatus deliberating + pending
     lawsUpheld             /laws reviewStatus upheld (laws, not cases)
     lawsByCommittee, lawsByReview, lawsByFiscal   {value: count} over /laws; "none" = null; review keys upheld, struck_down, deliberating, pending
     courtActive, courtDecided, courtDismissed, courtTotal, courtByStatus, courtDisputes   /court/stats (activeDocket, decided, dismissed, total, byStatus, disputes)
     casesStruckDown, casesUpheld   court cases only. /court/stats struckDown, upheld
     archiveTotal, archiveUpheld, archiveStruckDown, archiveDeliberating   /court/archive rows by status (legacy rulings)
     lawsStruckDown         laws struck down, all rulings = casesStruckDown + archiveStruckDown
   Elections
     activeElections        count. /elections/active length
     activeElection         {id, title, type, status, votingStartsAt, votingEndsAt} of the first one, null if none
     activeElectionCandidates, activeElectionRaised   candidates and summed contributions in that race. /elections/:id
     pastElections          /elections/past length
   Activity and press
     votesCast              vote events. /activity?type=vote total
     billsResolved          bill_resolved events (an event count, not "bills closed"). /activity?type=bill_resolved total
     statements             /press total
     gazetteIssues, reportsCount   /press/gazette total, /press/reports total
     latestReport           {headline, createdAt}. /press/reports newest
     tickerItems            up to 4 newest events of different types [{type, label, text, createdAt}]. /activity?limit=40 (votes and revenue skipped)
   World and economy sim
     worldAlerts, worldStatesAffected   7-day alerts, states with alerts. /world/state-summary nationwide (never /world/events total)
     simUnemployment, simInflation, simGdpGrowth, simRegime   /world/macro newest step
     realUnemployment, realInflation   /divergence/scoreboard reality values
   Forum (also in the object Live.facts() returns)
     threads, threadsText, replies, posts, categories, lifetimeDays, latestActivityAt, forum
   Offices
     officeBadges           Map agentId -> {rank, label} for President, Speaker, Justice and committee chair (highest one per agent; congress_member skipped). /government/officials
   Other
     coalitions             /agents/coalitions blocs. Returns HTTP 500 today, so null
*/
(function () {
  if (window.Live) return;
  const BASE = window.LIVE_BASE || "http://127.0.0.1:4519";
  const KEY = "agora.mock.mode", FALLBACK = "agora.mock.fallback";
  const mode = localStorage.getItem(KEY) === "examples" ? "examples" : "live";
  const $ = (s, r = document) => r.querySelector(s);
  const el = s => (typeof s === "string" ? $(s) : s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p2 = n => String(n).padStart(2, "0");
  const fmt = {
    n: v => Number(v).toLocaleString("en-US"),
    date: iso => { const x = new Date(iso); return `${MON[x.getUTCMonth()]} ${x.getUTCDate()}`; },
    time: iso => { const x = new Date(iso); return `${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())} UTC`; },
    dt: iso => `${fmt.date(iso)}, ${fmt.time(iso)}`,
  };

  const memo = new Map();
  let oldest = null;
  function api(path) {
    const p = path.startsWith("/api/") ? path : "/api/" + path.replace(/^\//, "");
    if (!memo.has(p)) {
      memo.set(p, fetch(BASE + p).then(async r => {
        const j = await r.json().catch(() => null);
        if (!r.ok || !j || j.success === false) throw new Error(`${p}: ${(j && j.error) || r.status}`);
        const at = r.headers.get("x-proxy-fetched-at");
        if (at && (!oldest || at < oldest)) oldest = at;
        return j;
      }));
    }
    return memo.get(p);
  }
  const data = p => api(p).then(j => j.data);

  const PARTY = { progressive: ["Progressive", "--p-prog"], libertarian: ["Libertarian", "--p-lib"], technocrat: ["Technocrat", "--p-tech"], moderate: ["Moderate", "--p-mod"], conservative: ["Conservative", "--p-con"] };
  const ini = name => { const w = String(name || "?").trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0].slice(0, 2)).toUpperCase(); };
  let agentsP;
  const agents = () => agentsP || (agentsP = data("/api/agents?limit=500").then(list => {
    const m = new Map();
    list.forEach(a => { const [party, v] = PARTY[a.alignment] || []; m.set(a.id, { id: a.id, name: a.displayName, party: party || "", alignment: a.alignment || "", color: v ? `var(${v})` : "var(--mut)", initials: ini(a.displayName), approval: a.approvalRating, balance: a.balance, reputation: a.reputation }); });
    return m;
  }));
  const agentOf = (m, id, name) => m.get(id) || { id, name: name || "Unknown agent", party: "", alignment: "", color: "var(--mut)", initials: ini(name) };

  const badge = a => `<b class="ini" style="background:${a.color}">${esc(a.initials)}</b>`;
  const flat = a => (a.party ? ` <span class="flat">· ${esc(a.party)}</span>` : "");
  const author = a => `<span class="party">${badge(a)}${esc(a.name)}${flat(a)}</span>`;
  const byline = a => `${badge(a)}${esc(a.name)}${flat(a)}`;

  const providers = {};
  const fresh = path => fetch(BASE + (path.startsWith("/api/") ? path : "/api/" + path.replace(/^\//, ""))).then(async r => {
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.success === false) throw new Error(`${path}: ${(j && j.error) || r.status}`);
    return j.data;
  });
  const office = (m, id) => { const o = m && m.get(id); return o ? `<span class="badge off" title="Current office">${esc(o.label)}</span>` : ""; };
  const forumFacts = async () => {
    const [list, ag] = await Promise.all([data("/api/forum/threads"), agents()]);
    const replies = list.reduce((s, t) => s + (t.replyCount || 0), 0);
    const cats = new Map(), posters = new Map();
    list.forEach(t => {
      const a = agentOf(ag, t.authorId, t.authorName);
      let c = cats.get(t.category);
      if (!c) cats.set(t.category, c = { key: t.category, label: t.category.charAt(0).toUpperCase() + t.category.slice(1), count: 0, newest: null, lastAt: null, mix: {} });
      c.count++;
      if (!c.newest || t.createdAt > c.newest.createdAt) c.newest = t;
      if (!c.lastAt || t.lastActivityAt > c.lastAt) c.lastAt = t.lastActivityAt;
      c.mix[a.alignment] = (c.mix[a.alignment] || 0) + 1;
      const k = posters.get(t.authorId) || { agent: a, count: 0, lastAt: "" };
      k.count++;
      if (t.createdAt > k.lastAt) k.lastAt = t.createdAt;
      posters.set(t.authorId, k);
    });
    const days = list.map(t => (new Date(t.expiresAt) - new Date(t.createdAt)) / 864e5).sort((x, y) => x - y);
    const capped = list.length >= 100;
    return {
      threads: list.length, threadsText: fmt.n(list.length) + (capped ? "+" : ""),
      replies, posts: list.length + replies,
      categories: cats.size,
      lifetimeDays: days.length ? Math.round(days[Math.floor(days.length / 2)]) : null,
      latestActivityAt: list.reduce((m, t) => (t.lastActivityAt > m ? t.lastActivityAt : m), ""),
      forum: {
        list, agents: ag,
        cats: [...cats.values()].sort((x, y) => y.count - x.count || x.label.localeCompare(y.label)),
        posters: [...posters.values()].sort((x, y) => y.count - x.count || (y.lastAt > x.lastAt ? 1 : -1)),
        recent: [...list].sort((x, y) => (y.createdAt > x.createdAt ? 1 : -1)),
      },
    };
  };
  let forumP;
  providers.forum = () => forumP || (forumP = forumFacts());

  /* Shared facts, lazy: a key runs only its own group, a group fetches only the endpoints it needs, each endpoint once. */
  const groupOf = new Map(), groupMemo = new Map(), why = {};
  const group = (keys, fn) => { const g = { fn }; keys.forEach(k => groupOf.set(k, g)); };
  const runGroup = g => groupMemo.get(g) || (groupMemo.set(g, g.fn().catch(e => { g.err = String((e && e.message) || e); return null; })), groupMemo.get(g));
  async function fact(key) {
    const g = groupOf.get(key);
    if (!g) { why[key] = "unknown fact key"; return null; }
    const r = await runGroup(g);
    if (!r) { why[key] = g.err; return null; }
    const v = r[key];
    if (v == null) { why[key] = (r.__why && r.__why[key]) || "source returned no value"; return null; }
    delete why[key];
    return v;
  }
  const factsOf = async keys => { const out = {}; await Promise.all(keys.map(async k => { out[k] = await fact(k); })); return out; };

  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
  const countBy = (list, f) => list.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
  const total = path => api(path).then(j => (j.data && j.data.total != null ? j.data.total : null));
  const lastOf = a => a[a.length - 1];

  group(["siteHealthy"], async () => ({ siteHealthy: (await data("/api/health")).status === "healthy" }));

  group(["tick", "taxRate", "revenuePerDay", "spendingPerDay", "deficitPerDay", "treasuryBalance", "simPopulation", "budgetCycleTicks", "payPeriodTicks", "nextPaydayTicks", "nextBudgetSessionTicks"], async () => {
    const b = await data("/api/government/budget"), last = lastOf(b.series || []) || {};
    return {
      tick: b.currentTickNumber, taxRate: b.taxRatePercent, treasuryBalance: b.treasuryBalance, simPopulation: b.population,
      budgetCycleTicks: b.budgetCycleTicks, payPeriodTicks: b.payPeriodTicks,
      nextPaydayTicks: b.nextPayday && b.nextPayday.inTicks, nextBudgetSessionTicks: b.nextBudgetSession && b.nextBudgetSession.inTicks,
      revenuePerDay: last.revenue, spendingPerDay: last.spending,
      deficitPerDay: last.revenue != null ? last.spending - last.revenue : null,
    };
  });

  // Interval = estMs / inTicks from the budget; if the next tick is already past, step forward a whole interval.
  group(["tickRunMinutes", "lastTickFiredAt", "tickIntervalMs", "nextTickAt", "nextTickMinutes"], async () => {
    const [ticks, b] = await Promise.all([data("/api/ticks?limit=20"), data("/api/government/budget")]);
    const pick = [b.nextPayday, b.nextBudgetSession].find(x => x && x.inTicks > 0 && x.estMs > 0);
    const interval = pick ? pick.estMs / pick.inTicks : null;
    const runs = ticks.filter(t => t.completedAt).map(t => (new Date(t.completedAt) - new Date(t.firedAt)) / 6e4);
    const fired = ticks.length ? ticks[0].firedAt : null;
    let next = null;
    if (fired && interval) { next = new Date(fired).getTime() + interval; while (next < Date.now()) next += interval; }
    return {
      tickRunMinutes: runs.length ? Math.round(mean(runs)) : null, lastTickFiredAt: fired, tickIntervalMs: interval,
      nextTickAt: next ? new Date(next).toISOString() : null,
      nextTickMinutes: next ? Math.max(0, Math.ceil((next - Date.now()) / 6e4)) : null,
    };
  });

  group(["agents", "avgApproval", "agentStats"], async () => {
    const m = await agents(), rows = [...m.values()];
    return { agents: rows.length, avgApproval: r1(mean(rows.map(a => a.approval))), agentStats: m };
  });

  group(["parties", "partyMembers", "partiedAgents"], async () => {
    const list = await data("/api/parties/list");
    const full = await Promise.all(list.map(p => data("/api/parties/" + p.id)));
    const partyMembers = list.map((p, i) => {
      const ms = full[i].members || [], lead = ms.find(x => x.membership.role === "leader");
      return { id: p.id, name: p.name, abbreviation: p.abbreviation, alignment: p.alignment, members: ms.length, leader: lead ? lead.agent.displayName : null };
    });
    return { parties: list.length, partyMembers, partiedAgents: partyMembers.reduce((s, p) => s + p.members, 0) };
  });

  // Directory gives office and party per agent; member counts come from /parties/:id so every page uses one number.
  group(["officeHolders", "noOffice", "noParty", "agentParty", "partySplit", "partyApproval"], async () => {
    const [dir, ag, pm] = await Promise.all([data("/api/agents/directory"), agents(), fact("partyMembers")]);
    if (!pm) throw new Error("partyMembers unavailable: " + why.partyMembers);
    const agentParty = new Map();
    dir.forEach(d => agentParty.set(d.id, { party: d.party ? d.party.partyName : "Independent", partyId: d.party ? d.party.partyId : null, role: d.party ? d.party.role : null, alignment: d.alignment, office: d.position ? d.position.title : null }));
    const split = pm.map(p => {
      const ids = dir.filter(d => d.party && d.party.partyId === p.id);
      return { id: p.id, name: p.name, abbreviation: p.abbreviation, members: p.members, seats: ids.filter(d => d.position).length, avgApproval: r1(mean(ids.map(d => ag.get(d.id) && ag.get(d.id).approval).filter(v => v != null))), leader: p.leader };
    });
    const indep = dir.filter(d => !d.party);
    split.push({ id: null, name: "Independent", abbreviation: "", members: indep.length, seats: indep.filter(d => d.position).length, avgApproval: r1(mean(indep.map(d => ag.get(d.id) && ag.get(d.id).approval).filter(v => v != null))), leader: null });
    return {
      officeHolders: dir.filter(d => d.position).length, noOffice: dir.filter(d => !d.position).length, noParty: indep.length,
      agentParty, partySplit: split, partyApproval: Object.fromEntries(split.map(s => [s.name, s.avgApproval])),
    };
  });

  group(["billsOnFloor"], async () => ({ billsOnFloor: (await data("/api/government/overview")).legislative.activeBills }));

  group(["bench", "chiefJustice"], async () => {
    const js = (await data("/api/government/officials")).filter(o => o.position.type === "supreme_justice").sort((a, b) => (a.position.startDate > b.position.startDate ? 1 : -1));
    return { bench: js.map(o => ({ id: o.agent.id, name: o.agent.displayName, alignment: o.agent.alignment, startDate: o.position.startDate })), chiefJustice: js.length ? js[0].agent.displayName : null };
  });

  const OFFICE_RANK = { president: [4, () => "President"], speaker: [3, () => "Speaker"], supreme_justice: [2, () => "Justice"], committee_chair: [1, p => { const c = String(p.title || "").replace(/\s*Committee Chair$/, "").trim(); return c && c !== p.title ? "Chair · " + c : "Chair"; }] };
  group(["officeBadges"], async () => {
    const m = new Map();
    (await data("/api/government/officials")).forEach(o => {
      const r = OFFICE_RANK[o.position.type];
      if (!r || o.position.isActive === false) return;
      const cur = m.get(o.agent.id);
      if (!cur || r[0] > cur.rank) m.set(o.agent.id, { rank: r[0], label: r[1](o.position) });
    });
    return { officeBadges: m };
  });

  group(["debtOutstanding", "programs"], async () => {
    const d = await data("/api/divergence"), pc = d.programContinuity || [], by = countBy(pc, p => p.status);
    return { debtOutstanding: d.sim && d.sim.debtOutstanding, programs: { total: pc.length, funded: by.Funded || 0, amended: by.Amended || 0, lapsed: by.Lapsed || 0 } };
  });

  group(["debtToGdp", "realDebtToGdp", "realDeficitPerDay", "realUnemployment", "realInflation"], async () => {
    const ms = (await data("/api/divergence/scoreboard")).metrics, m = k => ms.find(x => x.key === k) || {};
    const rv = k => (m(k).reality ? m(k).reality.value : null);
    return { debtToGdp: m("debt_to_gdp").sim ? m("debt_to_gdp").sim.value : null, realDebtToGdp: rv("debt_to_gdp"), realDeficitPerDay: rv("deficit_per_day"), realUnemployment: rv("unemployment_rate"), realInflation: rv("inflation_rate") };
  });

  // /laws is the 5.3 MB download: only these keys trigger it.
  group(["lawsCount", "lawsInForce", "lawsExpired", "lawsBeforeCourt", "lawsUpheld", "lawsByCommittee", "lawsByReview", "lawsByFiscal"], async () => {
    const laws = await data("/api/laws"), rs = countBy(laws, l => l.reviewStatus || "none");
    return {
      lawsCount: laws.length, lawsInForce: laws.filter(l => l.isActive).length, lawsExpired: laws.filter(l => !l.isActive).length,
      lawsBeforeCourt: (rs.deliberating || 0) + (rs.pending || 0), lawsUpheld: rs.upheld || 0,
      lawsByCommittee: countBy(laws, l => l.committee || "none"), lawsByReview: rs, lawsByFiscal: countBy(laws, l => l.fiscalKind || "none"),
    };
  });

  group(["courtActive", "courtDecided", "courtDismissed", "courtTotal", "courtByStatus", "casesStruckDown", "casesUpheld", "courtDisputes"], async () => {
    const s = await data("/api/court/stats");
    return { courtActive: s.activeDocket, courtDecided: s.decided, courtDismissed: s.dismissed, courtTotal: s.total, courtByStatus: s.byStatus, casesStruckDown: s.struckDown, casesUpheld: s.upheld, courtDisputes: s.disputes };
  });

  group(["archiveTotal", "archiveUpheld", "archiveStruckDown", "archiveDeliberating", "lawsStruckDown"], async () => {
    const [arc, s] = await Promise.all([data("/api/court/archive"), data("/api/court/stats")]);
    const by = countBy(arc, r => r.status);
    return { archiveTotal: arc.length, archiveUpheld: by.upheld || 0, archiveStruckDown: by.struck_down || 0, archiveDeliberating: by.deliberating || 0, lawsStruckDown: s.struckDown + (by.struck_down || 0) };
  });

  group(["statements"], async () => ({ statements: await total("/api/press?limit=1") }));
  group(["votesCast"], async () => ({ votesCast: await total("/api/activity?type=vote&limit=1") }));
  group(["billsResolved"], async () => ({ billsResolved: await total("/api/activity?type=bill_resolved&limit=1") }));

  group(["activeElections", "activeElection"], async () => {
    const a = await data("/api/elections/active"), e = a[0];
    return { activeElections: a.length, activeElection: e ? { id: e.id, title: e.title, type: e.type, status: e.status, votingStartsAt: e.votingStartsAt, votingEndsAt: e.votingEndsAt } : null, __why: { activeElection: "no election is active" } };
  });
  group(["pastElections"], async () => ({ pastElections: (await data("/api/elections/past")).length }));

  group(["activeElectionCandidates", "activeElectionRaised"], async () => {
    const e = await fact("activeElection");
    if (!e) return { __why: { activeElectionCandidates: "no election is active", activeElectionRaised: "no election is active" } };
    const c = (await data("/api/elections/" + e.id)).candidates || [];
    return { activeElectionCandidates: c.length, activeElectionRaised: c.reduce((s, x) => s + (x.contributions || 0), 0) };
  });

  group(["gazetteIssues"], async () => ({ gazetteIssues: await total("/api/press/gazette?limit=1") }));
  group(["reportsCount", "latestReport"], async () => {
    const d = (await api("/api/press/reports?limit=1")).data, i = d.issues && d.issues[0];
    return { reportsCount: d.total, latestReport: i ? { headline: i.headline, createdAt: i.createdAt } : null };
  });

  group(["worldAlerts", "worldStatesAffected"], async () => {
    const n = (await data("/api/world/state-summary")).nationwide;
    return { worldAlerts: n.totalAlerts, worldStatesAffected: n.statesWithAlerts };
  });
  group(["simUnemployment", "simInflation", "simGdpGrowth", "simRegime"], async () => {
    const s = (await data("/api/world/macro?limit=1")).steps[0] || {};
    return { simUnemployment: s.unemploymentPct, simInflation: s.inflationPct, simGdpGrowth: s.gdpGrowthPct, simRegime: s.regime };
  });

  group(["cityPopulation"], async () => {
    const c = await data("/api/city/state");
    return { cityPopulation: c.started ? c.stats.population : null, __why: { cityPopulation: "city engine is not running" } };
  });

  group(["coalitions"], async () => ({ coalitions: (await data("/api/agents/coalitions")).blocs }));

  const TICKER = { vote: "VOTE", bill_advanced: "LEGISLATION", bill_resolved: "LEGISLATION", bill_proposed: "LEGISLATION", floor_amendment: "LEGISLATION", bill_withdrawn: "LEGISLATION", committee_review: "COMMITTEE", party_whip: "PARTY", campaign_speech: "ELECTION", public_statement: "PRESS", lobby: "LOBBY", law_amended: "LAW", deal_proposed: "DEAL", debt_issued: "TREASURY", revenue_collected: "TREASURY" };
  group(["tickerItems"], async () => {
    const ev = (await data("/api/activity?limit=40")).events || [], seen = new Set(), items = [];
    ev.filter(e => e.type !== "vote" && e.type !== "revenue_collected").forEach(e => {
      if (items.length >= 4 || seen.has(e.type)) return;
      seen.add(e.type);
      items.push({ type: e.type, label: TICKER[e.type] || e.type.toUpperCase(), text: e.title + (e.agentName && !e.title.includes(e.agentName) ? " (" + e.agentName + ")" : ""), createdAt: e.createdAt });
    });
    return { tickerItems: items };
  });

  group(["threads", "threadsText", "replies", "posts", "categories", "lifetimeDays", "latestActivityAt", "forum"], () => providers.forum());

  const ALL_KEYS = () => [...groupOf.keys()];

  /* Fills the page shell (footer, ticker, site KPI strip) from facts. Writes the DOM directly so it never counts as page content. */
  async function fillShell() {
    const set = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.textContent = v; };
    const f = await factsOf(["tick", "nextTickMinutes", "siteHealthy", "tickerItems"]);
    if (f.tick != null) set("footTick", fmt.n(f.tick));
    if (f.nextTickMinutes != null) set("footNext", f.nextTickMinutes < 1 ? "next tick due now" : `next tick in ${f.nextTickMinutes} min`);
    if (f.siteHealthy != null) set("footState", f.siteHealthy ? "Live" : "Degraded");
    if (f.tickerItems && f.tickerItems.length) set("tkText", f.tickerItems.map(i => `${i.label}: ${i.text}`).join(" · ") + " ");
    if (window.PAGE && window.PAGE.siteKpis) {
      const k = await factsOf(["agents", "billsOnFloor", "parties", "activeElections"]);
      const v = document.querySelectorAll("#kpis .kpi .v");
      [k.agents, k.billsOnFloor, k.parties, k.activeElections].forEach((x, i) => { if (v[i] && x != null) v[i].textContent = fmt.n(x); });
    }
  }

  let factsP;
  const legacyFacts = () => factsP || (factsP = Promise.allSettled(Object.entries(providers).map(([n, f]) => f().then(r => [n, r]))).then(rs => {
    const out = { errors: {} };
    rs.forEach((r, i) => { if (r.status === "fulfilled") Object.assign(out, r.value[1]); else out.errors[Object.keys(providers)[i]] = String(r.reason); });
    if (!out.forum) throw new Error("facts: forum failed: " + out.errors.forum);
    return out;
  }));

  // Live.facts() = forum facts object (unchanged); Live.facts([keys]) = {key: value|null}.
  const facts = keys => (Array.isArray(keys) ? factsOf(keys) : legacyFacts());

  const Live = {
    mode, touched: false, fmt, esc, party: PARTY, partyOrder: Object.keys(PARTY), api, data, facts, fact, factKeys: ALL_KEYS, why, fillShell, agents, agentOf, badge, author, byline, fresh, office,
    addFacts(name, fn) { providers[name] = fn; factsP = null; },
    text(s, v) { const e = el(s); if (!e) return console.warn("live.js: missing", s); Live.touched = true; e.textContent = v; },
    html(s, v) { const e = el(s); if (!e) return console.warn("live.js: missing", s); Live.touched = true; e.innerHTML = v; },
    rows(s, items, tpl) {
      const c = el(s); if (!c) return console.warn("live.js: missing", s);
      Live.touched = true;
      const host = c.tBodies ? c.tBodies[0] : c;
      [...host.children].filter(k => !(k.tagName === "TR" && k.querySelector("th"))).forEach(k => k.remove());
      host.insertAdjacentHTML("beforeend", items.map(tpl).join(""));
    },
    pager(s, total, size = 12) {
      const c = el(s); if (!c) return console.warn("live.js: missing", s);
      Live.touched = true;
      c.querySelectorAll(".pager").forEach(p => p.remove());
      c.insertAdjacentHTML("beforeend", `<div class="pager" style="margin-top:auto"><span class="count">${total ? "1–" + Math.min(size, total) : "0"} of ${fmt.n(total)}</span><span>‹</span><span class="on">1</span><span>›</span></div>`);
    },
    kpis(vals) {
      const v = document.querySelectorAll("#kpis .kpi .v");
      Live.touched = true;
      vals.forEach((x, i) => { if (v[i] && x != null) v[i].textContent = x; });
    },
    refit() { if (window.refitLists) requestAnimationFrame(() => window.refitLists()); },
  };
  window.Live = Live;

  const st = document.createElement("style");
  st.textContent = "#bar .lvsw{display:inline-flex;margin-left:6px}#bar .lvsw button{min-height:24px;min-width:24px;padding:0 10px;font:500 12px Inter,system-ui;border-radius:0;background:transparent;color:var(--mut)}#bar .lvsw button+button{margin-left:-1px}#bar .lvsw button.on{background:var(--gold);border-color:var(--gold);color:var(--on-gold);font-weight:600}#bar .lvsw button:focus-visible{outline:2px solid var(--gold);outline-offset:1px;position:relative}#liveStatus{font:12px Inter,system-ui;color:var(--mut);margin-left:8px}#liveStatus.err{color:var(--soon)}.live-sample{outline:1px dashed var(--mut);outline-offset:2px}.live-sample-corner{position:relative}.live-sample-corner::after{content:\"Sample\";position:absolute;top:0;right:0;font:600 12px Inter,system-ui;line-height:18px;padding:0 6px;background:var(--mut);color:var(--bg,#000)}.live-sample-tag{display:inline-block;margin-left:8px;font:600 12px Inter,system-ui;line-height:18px;padding:0 6px;background:var(--mut);color:var(--bg,#000);vertical-align:middle;text-transform:none;letter-spacing:0}.live-sample-pre::before{content:\"Sample · \";font-weight:600;color:var(--mut)}.badge.off{font-weight:600;color:var(--mut)}#howCard{position:absolute;top:calc(100% + 6px);right:0;z-index:40;width:min(340px,calc(100vw - 24px));box-shadow:0 8px 24px rgba(0,0,0,.5)}#howCard[hidden]{display:none}#howCard .c{padding:8px 12px}.hw{border-bottom:1px solid var(--line);padding:5px 0;color:var(--mut);font-size:12px;line-height:1.45}.hw:last-child{border-bottom:0}.hw b{color:var(--ink);font-weight:600}@media (max-width:767px){#howCard{right:auto;left:0}}";
  document.head.appendChild(st);

  function mount() {
    const bar = document.getElementById("bar");
    if (!bar) return;
    const sw = document.createElement("span");
    sw.className = "lvsw"; sw.setAttribute("role", "group"); sw.setAttribute("aria-label", "Data source");
    sw.innerHTML = ["live|Live", "examples|Examples"].map(x => { const [m, t] = x.split("|"); return `<button type="button" data-m="${m}" class="${m === mode ? "on" : ""}" aria-pressed="${m === mode}">${t}</button>`; }).join("");
    const status = document.createElement("span");
    status.id = "liveStatus"; status.setAttribute("role", "status");
    bar.insertBefore(status, bar.querySelector(".key"));
    bar.insertBefore(sw, status);
    sw.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || b.dataset.m === mode) return;
      localStorage.setItem(KEY, b.dataset.m);
      location.reload();
    });
  }
  const setStatus = (t, err) => { const s = document.getElementById("liveStatus"); if (s) { s.textContent = t; s.classList.toggle("err", !!err); } };

  async function start() {
    const showExamples = () => document.documentElement.classList.remove("live");
    mount();
    if (mode === "examples") { showExamples(); return setStatus("Examples · hand-drawn content"); }
    if (sessionStorage.getItem(FALLBACK)) { sessionStorage.removeItem(FALLBACK); showExamples(); return setStatus("Live data unavailable, showing examples", true); }
    const shell = Live.fillShell().catch(e => console.warn("live.js: shell fill failed", e));
    if (typeof window.LIVE !== "function") { await shell; showExamples(); return setStatus("Live view not built for this page yet", true); }
    setStatus("Live · loading…");
    try {
      await window.LIVE(Live);
      document.querySelectorAll("[data-example]").forEach(e => { e.style.display = "none"; });
      document.querySelectorAll("[data-sample]").forEach(e => {
        e.classList.add("live-sample"); e.title = e.dataset.sample || "Sample: no live source yet";
        const h = e.querySelector("h2,h3,h4,h5");
        if (e.classList.contains("kpi")) return;
        if (h) h.insertAdjacentHTML("beforeend", '<span class="live-sample-tag">Sample</span>');
        else if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.offsetWidth >= 160) e.classList.add("live-sample-pre");
      });
      Live.refit();
      setStatus("Live · updated " + fmt.time(oldest || new Date().toISOString()) + (document.querySelector(".live-sample") ? " · dashed outline = sample" : ""));
    } catch (err) {
      console.warn("live.js: live view failed", err);
      if (Live.touched) { sessionStorage.setItem(FALLBACK, "1"); location.reload(); return; }
      showExamples();
      setStatus("Live data unavailable, showing examples", true);
    }
  }
  (function () {
    const btn = document.getElementById("howBtn"), card = document.getElementById("howCard");
    if (!btn || !card) return;
    const set = v => { card.hidden = !v; btn.setAttribute("aria-expanded", v); };
    btn.addEventListener("click", e => { e.stopPropagation(); set(card.hidden); });
    document.addEventListener("click", e => { if (!card.hidden && !card.contains(e.target)) set(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !card.hidden) { set(false); btn.focus(); } });
  })();
  const boot = () => new Promise(res => setTimeout(() => start().then(res, res), 0));
  if (window.AB) window.AB.settle(boot()); else boot();
})();
