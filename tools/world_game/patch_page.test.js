"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("./patch_page.js");
const PAGE=['<!doctype html><html><body>','<script src="city-growth.js"></script>',
 '<script>if(/[?&](sim3d|game)=on\\b/.test(location.search)&&!/[?&]layers=on\\b/.test(location.search)){document.write(\'<script src="city-api.js"><\\/script>\');}</script>',
 P.BEFORE,'<script src="city-stage.js"></script>',
 '<script>document.addEventListener("DOMContentLoaded",function(){var on=/[?&]game=on\\b/.test(location.search),u=new URLSearchParams(location.search);'+P.OLD_LAUNCH+'});</script>',
 '<script src="visual/visual.js"></script>','</body></html>',''].join("\n");
test("applies the three edits: world loader and lots loader before city-dpr, launch link sets world=on",()=>{
 const r=P.patch(PAGE);assert.equal(r.error,null);
 const L=r.html.split("\n"),d=L.indexOf(P.BEFORE),w=L.indexOf(P.WORLD),l=L.indexOf(P.LOTS);
 assert.ok(w>=0&&l>w&&d>l&&d===l+1,"order world, lots, city-dpr");
 assert.ok(r.html.includes(P.NEW_LAUNCH)&&!r.html.includes(P.OLD_LAUNCH));assert.equal(r.changes.length,2);});
test("nothing else in the page changes: removing the edits restores the original byte for byte",()=>{
 const r=P.patch(PAGE),back=r.html.replace(P.WORLD+"\n","").replace(P.LOTS+"\n","").replace(P.NEW_LAUNCH,P.OLD_LAUNCH);assert.equal(back,PAGE);});
test("running it twice changes nothing the second time",()=>{
 const a=P.patch(PAGE),b=P.patch(a.html);assert.equal(b.error,null);assert.equal(b.changes.length,0);assert.equal(b.html,a.html);});
test("a missing or duplicated anchor refuses to write",()=>{
 const m=P.patch(PAGE.replace(P.BEFORE,"")),d=P.patch(PAGE+P.BEFORE+"\n"),k=P.patch(PAGE.replace(P.OLD_LAUNCH,"x"));
 assert.ok(m.error&&m.html===PAGE.replace(P.BEFORE,""),"missing city-dpr anchor");assert.ok(d.error,"duplicate anchor");assert.ok(k.error,"missing launch anchor");});
test("Windows line endings are kept",()=>{
 const crlf=PAGE.replace(/\n/g,"\r\n"),r=P.patch(crlf);assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.html),"a bare LF was introduced");
 assert.ok(r.html.includes(P.WORLD+"\r\n"+P.LOTS+"\r\n"+P.BEFORE));});
test("the inserted loader text matches what layer.js expects and loads nothing from another site",()=>{
 assert.ok(P.LOTS.indexOf("world/lots/sim.js")<P.LOTS.indexOf("world/lots/layer.js"));assert.ok(P.LOTS.includes("LotsLayer.install(window)"));
 assert.ok(!/src="https?:/.test(P.WORLD+P.LOTS));assert.ok(P.WORLD.includes("world/boot.js")&&P.WORLD.indexOf("cityapi.js")<P.WORLD.indexOf("boot.js"));});
