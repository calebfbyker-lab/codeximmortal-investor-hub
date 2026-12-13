# City errands: integration plan (Lots sims on the city road graph)

Status: nav.js (8 tests) and city-link.js (9 tests) are written and tested in Node; city-link is loaded and installed from docs/index.html under ?game=on. Nothing has run in a browser yet. Everything from section 4 on is a plan, not built.
Invariants kept: simulation state stays separate from canon; Codex cash is a game score; sims are registry illustrations, not running agents; every sim label ends in "simulation"; nothing here writes canon.

## 1. Problem
The 14 sims live on a 48x42 tile grid (sim.js). Their A* cannot leave it, no road joins it to the city, and the city's own road graph (city-agents.js `V`, built by crxBuild) is used only by the 73 cosmetic registry figures. Result: nobody moves through the city.

## 2. Parts
| Part | File | Change |
|---|---|---|
| Nav | docs/world/lots/nav.js (done) | A*, road(), walker, components. Pure. |
| Provider | docs/world/lots/city-link.js (done) | Waits for `ctx.V` (the city road graph), lays the gate road and venue doors, stores the result on `LotsCity.city` and `window.__citylink`. layer.js is not changed. |
| Errand logic | docs/world/lots/sim.js | New action `errand`, new fields, setCity(provider). Off when no provider, so all existing tests stay valid. |
| Drawing and picking | layer.js, hud.js | One position function for figure drawing, click picking, follow camera and chips. |
| Venues | docs/world/lots/venues.js (new, data) | Venue table: district, vertex, effects, hours, cost. |

## 3. Nav and provider contract
- `V` is the array city-agents.js builds (vertices {x,z,a}). Nav appends to it in place; the registry figures then also see the new road (accepted, they roam randomly).
- Gate road: confirmed against layer.js: centre (0,-92), 1.2 units per tile, so `toWorld(24, H+1)` is about (0,-65.6). city-link lays `LotsNav.road` from the ring vertex nearest the gate direction, straight to that point, 4 units apart (about 12 new vertices). The straight line runs along x=0, through the 3-unit gap between the two middle building columns of the warlab district; check this by eye in the browser.
- Provider shape passed to `Sim.setCity(p)`: `{toWorld(tx,ty)->[x,z], gate:{tile:[tx,ty], vertex:i}, route(fromVertex,toVertex)->points|null, venues:[...]}`. Sim never imports nav or touches the DOM; the layer injects functions. Tests inject a synthetic provider.
- Startup check: `components(V)===1` after the gate road, else log once and leave errands off.

## 4. Sim data model (additions only)
Per sim: `loc` ("home" or "city"), `wx`, `wz` (world position while loc is "city"), `walker` (nav walker, JSON-safe), `errand` ({venue, phase, left}). Per game: `S.out` (count of sims in the city). `Sim.pos(s)` returns the world position for either case. serialize/restore already use JSON, so a trip in progress survives a save; restore must not rebuild the route.
Errand phases, all driven by `update(dm)`:
1. `toGate`: quarter A* to the gate tile (existing code).
2. `out`: step the walker along the route at `CITY_SPEED` world units per sim minute (start 1.2; tune with the acceptance numbers).
3. `visit`: act at the venue for its duration, applying its effects each minute (same loop as other actions).
4. `back`: route back, same speed.
5. `fromGate`: quarter A* from the gate tile to the home object or a free tile.
Abort rules: route null, a venue closed on arrival, a need below 8, or `wt` timeout of 240 sim minutes in any travel phase. On abort the sim goes home by the shortest route and logs one line. A sim is never left stranded in the city: a watchdog teleports nothing; it only reroutes.

## 5. Venues (first set, data not code)
| Venue | District | Effect | Hours |
|---|---|---|---|
| Market square | commercial | social +, fun +, cash cost 8 | 8 to 20 |
| Research hall | research | logic skill +, fun small | 9 to 21 |
| Web gallery | web | creativity skill +, fun + | 9 to 21 |
| Infra depot | infra | work shift for the market career (wage as at home) | 8 to 17 weekdays |
| War Lab briefing | warlab | charisma skill +, social + | 9 to 19 |
| Ziggurat plaza | centre | relax, mood bonus "City stroll" | always |
| Workshop Yard | crx | work shift for the studio career | 8 to 17 weekdays |
Each venue stores a vertex index, found once with `nearest(V, x, z)` from the building's x,z. Effects reuse the existing `fx` shape, so scoreAct and chooseAuto need no new maths.

## 6. Choosing an errand
`chooseAuto` gains one candidate per open venue: score = `scoreAct`-style need gain minus a travel penalty `0.003 * routeLength`, plus a small curiosity term that favours districts the sim has not visited in 2 days. Rules: at most 4 sims out at once, none between 22:00 and 06:00, none at under 30 energy, and `s.free` must be on. Player queueing is unchanged, and the radial menu gains "Go to <venue>" through `Sim.reason`.

## 7. Drawing, picking, camera, labels
- Replace direct `toWorld(s.px,s.py)` calls with `layer.simPos(s)` in layer.js drawing and in hud.js `pickClick`; follow camera and label anchors use it too.
- City figures use the same figure drawing as quarter sims and keep their chip text "<name> · <action> · simulation".
- HUD card gains a location line ("Home quarter" or "In Commercial district") and an errand progress text.
- Chips: the existing declutter cap (6 non-district labels) applies; sims out in the city compete under the same rules.

## 8. Determinism and tests
- Same seed + same player actions must give the same game: nav is deterministic, errand scoring uses the existing seeded `rnd`, and the provider's graph is static.
- New tests (Node, synthetic provider): trip completes and sim returns home; abort paths each leave the sim at home; `S.out` never exceeds 4; save in mid-trip and restore gives an identical digest after N more minutes; serialize/restore round trip; with no provider the whole existing suite and digests are unchanged.
- Acceptance run (simulation only): 14 sim days at 4x. Pass when at least 6 distinct sims visit at least 3 districts, no sim spends more than 240 minutes in any travel phase, mean mood is within 5 points of the no-errand baseline, and no need stays under 8 for more than 60 minutes.

## 9. Risks
- Quarter placement: at about 92 units from the spire it sits at the edge of the default view. The commute makes this visible, but a nearer quarter or a first camera flight may still be needed.
- Graph mutation: appending to `V` changes where the registry figures can walk. If that is unwanted, give nav a private copy instead.
- Performance: path lookups are on the order of a few hundred vertices, so cost is trivial; drawing cost is the 14 sims plus the existing registry figures.
- v2 renderer: not supported by this plan; errands run in the classic city only.
- Unverified in a browser: nothing in this plan has run in a browser yet.

## 10. Build order
1. Merge nav.js and its tests (done, this branch).
2. layer.js provider plus gate road, with a startup connectivity check and a console line for the vertex count.
3. sim.js errands with the synthetic-provider tests.
4. Drawing, picking and HUD location line.
5. Acceptance run, then tuning of `CITY_SPEED` and venue effects.
