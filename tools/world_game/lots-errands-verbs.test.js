"use strict";
/* tools/world_game/lots-errands-verbs.test.js: the places of the verb catalog v2 in docs/world/lots/errands.js (VENUE_FOR). errands.js is pure logic and loads with require(). */
const test=require("node:test"),assert=require("node:assert");
const Errands=require("../../docs/world/lots/errands.js");
const V=Errands.VENUE_FOR;
const OLD={campaign:"council",rival:"war",truce:"war",fight:"war",buildLab:"workshop",buildMesh:"workshop",propose:"workshop",sell:"market",buy:"market",barter:"market"};
const NEW=["gather","invest","train","build","renovate","create","ally","trade","compete","report"];
const PLACES=["council","war","workshop","market"];
test("the ten original actions keep their places",()=>{Object.keys(OLD).forEach(k=>assert.strictEqual(V[k],OLD[k],k));});
test("each of the ten verb catalog ids has one of the four city places",()=>{NEW.forEach(k=>{assert.ok(PLACES.includes(V[k]),k+" has "+V[k]);});});
test("the verb ids match the catalog in world/game/verbs.js, when it can be loaded",{skip:!(()=>{try{require("../../docs/world/game/verbs.js");return true;}catch(e){return false;}})()},()=>{
 const Vb=require("../../docs/world/game/verbs.js");assert.deepStrictEqual(Vb.IDS.slice().sort(),NEW.slice().sort());Vb.IDS.forEach(k=>assert.ok(V[k],k));});
test("the places follow the verbs: trading and gathering at the market, building and proposing at the workshop, politics at the council, contests at the war memorial",()=>{
 ["gather","invest","trade"].forEach(k=>assert.strictEqual(V[k],"market"));["build","renovate","create"].forEach(k=>assert.strictEqual(V[k],"workshop"));
 ["train","ally","report"].forEach(k=>assert.strictEqual(V[k],"council"));assert.strictEqual(V.compete,"war");});
test("the table has exactly the twenty ids and nothing else",()=>{assert.strictEqual(Object.keys(V).length,20);assert.deepStrictEqual(Object.keys(V).sort(),Object.keys(OLD).concat(NEW).sort());});
