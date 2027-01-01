// Owner rule 2026-12-15: every arrow glyph on the site is 18px.
(function(){
const RX=/[▾▸▴◂‹›▲▼◀▶→←↑↓]/;
const st=document.createElement("style");
st.textContent="ag-ar{font-size:18px;line-height:0;vertical-align:-0.1em}.mv{grid-template-columns:18px minmax(2.6em,max-content)!important}";
document.head.appendChild(st);
window.wrapArrows=function(root){
  const w=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
    const p=n.parentElement;if(!p||!RX.test(n.nodeValue))return NodeFilter.FILTER_REJECT;
    if(p.closest("script,style,textarea,input,select,option,ag-ar"))return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT}});
  const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
  nodes.forEach(n=>{const f=document.createDocumentFragment();n.nodeValue.split(/([▾▸▴◂‹›▲▼◀▶→←↑↓])/).forEach(part=>{if(!part)return;if(RX.test(part)&&part.length===1){const s=document.createElement("ag-ar");s.textContent=part;f.appendChild(s)}else f.appendChild(document.createTextNode(part))});n.replaceWith(f)});
};
wrapArrows();
new MutationObserver(ms=>{ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1&&!n.closest("ag-ar"))wrapArrows(n);else if(n.nodeType===3&&n.parentElement&&RX.test(n.nodeValue)&&!n.parentElement.closest("ag-ar,script,style"))wrapArrows(n.parentElement)}))}).observe(document.body,{childList:true,subtree:true});
})();
