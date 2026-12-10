"use strict";
const test=require("node:test"),assert=require("node:assert");
const P=require("./patch_ui.js");
const LOTS="<script>if(/[?&]game=on\\b/.test(location.search)){document.write('<script src=\"world/lots/sim.js\"><\\/script>');document.write('<script src=\"world/lots/layer.js\"><\\/script>');document.write('<script>try{window.LotsLayer&&LotsLayer.install(window);}catch(e){}<\\/script>');}</script>";
const PAGE=["<html><body>","<div id=\"stage\"></div>",LOTS,"<script src=\"city-dpr.js\"></script>","</body></html>"].join("\n");
test("the UI loader goes in directly after the Lots loader and nowhere else",()=>{
 const r=P.patch(PAGE);assert.equal(r.error,null);assert.equal(r.changed,true);const L=r.html.split("\n");
 assert.equal(L[L.indexOf(LOTS)+1],P.UI);assert.equal(L.length,PAGE.split("\n").length+1);assert.equal(r.html.split("world/lots/ui/tokens.css").length-1,1);});
test("running it twice changes nothing the second time",()=>{const a=P.patch(PAGE),b=P.patch(a.html);assert.equal(b.changed,false);assert.equal(b.html,a.html);assert.equal(b.error,null);});
test("Windows line endings are kept",()=>{const crlf=PAGE.replace(/\n/g,"\r\n"),r=P.patch(crlf);assert.equal(r.error,null);assert.ok(!/[^\r]\n/.test(r.html),"a bare LF was introduced");assert.ok(r.html.includes(LOTS+"\r\n"+P.UI+"\r\n"));});
test("a missing or duplicated Lots loader line is refused with a clear message",()=>{
 const none=P.patch("<html><body></body></html>");assert.ok(none.error&&/not found/.test(none.error));assert.equal(none.changed,false);
 const dup=P.patch(PAGE.replace("</body>",LOTS+"\n</body>"));assert.ok(dup.error&&/more than once/.test(dup.error));});
test("the loader order is styles, core, icons, hud, then mount, only for ?game=on, and loads nothing from another site",()=>{
 const u=P.UI;assert.ok(u.indexOf("tokens.css")<u.indexOf('"ui-core","icons","hud"'));assert.ok(u.indexOf('"ui-core","icons","hud"')<u.indexOf("LotsHud.mount(window)"));
 assert.ok(/game=on/.test(u));assert.ok(!/https?:|\/\/[a-z]/i.test(u.replace(/<\\\/script>/g,"")),"no external hosts");assert.ok(!/eval\(|fetch\(|XMLHttpRequest/.test(u));});
