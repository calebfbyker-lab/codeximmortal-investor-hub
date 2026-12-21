"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),P=require("./patch_landing.js");
const FIX='x</title>\n</head><body>\n<div class="titleblock">\n<div class="notice">n</div>\n</div>\n<main>\np\n</main>\n</body></html>\n';
test("the launch row is inserted inside the titleblock, before main, exactly once",()=>{
 const r=P.patch(FIX);
 assert.equal(r.error,null);
 assert.match(r.html,/id="launch-row"/);
 assert.equal(r.html.indexOf('href="?game=on"')<r.html.indexOf("<main>"),true,"the steward button sits above the fold");
 assert.equal(r.html.indexOf('href="live.html"')>0,true,"the live world link exists");
 assert.equal(r.html.split("</div>\n<main>").length-1,1,"the anchor is preserved");
 assert.equal(r.html.indexOf("</main>"),r.html.lastIndexOf("</main>"));} );
test("patching twice changes nothing the second time",()=>{
 const once=P.patch(FIX);const twice=P.patch(once.html);
 assert.equal(twice.changes.length,0);assert.equal(twice.html,once.html);});
test("a page without the anchor is refused, not mangled",()=>{
 const r=P.patch("<html><body><p>no titleblock</p></body></html>\n");
 assert.equal(r.error!==null,true);assert.equal(r.html,"<html><body><p>no titleblock</p></body></html>\n");});
test("crlf pages are handled",()=>{
 const r=P.patch(FIX.replace(/\n/g,"\r\n"));
 assert.equal(r.error,null);assert.match(r.html,/id="launch-row"/);
 assert.equal(r.html.split("</div>\r\n<main>").length-1,1);});
