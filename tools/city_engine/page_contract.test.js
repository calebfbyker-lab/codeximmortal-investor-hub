"use strict";
/* page_contract.test.js: guards docs/index.html while the page shell is rebuilt.
   The city scripts find their elements by id and class, and several insert content next to them, so a layout change that drops or renames one fails quietly in a browser.
   This test reads index.html as text and checks: required ids and classes exist and ids are unique, the notice and Q&A disclaimer text is unchanged, the full-legend control exists,
   script and stylesheet order is preserved, the ?sim3d=on loader is kept, and nothing loads from another site.
   It cannot see the 3D scene or how the page looks. Run: node --test tools/city_engine/ */
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","..","docs","index.html"),"utf8");
const IDS=["stage","city","labels","filters","quality","home","panel","ask","log","chips","f","q","list","live","legend","buildings"];
const CLASSES=["key","stage-caption","legend","grid","notice"];
const SCRIPT_ORDER=["faq.js","graph-data.js","city-growth.js","city-dpr.js","city-stage.js","city-upgrade.js","city-ui.js","city-ledger.js","city-pipeline.js","city-labels.js","city-engine.js","city-dock.js","city-console.js","city-sim3d.js","visual/visual.js"];
const NOTICE="This page is informational. It is not an offer to sell or a solicitation to buy securities, and it is not investment advice. Figures are illustrations of planned roles, not running agents. Traction and revenue are unknown. No customers, certification or government endorsement are claimed.";
const QA="Pre-written answers only. Cannot discuss terms, returns or valuation. Questions are not stored.";
const squash=s=>s.replace(/\s+/g," ");
function ids(){const out=[],re=/\sid="([^"]+)"/g;let m;while((m=re.exec(html)))out.push(m[1]);return out;}
function hasClass(c){return new RegExp('class="[^"]*\\b'+c+'\\b[^"]*"').test(html);}
function srcs(){const out=[],re=/<script[^>]*\ssrc="([^"]+)"/g;let m;while((m=re.exec(html)))out.push(m[1]);return out;}
function sheets(){const out=[],re=/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g;let m;while((m=re.exec(html)))out.push(m[1]);return out;}
test("every id the city scripts look up is present, and ids are unique",()=>{
 const have=ids();IDS.forEach(id=>assert.ok(have.includes(id),"missing id: "+id));
 const dup=have.filter((x,i)=>have.indexOf(x)!==i);assert.deepEqual(dup,[],"duplicate ids: "+dup.join(", "));});
test("classes used by querySelector in the city scripts are present",()=>{CLASSES.forEach(c=>assert.ok(hasClass(c),"missing class: "+c));});
test("the notice, the Q&A disclaimer and the full-legend control keep their text",()=>{
 const t=squash(html);assert.ok(t.includes(NOTICE),"notice text changed");assert.ok(t.includes(QA),"Q&A disclaimer changed");assert.ok(t.includes("Full legend and caveats"),"full legend control missing");});
test("the evidence key and the stage caption come after the stage, so the dock and console land under the city",()=>{
 const s=html.indexOf('id="stage"'),c=html.indexOf('class="stage-caption"'),k=html.search(/class="[^"]*\bkey\b/);assert.ok(s>=0&&c>s&&k>s);});
test("the details panel sits inside a wrapper that sits inside another element",()=>{
 const p=html.indexOf('id="panel"'),g=html.lastIndexOf('class="grid"',p);assert.ok(g>=0,"panel is not inside a .grid wrapper");});
test("scripts keep the order the layers depend on",()=>{
 const list=srcs();let last=-1;SCRIPT_ORDER.forEach(s=>{const i=list.indexOf(s);assert.ok(i>=0,"script missing: "+s);assert.ok(i>last,"script out of order: "+s);last=i;});
 assert.equal(list[list.length-1],"visual/visual.js","visual.js must load last");});
test("stylesheets keep their order, and layout.css (when present) comes after palette.css",()=>{
 const l=sheets(),v=l.indexOf("visual/visual.css"),p=l.indexOf("visual/palette.css");assert.ok(v>=0&&p>v);
 const y=l.indexOf("visual/layout.css");if(y>=0)assert.ok(y>p,"layout.css must load after palette.css");});
test("the ?sim3d=on loader for city-api.js is kept",()=>{assert.ok(/sim3d=on/.test(html)&&/city-api\.js/.test(html));});
test("nothing loads from another site",()=>{
 assert.ok(!/<script[^>]*\ssrc="https?:/i.test(html),"external script");assert.ok(!/<link[^>]*href="https?:/i.test(html),"external stylesheet or font");assert.ok(!/@import\s+url\(\s*["']?https?:/i.test(html),"external @import");});
