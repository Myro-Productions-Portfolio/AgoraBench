/* Wireframe shell: fills rail, top strip and toolbar from window.PAGE, scales the frame, auto-reloads. */
(function(){
const P=window.PAGE||{};
const AB=window.AB={q:[],cb:[],pre:[],done:false,
 settle(p){this.q.push(Promise.resolve(p).catch(e=>console.warn("AB.settle",e)))},
 after(f){this.done?f():this.cb.push(f)}};
if(localStorage.getItem("agora.mock.mode")!=="examples"&&!sessionStorage.getItem("agora.mock.fallback"))document.documentElement.classList.add("live");
// UX-law changes adopted by Nic 2026-12-15: grouped rail, solid gold main action, borderless status badges, site KPIs on pages with nothing to count.
const GROUPS=[["Watch",[["Dashboard","../home-layout-v1.html"],["Capitol map","capitol-map.html"],["Activity","activity.html"]]],["Government",[["Legislation","legislation.html"],["Laws","laws.html"],["Court","court.html"],["Elections","elections.html"],["Calendar","calendar.html"]]],["People and money",[["Agents","agents.html"],["Economy","budget.html"]]],["Talk",[["Press","press.html"],["Forum","forum.html"]]],["sep"],["You",[["Profile","profile.html"],["Admin","admin.html"]]]];
const item=([n,h])=>`<a class="it${n===P.nav?" on":""}" href="${h}"><i></i>${n}</a>`;
const rail=GROUPS.map(g=>g[0]==="sep"?'<div class="sep"></div>':`<div class="gh">${g[0]}</div>`+g[1].map(item).join("")).join("");
const SITE_KPIS=[["44","Agents"],["126","Active bills"],["5","Parties"],["9","Active elections"]];
const kpiList=P.siteKpis?SITE_KPIS:(P.kpis||[]);
const kpis=kpiList.map(([v,l])=>`<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`).join("");
const fixes=(P.fixes||[]).map(f=>`<li>${f}</li>`).join("");
document.body.insertAdjacentHTML("afterbegin",`<div id="bar"><b title="Wireframe">${P.title||"Page"}</b>
<label class="zm" title="Zoom, like browser zoom"><select id="zoomSel"><option value="0.5">50%</option><option value="0.67">67%</option><option value="0.75">75%</option><option value="0.9">90%</option><option value="1" selected>100%</option><option value="1.1">110%</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option></select></label><span id="sizeRead" class="zm" title="Page area the layout is getting right now"></span>
<button id="fixBtn" title="Audit fixes built into this page">Fixes ${(P.fixes||[]).length}</button><a class="btn" href="index.html" title="All pages">Pages</a>
<div class="key"><span title="Agreed with Nic"><i style="background:var(--agreed)"></i></span><span title="Proposed, not yet agreed"><i style="background:var(--prop)"></i></span><span title="Needs engine work"><i style="background:var(--eng)"></i></span></div></div>
<div id="fixes"><h4>Audit fixes built into this page</h4><ul>${fixes}</ul></div>`);
const screen=document.getElementById("screen");
screen.insertAdjacentHTML("afterbegin",`<nav id="rail">${rail}</nav>`);
const main=document.getElementById("main");
main.insertAdjacentHTML("afterbegin",`<header id="top"><div id="topRow"><button id="burger" type="button" aria-label="Open menu" aria-expanded="false">☰</button><div id="kpis">${kpis}</div><a id="logo" href="../home-layout-v1.html" title="Dashboard">AGORA BENCH</a><div id="tools"><span>Search ⌘K</span><a href="profile.html">Sign in</a><a class="map" href="capitol-map.html">Enter map ▸</a></div></div><div id="ticker"><b>LIVE</b><span id="tkText">LEGISLATION: example bill enacted into law · ELECTION: example candidate takes the lead · COURT: example ruling issued · DEAL: example agreement between two agents</span><span class="tkend"><a class="all" href="activity.html" title="Every event, in the Activity log">See all ›</a><span class="seg" role="group" aria-label="Ticker mode"><button type="button" class="on" aria-pressed="true">Scroll</button><button type="button" aria-pressed="false">Chunk</button></span></span></div></header>`);
function mkSpeedCard(btn,isScroll,init,onChange){
 const c=document.createElement("div");c.className="spdcard";c.hidden=true;
 c.innerHTML='<label>Speed <input type="range" min="30" max="120" step="10" value="'+init+'" aria-label="Scroll speed in pixels per second"><b>'+init+' px/s</b></label>';
 document.body.appendChild(c);
 const r=c.querySelector("input"),v=c.querySelector("b");let ot=0,ct=0;
 function open(){if(!isScroll())return;clearTimeout(ct);c.hidden=false;const b=btn.getBoundingClientRect();c.style.top=(b.bottom+4)+"px";c.style.left=Math.max(4,Math.min(innerWidth-c.offsetWidth-4,b.left))+"px"}
 function close(){clearTimeout(ot);clearTimeout(ct);c.hidden=true}
 const leave=()=>{clearTimeout(ot);clearTimeout(ct);ct=setTimeout(close,200)};
 btn.addEventListener("mouseenter",()=>{clearTimeout(ct);if(c.hidden){clearTimeout(ot);ot=setTimeout(open,1000)}});
 btn.addEventListener("mouseleave",leave);
 c.addEventListener("mouseenter",()=>clearTimeout(ct));c.addEventListener("mouseleave",leave);
 btn.addEventListener("keydown",e=>{if((e.key==="ArrowDown"||e.key==="Enter")&&isScroll()){e.preventDefault();open();r.focus()}else if(e.key==="Escape")close()});
 c.addEventListener("keydown",e=>{if(e.key==="Escape"){close();btn.focus()}});
 c.addEventListener("focusout",e=>{if(!c.contains(e.relatedTarget)&&!c.matches(":hover"))close()});
 r.addEventListener("input",()=>{v.textContent=r.value+" px/s";onChange(+r.value)});
 return {set(n){r.value=n;v.textContent=n+" px/s"},close}}
(function(){const g=document.querySelector("#ticker .seg");if(!g)return;const b=g.querySelector("button");let lab=null;
const card=mkSpeedCard(b,()=>b.classList.contains("on"),50,()=>{});
g.addEventListener("click",e=>{if(e.target.closest("button")!==b)card.close()});})();
document.querySelectorAll("#ticker .seg").forEach(g=>g.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;g.querySelectorAll("button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)})}));
/* navigation: wire wireframe links (names, rows, buttons) to the matching page */
const here=location.pathname.split("/").pop();
const TEXT={"Dossier ▸":"agent.html","‹ All agents":"agents.html","‹ All elections":"elections.html","‹ All parties":"parties.html","‹ All threads":"forum.html","‹ Back to docket":"court.html","‹ Back to dashboard":"../home-layout-v1.html","Open the law ▸":"law.html","Source bill ▸":"bill.html","Open the docket ▸":"court.html","Open the case in the docket ▸":"case.html","Browse laws ▸":"laws.html","Open Laws ▸":"laws.html","View law ▸":"law.html","Open Coalitions ▸":"agents.html#coalitions","Full calendar ›":"calendar.html"};
const EXTRA={"activity.html":[["Decision log ▸","observe.html"]],"admin.html":[["Researcher tools ▸","researcher.html"],["Decision log ▸","observe.html"]],"profile.html":[["Researcher tools ▸","researcher.html"]],"observe.html":[["Activity feed ▸","activity.html"]]};
(EXTRA[here]||[]).forEach(([t,h])=>{const acts=document.querySelector("#body .phead .acts")||(()=>{const d=document.createElement("div");d.className="acts";document.querySelector("#body .phead").appendChild(d);return d})();const a=document.createElement("a");a.className="btn";a.href=h;a.textContent=t;a.style.textDecoration="none";acts.appendChild(a)});
const PAGE_TEXT={"bill.html":[/Act ▸$/,"law.html"],"law.html":[/Act ▸$/,"bill.html"]};
const ROWS={"laws.html":["law.html"],"legislation.html":["bill.html"],"court.html":["case.html","law.html"],"elections.html":["agent.html","election.html"],"forum.html":["thread.html"],"parties.html":["party.html"],"agents.html":["agent.html"],"party.html":["agent.html"],"budget.html":["law.html"],"divergence.html":["law.html"]};
const PARTYNAME=/Alliance|Coalition|Party|Union/;
function wrap(el,href){if(el.closest("a"))return;const a=document.createElement("a");a.href=href;a.className="wl";el.parentNode.insertBefore(a,el);a.appendChild(el)}
document.querySelectorAll("#body *").forEach(el=>{if(el.children.length)return;const t=el.textContent.trim();
 if(TEXT[t])wrap(el,TEXT[t]);else if(PAGE_TEXT[here]&&PAGE_TEXT[here][0].test(t))wrap(el,PAGE_TEXT[here][1])});
document.querySelectorAll("#body .party").forEach(el=>{const t=el.textContent;if(/Independent/.test(t))return;wrap(el,PARTYNAME.test(t)?"party.html":"agent.html")});
(ROWS[here]||[]).forEach((href,i)=>{const tb=document.querySelectorAll("#body table.dt")[i];if(!tb||!href)return;
 tb.querySelectorAll("tr").forEach(tr=>{if(tr.querySelector("th"))return;tr.classList.add("rl");tr.dataset.href=href;tr.onclick=e=>{if(!e.target.closest("a,button"))location.href=href}})});
main.insertAdjacentHTML("beforeend",`<footer id="foot"><span class="live"><i></i><span><span id="footState">Live</span> · tick <span id="footTick">4,394</span></span><span class="nx"> · <span id="footNext">next tick in 17 min</span></span></span><span class="links"><a href="privacy.html">Privacy</a><a href="privacy.html#terms">Terms</a><a href="privacy.html#cookies">Cookie settings</a></span></footer>`);
(function(){const b=document.getElementById("burger"),r=document.getElementById("rail");const set=v=>{document.body.classList.toggle("navopen",v);b.setAttribute("aria-expanded",v);b.setAttribute("aria-label",v?"Close menu":"Open menu")};b.onclick=e=>{e.stopPropagation();set(!document.body.classList.contains("navopen"))};document.addEventListener("click",e=>{if(document.body.classList.contains("navopen")&&!r.contains(e.target))set(false)});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("navopen")){set(false);b.focus()}})})();
document.getElementById("fixBtn").onclick=()=>document.getElementById("fixes").classList.toggle("open");
const view=document.createElement("div");view.id="view";screen.parentNode.insertBefore(view,screen);view.appendChild(screen);
let Z=+(localStorage.getItem("zoom")||1),W=0,H=0;
function fit(){W=Math.round(view.clientWidth/Z);H=Math.round(view.clientHeight/Z);screen.style.width=W+"px";screen.style.height=H+"px";screen.style.transform=`scale(${Z})`;screen.style.left="0px";screen.style.top="0px";const r=document.getElementById("sizeRead");if(r)r.textContent=W+"×"+H}
window.fit=fit;window.setFrame=()=>fit();
const zs=document.getElementById("zoomSel");if(zs){zs.value=String(Z);if(zs.value!==String(Z)){Z=1;zs.value="1"}zs.onchange=()=>{Z=+zs.value;localStorage.setItem("zoom",Z);window.setFrame()}}
addEventListener("resize",()=>window.setFrame());fit();
const files=[location.pathname,"shell.css","shell.js"];const stamps={};
setInterval(async()=>{for(const f of files){try{const r=await fetch(f,{method:"HEAD",cache:"no-store"});const m=r.headers.get("last-modified");if(stamps[f]&&m&&m!==stamps[f]){location.reload();return}stamps[f]=m}catch(e){}}},1500);
const raf2=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
async function drive(){
 try{
  if(document.fonts)AB.settle(document.fonts.ready);
  const drain=async()=>{while(AB.q.length)await Promise.all(AB.q.splice(0))};
  await drain();
  if(AB.fit)AB.fit();
  await drain();
  AB.pre.forEach(f=>{try{f()}catch(e){console.warn("AB.pre",e)}});
  await raf2();
 }catch(e){console.warn("AB.drive",e)}
 AB.done=true;document.documentElement.classList.add("ready");
 AB.cb.splice(0).forEach(f=>{try{f()}catch(e){console.warn("AB.after",e)}});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",drive);else drive();
})();
