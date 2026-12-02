/* city-pipeline.js: lists concept items and shows a stage only when city-events.json records a merged pull request for it.
   Reads city-pipeline.json and city-events.json. Never edits city.js. No eval, no innerHTML.
   Nothing here is a product, a customer, a forecast or revenue. */
(function(){
"use strict";
if(!window.fetch)return;
function get(u){return fetch(u,{cache:"no-store"}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
function el(t,txt,id){var e=document.createElement(t);if(txt)e.textContent=txt;if(id)e.id=id;return e;}
function build(pipe,events){
 if(!pipe||!pipe.items||document.getElementById("cx-pipeline"))return;
 var anchor=document.getElementById("cx-convo")||document.getElementById("panel");
 var host=anchor&&anchor.parentNode;if(!host)return;
 var rec={};
 if(Array.isArray(events)){events.forEach(function(e){
  if(e&&e.id&&e.pr&&pipe.stages.indexOf(e.stage)>0){var cur=rec[e.id]?pipe.stages.indexOf(rec[e.id].stage):0;if(pipe.stages.indexOf(e.stage)>cur)rec[e.id]=e;}});}
 var st=el("style","#cx-pipeline{margin:16px 0;padding:12px;background:#10172a;border:1px solid #2a3552;border-radius:10px}#cx-pipeline h2{margin:0 0 4px;font-size:18px}#cx-pipeline p{margin:4px 0;color:#a3aec6;font-size:13px}#cx-pipeline ul{list-style:none;margin:8px 0 0;padding:0}#cx-pipeline li{padding:6px 0;border-bottom:1px solid #1d2742;font-size:14px}#cx-pipeline small{display:block;color:#a3aec6}");
 document.head.appendChild(st);
 var box=el("section",null,"cx-pipeline");box.setAttribute("aria-label","Concept to product pipeline");
 box.appendChild(el("h2","Concept to product pipeline (concepts, not recorded work)"));
 box.appendChild(el("p",pipe.note));
 box.appendChild(el("p","Stages: "+pipe.stages.join(" > ")+". Each step above concept needs a merged pull request that a human reviewed."));
 var ul=el("ul");
 pipe.items.forEach(function(it){
  var r=rec[it.id],stage=r?r.stage:"concept",li=el("li",it.id+"  "+it.name+"  [stage: "+stage+"]");
  li.appendChild(el("small",it.role));
  li.appendChild(el("small","Document status: "+it.doc_status));
  if(r){var a=el("a","recorded pull request");a.href=String(r.pr);a.rel="noopener";li.appendChild(a);}
  else li.appendChild(el("small","No recorded build for this item."));
  ul.appendChild(li);});
 box.appendChild(ul);
 host.parentNode.insertBefore(box,host.nextSibling||host);
 window.__pipeline={items:pipe.items.length,recorded:Object.keys(rec).length};
}
function go(){Promise.all([get("city-pipeline.json"),get("city-events.json")]).then(function(v){
 var ev=v[1];if(ev&&!Array.isArray(ev)&&Array.isArray(ev.events))ev=ev.events;build(v[0],ev);});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
})();
