/* Guards the default way into the game: the page's "Play the game" link starts the classic city game (?game=on) and never adds ?world=on, which starts the second, v2 renderer. */
"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"../../docs/index.html"),"utf8");
function launchScript(){const i=html.indexOf('a.id="game-launch"');assert.ok(i>0,"launch link script found");return html.slice(Math.max(0,i-500),i);}
test("the Play the game link sets only game=on, and leaving the game clears both flags",()=>{
 const s=launchScript();
 assert.ok(s.includes('u.set("game","on")'),"sets game=on");
 assert.ok(!s.includes('u.set("world"'),"never sets world=on");
 assert.ok(s.includes('u.delete("game");u.delete("world");'),"leaving clears game and world");});
test("game mode still loads the v1 CityAPI, the Lots layer and the HUD, and an explicit ?world=on still reaches the v2 loader",()=>{
 assert.ok(/\(sim3d\|game\)=on/.test(html)&&html.includes('src="city-api.js"'),"v1 CityAPI under game=on");
 assert.ok(html.includes("world/lots/layer.js")&&html.includes("LotsLayer.install(window)"),"Lots layer");
 assert.ok(html.includes("LotsHud.mount(window)"),"HUD");
 assert.ok(html.includes("world/boot.js")&&html.includes("(world|game)=on"),"explicit world=on reaches the v2 preview");});
test("game mode loads the nav and city-link modules before the layer, and installs the city link after the layer",()=>{
 const a=html.indexOf("world/lots/nav.js"),b=html.indexOf("world/lots/city-link.js"),c=html.indexOf("world/lots/layer.js"),d=html.indexOf("LotsLayer.install(window)"),e=html.indexOf("LotsCityLink.install(window)");
 assert.ok(a>0&&b>a&&c>b&&d>c&&e>d,[a,b,c,d,e].join(","));});
test("the network gateway loads only in game mode, after the city link, and installs itself with the page's own flags",()=>{
 const a=html.indexOf("LotsCityLink.install(window)"),b=html.indexOf("world/net/gateway.js"),c=html.indexOf("CodexGateway.install(window)");
 assert.ok(a>0&&b>a&&c>b,[a,b,c].join(","));
 const line=html.slice(html.lastIndexOf("\n<script>if(", b), html.indexOf("</script>", c));
 assert.ok(line.startsWith("\n<script>if(/[?&]game=on"), "inside the game=on block");
 assert.equal((html.match(/world\/net\/gateway\.js/g)||[]).length,1);});

