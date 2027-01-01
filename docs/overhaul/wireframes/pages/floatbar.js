// Owner request 2026-12-15: wireframe controls float in a compact bar that can be dragged anywhere, so the page itself fills the whole window.
(function(){
const bar=document.getElementById("bar");if(!bar)return;
const st=document.createElement("style");
st.textContent=`#view{top:0!important}
#bar{position:fixed!important;z-index:2000;height:auto!important;min-height:30px;padding:3px 8px 3px 0!important;gap:5px!important;border:1px solid #E6C48E!important;background:rgba(20,21,24,.94)!important;box-shadow:0 4px 18px rgba(0,0,0,.55);opacity:.45;transition:opacity .12s;max-width:calc(100vw - 16px);flex-wrap:nowrap;overflow:hidden}
#bar:hover,#bar.drag,#bar.pin{opacity:1}
#bar b{font:600 12px system-ui!important;margin-right:4px!important}
#bar button,#bar a.btn{padding:2px 7px!important;min-height:24px}
#bar .key{margin-left:2px!important;gap:4px!important}#bar .key i{width:10px!important;height:10px!important;margin:0!important;vertical-align:-1px}#bar .key span{cursor:help;padding:2px}
#bar .fgrip{align-self:stretch;display:flex;align-items:center;padding:0 6px;cursor:grab;color:#E6C48E;border-right:1px solid #3A3D44;font:14px system-ui;user-select:none}
#bar.drag .fgrip{cursor:grabbing}
#bar .fmin{background:none!important;border:0!important;color:#CDD0D6!important;padding:0 4px!important;font:14px system-ui!important}
#bar.min>*:not(.fgrip):not(b):not(.fmin){display:none!important}
#fixes{position:fixed!important;z-index:2001}`;
document.head.appendChild(st);
if(window.setFrame)window.setFrame();
const g=document.createElement("span");g.className="fgrip";g.textContent="⠿";g.title="Drag to move";bar.prepend(g);
const m=document.createElement("button");m.className="fmin";m.title="Shrink or expand the bar";bar.appendChild(m);
const save=()=>localStorage.setItem("barPos",JSON.stringify({x:bar.offsetLeft,y:bar.offsetTop,min:bar.classList.contains("min")}));
const clamp=(x,y)=>[Math.max(4,Math.min(innerWidth-bar.offsetWidth-4,x)),Math.max(4,Math.min(innerHeight-bar.offsetHeight-4,y))];
const place=(x,y)=>{[x,y]=clamp(x,y);bar.style.left=x+"px";bar.style.top=y+"px";bar.style.right="auto";bar.style.bottom="auto";placeFixes()};
const setMin=v=>{bar.classList.toggle("min",v);m.textContent=v?"+":"–"};
const sv=JSON.parse(localStorage.getItem("barPos")||"null");
setMin(!!(sv&&sv.min));
const home=()=>{if(sv)place(sv.x,sv.y);else place((innerWidth-bar.offsetWidth)/2,innerHeight-bar.offsetHeight-6)};home();if(window.AB)AB.pre.push(home);else setTimeout(home,300);
m.onclick=e=>{e.stopPropagation();setMin(!bar.classList.contains("min"));place(bar.offsetLeft,bar.offsetTop);save()};
let dx=0,dy=0;
g.addEventListener("pointerdown",e=>{e.preventDefault();g.setPointerCapture(e.pointerId);dx=e.clientX-bar.offsetLeft;dy=e.clientY-bar.offsetTop;bar.classList.add("drag")});
g.addEventListener("pointermove",e=>{if(bar.classList.contains("drag"))place(e.clientX-dx,e.clientY-dy)});
g.addEventListener("pointerup",()=>{bar.classList.remove("drag");save()});
addEventListener("resize",()=>place(bar.offsetLeft,bar.offsetTop));
function placeFixes(){const f=document.getElementById("fixes");if(!f)return;const r=bar.getBoundingClientRect(),w=f.offsetWidth||440;f.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+"px";f.style.right="auto";if(r.top>innerHeight/2){f.style.top="auto";f.style.bottom=(innerHeight-r.top+4)+"px"}else{f.style.bottom="auto";f.style.top=(r.bottom+4)+"px"}}
const fb=document.getElementById("fixBtn");if(fb)fb.addEventListener("click",()=>{bar.classList.toggle("pin",document.getElementById("fixes").classList.contains("open"));setTimeout(placeFixes,0)});
})();
