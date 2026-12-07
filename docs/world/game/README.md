# World game kernel (draft)

Pure-logic game kernel for the city, written from docs/GAME-DESIGN.md. It is standalone: it does not use city-agents.js, window.__crx or the classic
city's engine, and it does not change CityEngine. It reaches the page behind ?game=on: a text panel (panel.js) and the seven houses drawn in the classic 3D city
(city3d.js through CityAPI, with v1api.js giving the classic city its frame hook). The chips and the panel were seen rendering in Chrome (owner screenshot, 2026-12-07); a played season and the house blocks at the district anchors have not been verified.

Files
- tuning.js: every number the game uses, with allowed ranges. Overrides come from the address as ?tune=key:value,key:value.
- kernel.js: houses, agents, Codex cash, Weapon Lab, market, war, kingship and votes, Space-Kinetic Mesh, steward actions, rule checks, view().
- panel.js: the text-only steward panel. Open the page with ?game=on (add gseed=N for another seed). It fetches crx-agents.json from the same site, the only request it makes. Each house row has a Fly button that moves the camera to that house.
- v1api.js: gives the classic city a working CityAPI frame hook (loaded before city-upgrade.js). It wraps fetch for city.js and inserts one statement after the camera line; if the anchor is missing it leaves city.js unchanged and logs a warning.
- city3d.js: draws the houses in the classic 3D city. With the seven kernel houses, each house stands just outside one classic district, on the side facing away from the central ziggurat (the mapping HOUSE_DISTRICT is a proposal; a test checks the district table against city.js and graph-data.js).
  With another number of houses, or with ?gameplot=X,Z in the address, the houses stand in a row on that plot (default centre x=0, z=-72) with a "Game quarter" label.
  Height follows Codex cash; small blocks show lab level, a spire shows a Space-Kinetic Mesh, cubes show certified items, a bar shows trust, a pale tower marks the crown, a blinking beam
  shows a declared war, and every label ends with "simulation". Labels that overlap on screen are stacked upward. It never changes the game state and uses no gold (gold means "files exist" in the city legend).
- ../../../tools/world_game/kernel.test.js, panel.test.js, city3d.test.js and v1api.test.js: node --test "tools/world_game/*.test.js" (use the quoted glob; on Node 21 and later the bare directory form fails with MODULE_NOT_FOUND)
- ../../../tools/world_game/harness.js: balance runs over many seeds. node tools/world_game/harness.js 30 30 [tune]

Use
    var s=WorldGame.create({seed:1,registry:crxAgentsJson,tune:{}});   // registry data is passed in; the kernel loads nothing
    WorldGame.step(s);                                                  // one tick
    WorldGame.act(s,{type:"certify",id:"IT-3"});                        // steward actions: certify, refuse, recall, freeze, setCap, grantWar, revokeWar, resolveCard, purge, clearFault
    WorldGame.problems(s);                                              // rule check, [] when clean
    WorldGame.view(s);                                                  // plain object for panels

Rules it enforces (see problems()): seven houses; registry figures labeled illustration, simulation agents and items labeled simulation; the Human Approval Gateway
and the Isolated Checkout Gateway never act; items hold only four stats, a class, a fictional name and a status; only simulation agents design items; nothing is used
in war without a steward ledger line; war needs a steward delegation; mesh cards only ever say "watch more"; no banned keys and no currency symbols.
The panel runs the rule check at every season boundary and pauses with a message if it fails.

Decisions made while building (change them in tuning.js or here): a king keeps the crown for at least kingSeasons seasons, and a challenger must lead for
challengeSeasons seasons before a no-confidence vote; the vote weighs every house equally. Kingship score uses per-member earnings so large houses are not favored.
Items retire after itemLife ticks so the Weapon Lab keeps turning over.

Not done: drawing individual items, agents or wars in more detail, click-select of the houses in the 3D view, shadows for the game blocks, connecting the registry walkers to the kernel, the building catalog as separate buildings, the generative AI layer, the engine rule change for Codex cash
(this kernel keeps its own state), services trading (only items trade), and any balance tuning beyond the first harness runs. The values in tuning.js are untested starting guesses.
