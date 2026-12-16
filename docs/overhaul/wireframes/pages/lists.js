// Owner rule 2026-12-14: a list never scrolls. It shows the rows that fit and pages the rest.
// Live feeds (.c.feed) never page: new rows enter on top and the oldest fall off the bottom.
// Panels that are not lists are never squeezed; when a page has more than fits, only the page body scrolls.
(function(){
const st=document.createElement("style");
st.textContent=".pager span{cursor:pointer}.pager span.gap{border:0;cursor:default;min-width:14px}.pager span.dis{opacity:.4;cursor:default}.pv{display:inline-block;min-width:4ch;text-align:right;font-variant-numeric:tabular-nums;margin-right:.5ch}";
document.head.appendChild(st);

document.querySelectorAll("span.mv").forEach(m=>{const t=m.previousSibling;if(t&&t.nodeType===3&&t.textContent.trim()){const s=document.createElement("span");s.className="pv";s.textContent=t.textContent.replace(/ /g," ").trim();t.replaceWith(s)}});

const MIN_ITEMS=5,MIN_SHOWN=3;
const body=document.getElementById("body");if(!body)return;
const AB=window.AB;
const settled=()=>!AB||AB.done;
const shown=r=>r.style.display!=="none";
// Binary searches over a monotone test, so a long list costs a few reflows instead of one per row.
// firstOk: smallest k in [lo,hi] with ok(k) (false below, true above), hi when none. lastOk: largest k with ok(k) (true below, false above), lo when none.
function firstOk(lo,hi,ok){while(lo<hi){const m=(lo+hi)>>1;if(ok(m))hi=m;else lo=m+1}return lo}
function lastOk(lo,hi,ok){while(lo<hi){const m=(lo+hi+1)>>1;if(ok(m))lo=m;else hi=m-1}return lo}
const over=c=>c.scrollHeight>c.clientHeight+1;
const need=(p,c)=>[...p.children].reduce((t,k)=>t+(k===c?c.scrollHeight:k.offsetHeight),0)+2;

function itemsOf(c){
  const tables=[...c.querySelectorAll("table.dt")].filter(t=>t.tBodies[0]);
  if(tables.length){const t=tables.sort((a,b)=>b.tBodies[0].rows.length-a.tBodies[0].rows.length)[0];return [...t.tBodies[0].rows].filter(r=>!r.querySelector("th"))}
  let best=[];
  [c,...c.querySelectorAll("*")].forEach(el=>{const kids=[...el.children].filter(k=>!k.classList.contains("pager"));if(kids.length<MIN_ITEMS)return;const k0=kids[0];const same=kids.filter(k=>k.tagName===k0.tagName&&k.classList[0]===k0.classList[0]);if(same.length<MIN_ITEMS||el.closest(".steps,.facts,.chips,.tabs,svg"))return;const tops=same.filter(k=>k.offsetParent).map(k=>k.getBoundingClientRect().top);if(tops.some((t,i)=>i&&t<=tops[i-1]))return;if(same.length>best.length)best=same});
  return best;
}
let L=[];
function scan(){
  L=L.filter(l=>l.c.isConnected&&l.items[0].isConnected);
  body.querySelectorAll(".p .c").forEach(c=>{
    if(L.some(l=>l.c===c))return;
    if(c.closest("[data-nolist]"))return;
    const items=itemsOf(c);if(items.length<MIN_ITEMS)return;
    const pager=c.querySelector(".pager");let total=items.length;
    if(pager){const m=pager.textContent.match(/of\s+([\d,]+)/);if(m)total=Math.max(total,parseInt(m[1].replace(/,/g,""),10))}
    L.push({feed:c.classList.contains("feed"),p:c.closest(".p"),c,items,total,pager,orig:pager?pager.innerHTML:null,size:items.length,page:1});
  });
}
function ensurePager(l){
  if(!l.pager){l.pager=document.createElement("div");l.pager.className="pager";l.pager.style.marginTop="auto";l.c.appendChild(l.pager);l.created=true}
  l.pager.innerHTML='<span class="count">0</span><span>‹</span><span class="on">1</span><span>›</span>';
  l.pager.onclick=e=>{e.stopPropagation();const t=e.target.closest("span[data-p]");if(!t||t.classList.contains("dis")||t.classList.contains("on"))return;l.page=+t.dataset.p;render(l)};
}
function reset(l){
  l.items.forEach(r=>r.style.display="");
  if(l.created){l.pager.remove();l.pager=null;l.created=false}
  if(l.pager&&l.orig!==null){l.pager.innerHTML=l.orig;l.pager.onclick=null;l.pager.style.display=""}
}
function render(l){
  const n=l.items.length,s=l.size,localPages=Math.ceil(n/s),lp=(l.page-1)%localPages,a=lp*s;
  l.items.forEach((r,i)=>r.style.display=(i>=a&&i<a+s)?"":"none");
  const end=Math.min(a+s,n);
  const cut=k=>{for(let i=a+1;i<end;i++)l.items[i].style.display=i<k?"":"none"};
  cut(lastOk(a+1,end,k=>{cut(k);return !over(l.c)}));
  const pages=Math.ceil(l.total/s),p=l.page,from=(p-1)*s+1,to=Math.min(p*s,l.total);
  const nums=[...new Set([1,p-1,p,p+1,pages].filter(x=>x>=1&&x<=pages))].sort((x,y)=>x-y);
  let h=`<span class="count">${from.toLocaleString()}–${to.toLocaleString()} of ${l.total.toLocaleString()}</span><span data-p="${p-1}" class="${p===1?"dis":""}">‹</span>`;
  nums.forEach((x,i)=>{if(i&&x-nums[i-1]>1)h+='<span class="gap">…</span>';h+=`<span data-p="${x}" class="${x===p?"on":""}">${x.toLocaleString()}</span>`});
  h+=`<span data-p="${p+1}" class="${p===pages?"dis":""}">›</span>`;
  l.pager.innerHTML=h;
}
function run(){
  L.forEach(reset);scan();
  const kids=[...body.children];
  kids.forEach(k=>{k.style.flex="0 0 auto";k.style.minHeight=""});
  body.querySelectorAll(".p").forEach(p=>p.style.minHeight="");
  const live=L.filter(l=>l.p.offsetParent);
  // A list panel in a grid row must be bounded by that row, or it grows past it and sits under the next row (bill page Votes, 2026-12-15).
  live.forEach(l=>{if(l.p.parentElement&&getComputedStyle(l.p.parentElement).display==="grid")l.p.style.alignSelf="stretch"});
  // 1. Smallest honest layout: every list at MIN_SHOWN rows with a pager, every other panel at full content.
  live.forEach(l=>{if(l.feed){if(l.pager)l.pager.style.display="none"}else ensurePager(l);const k=Math.min(MIN_SHOWN,l.items.length);l.items.forEach((r,i)=>r.style.display=i<k?"":"none")});
  body.querySelectorAll(".p").forEach(p=>{const c=p.querySelector(".c");if(c&&p.offsetParent)p.style.minHeight=need(p,c)+"px"});
  const floor=body.scrollHeight;
  kids.forEach(k=>{if(live.some(l=>k.contains(l.p))){k.style.minHeight=k.offsetHeight+"px";k.style.flex="1 1 0"}});
  // 2. Give the lists every row that fits: inside their panel, and without making the body scroll more than it must.
  live.forEach(l=>l.items.forEach(r=>r.style.display=""));
  live.forEach(l=>{const n=l.items.length;const show=k=>l.items.forEach((r,i)=>r.style.display=i<k?"":"none");show(lastOk(Math.min(MIN_SHOWN,n),n,k=>{show(k);return !over(l.c)}))});
  const target=Math.max(body.clientHeight,floor);
  const cnt=live.map(l=>l.items.filter(shown).length),steps=[];
  for(let g=500;g--;){let b=-1;cnt.forEach((v,i)=>{if(v>MIN_SHOWN&&(b<0||v>cnt[b]))b=i});if(b<0)break;cnt[b]--;steps.push(b)}
  const base=live.map(l=>l.items.filter(shown).length);
  const apply=k=>{const c=base.slice();for(let i=0;i<k;i++)c[steps[i]]--;live.forEach((l,j)=>l.items.forEach((r,i)=>{if(i<base[j])r.style.display=i<c[j]?"":"none"}))};
  const cut=firstOk(0,steps.length,k=>{apply(k);return body.scrollHeight<=target+1});
  apply(cut);
  // 3. A pager only where rows are hidden or the full list is longer than what the page holds.
  live.forEach(l=>{
    if(l.feed)return;
    const v=l.items.filter(shown).length;
    if(v===l.items.length){
      if(l.created&&l.total===l.items.length){l.pager.remove();l.pager=null;l.created=false;return}
      if(!l.created&&l.pager){l.pager.innerHTML=l.orig;l.pager.onclick=null;return}
    }
    l.size=Math.max(1,v);l.page=1;render(l);
  });
}
let busy=false;
function layoutAll(){if(busy)return;busy=true;try{run()}catch(e){console.error("lists.js",e)}finally{busy=false}}
let lastW=-1,lastH=-1,rt;
const size=()=>{lastW=Math.round(body.clientWidth);lastH=Math.round(body.clientHeight)};
const refit=()=>{L.forEach(reset);L=[];layoutAll();size()};
const later=()=>{clearTimeout(rt);rt=setTimeout(()=>{layoutAll();size()},100)};
new ResizeObserver(()=>{if(!settled())return;const w=Math.round(body.clientWidth),h=Math.round(body.clientHeight);if(w===lastW&&h===lastH)return;later()}).observe(body);
body.addEventListener("click",e=>{if(e.target.closest(".pager"))return;setTimeout(layoutAll,30)});
window.fitLists=layoutAll;
window.refitLists=()=>{if(settled())refit()};
if(window.setFrame){const sf=window.setFrame;window.setFrame=(w,h)=>{sf(w,h);if(settled())later()}}
if(AB)AB.fit=refit;
else{window.addEventListener("load",()=>setTimeout(layoutAll,0));if(document.fonts)document.fonts.ready.then(()=>setTimeout(layoutAll,0));setTimeout(layoutAll,300)}
})();
