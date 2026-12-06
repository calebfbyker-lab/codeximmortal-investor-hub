# World game kernel (draft)

Pure-logic game kernel for the v2 city, written from docs/GAME-DESIGN.md. It is standalone: it does not use city-agents.js, window.__crx or the classic
city, and it does not change CityEngine. It is **not connected to the page yet** (no rendering, no panels). Nothing here has been run in a browser.

Files
- tuning.js: every number the game uses, with allowed ranges. Overrides come from the address as ?tune=key:value,key:value.
- kernel.js: houses, agents, Codex cash, Weapon Lab, market, war, kingship and votes, Space-Kinetic Mesh, steward actions, rule checks, view().
- ../../../tools/world_game/kernel.test.js: node --test tools/world_game/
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

Decisions made while building (change them in tuning.js or here): a king keeps the crown for at least kingSeasons seasons, and a challenger must lead for
challengeSeasons seasons before a no-confidence vote; the vote weighs every house equally. Kingship score uses per-member earnings so large houses are not favored.
Items retire after itemLife ticks so the Weapon Lab keeps turning over.

Not done: rendering and click-select, the steward panel, the generative AI layer, the engine rule change for Codex cash (this kernel keeps its own state), services trading
(only items trade), and any balance tuning beyond the first harness runs. The values in tuning.js are untested starting guesses.
