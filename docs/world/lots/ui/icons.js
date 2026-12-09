/* world/lots/ui/icons.js: the Lots icon family. One style: 24 px grid, 2 px stroke, rounded caps and joins, currentColor (spec: design/GAME-UI-SPEC.md section 4).
   Each icon is a single SVG path string. LotsIcons.svg(doc, name, size) builds an inline <svg> element; forAct, forNeed, forSoc and forObj map game ids to icon names.
   No network, eval or storage. */
(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.LotsIcons=api;})(typeof self!=="undefined"?self:this,function(){
"use strict";
var NS="http://www.w3.org/2000/svg";
var PATHS={
 pause:"M8 5v14M16 5v14",play:"M7 4l13 8-13 8z",fast:"M4 5l8 7-8 7zM12 5l8 7-8 7z",faster:"M3 5l6 7-6 7zM9 5l6 7-6 7zM15 5l6 7-6 7z",
 build:"M5 19l7-7M11 4l9 9-3 3-9-9z",home:"M4 11l8-7 8 7M6 10v10h12V10",follow:"M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 2v4M12 18v4M2 12h4M18 12h4",
 crown:"M4 18h16M4 18L3 8l5 4 4-6 4 6 5-4-1 10",cash:"M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v10M9 10c0-1.5 6-1.500 6 0s-6 2-6 4 6 1.500 6 0",
 close:"M6 6l12 12M18 6L6 18",more:"M5 12h.01M12 12h.01M19 12h.01",details:"M5 7h14M5 12h14M5 17h9",
 settings:"M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100",
 hunger:"M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 2-2 6 0 8v10",energy:"M13 2L5 14h6l-1 8 8-12h-6z",
 social:"M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M17 10a2.500 2.500 0 1 0 0-5M17 15c2.500 0 4 1.500 4 4",
 fun:"M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z",hygiene:"M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11z",
 bladder:"M8 4h8M9 4v5a3 3 0 0 0 6 0V4M12 12v8M9 20h6",
 sleep:"M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z",nap:"M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500zM14 3h4l-4 4h4",
 shower:"M4 6h10a4 4 0 0 1 4 4M8 12v2M12 12v3M16 12v2M6 15v3M10 17v3M14 17v3",toilet:"M6 4h12v6a6 6 0 0 1-12 0zM9 20h6",
 tv:"M4 6h16v11H4zM9 21h6M12 17v4",game:"M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5 2l-1-1H8l-1 1a3 3 0 0 1-5-2v-1a4 4 0 0 1 4-4zM8 12v3M6.500 13.500h3M16 13h.01M18 14.500h.01",
 logic:"M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.500c.7.7 1 1.500 1 2.500h6c0-1 .3-1.800 1-2.500A6 6 0 0 0 12 3z",
 paint:"M12 3a9 9 0 1 0 0 18c1.500 0 2-1 1.500-2s0-2.500 1.500-2.500H17a4 4 0 0 0 4-4C21 6.500 17 3 12 3zM8 11h.01M12 7.500h.01M16 11h.01",
 workout:"M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12",read:"M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 7h7",
 relax:"M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2",
 cafe:"M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 5h-2M8 3v2M12 3v2",work:"M4 8h16v11H4zM9 8V5h6v3M4 13h16",
 chat:"M4 5h16v11H9l-5 4z",joke:"M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M8.500 14c1 1.500 2 2 3.500 2s2.500-.5 3.500-2M9 9.500h.01M15 9.500h.01",
 compliment:"M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2",
 hug:"M12 20C5 15 3 11 4.500 8a4.500 4.500 0 0 1 7.500-1 4.500 4.500 0 0 1 7.500 1c1.500 3-.5 7-7.500 12z",
 flirt:"M12 20C5 15 3 11 4.500 8a4.500 4.500 0 0 1 7.500-1 4.500 4.500 0 0 1 7.500 1c1.500 3-.5 7-7.500 12zM19 2v4M17 4h4",
 freewill:"M3 12a5 5 0 0 1 5-5h8a5 5 0 0 1 0 10H8a5 5 0 0 1-5-5zM16 12h.01",
 bed:"M3 18V7M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6",fridge:"M7 3h10v18H7zM7 11h10M10 6v2M10 14v3",
 computer:"M4 5h16v10H4zM2 19h20M9 19l1-4h4l1 4",easel:"M5 21l5-18M19 21L14 3M7 12h10M9 7h6",
 bookshelf:"M5 3h14v18H5zM5 9h14M5 15h14M9 5v2M13 5v2M9 11v2",plant:"M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z"};
var ACT={eat:"hunger",sleep:"sleep",nap:"nap",shower:"shower",toilet:"toilet",tv:"tv",game:"game",logic:"logic",paint:"paint",workout:"workout",read:"read",relax:"relax",cafe:"cafe",work:"work"};
var OBJ={bed:"bed",fridge:"fridge",tv:"tv",shower:"shower",toilet:"toilet",computer:"computer",easel:"easel",treadmill:"workout",bookshelf:"bookshelf",couch:"relax",plant:"plant"};
function names(){return Object.keys(PATHS);}
function forAct(a){return ACT[a]||"more";}
function forNeed(k){return PATHS[k]?k:"more";}
function forSoc(k){return PATHS[k]?k:"chat";}
function forObj(t){return OBJ[t]||"build";}
function svg(doc,name,size){var p=PATHS[name]||PATHS.more,s=size||24,mk=typeof doc.createElementNS==="function"?function(t){return doc.createElementNS(NS,t);}:function(t){return doc.createElement(t);},
 e=mk("svg"),path=mk("path");e.setAttribute("viewBox","0 0 24 24");e.setAttribute("width",String(s));e.setAttribute("height",String(s));e.setAttribute("fill","none");
 e.setAttribute("stroke","currentColor");e.setAttribute("stroke-width","2");e.setAttribute("stroke-linecap","round");e.setAttribute("stroke-linejoin","round");e.setAttribute("aria-hidden","true");
 path.setAttribute("d",p);e.appendChild(path);return e;}
return {PATHS:PATHS,names:names,forAct:forAct,forNeed:forNeed,forSoc:forSoc,forObj:forObj,svg:svg};
});
