# How the parts connect (game layer)

Everything here is simulation. Codex cash is a game score, not money. The game never changes canon.

## Linked and tested

- Lots life sim to kernel: world/game/bridge.js runs one Lots week as one kernel season. Skills, friendships, wages and mood go in; the kernel's score and crown come back. Needs ?game=on&bridge=on.
- Lots brain to Lots sims: world/lots/brain-loader.js loads the adopted weights into LotsSim.setBrain. Needs ?brain=on. Through the bridge it reaches the crown score by way of skills, mood and wages.
- Game roads to the walking graph: world/game/roadjoin.js appends the game's roads (world/game/roads.js) to the city road graph V that world/lots/nav.js walks, so the violet roads and the walkable roads are the same roads. All or nothing.
- Kernel buildings to Lots venues: world/lots/city-link.js lists the Council hall, War memorial, Workshop Yard and Marketplace as venues with doors on the buildings. The old Lots workplace "Workshop Yard" is now "Studio workshop", and the Lots "Market square" is the Marketplace, so one name means one place.
- Renovation proposals: world/game/proposals.js lets a living simulation agent propose a change to a building, citing a blueprint, module, repo or code. Pending proposals are violet wire frames in the city; the steward panel section has Approve and Refuse. Approving a game building adds a simulation annex. Approving a canon building only records the idea. The list is kept on the kernel state as a hidden property, so kernel JSON, digest, rule check and saved games are unchanged.
- Agent actions and rivalries: world/game/actions.js gives every living simulation agent one action per kernel season (campaign, name or fight a rival house, truce, build lab or mesh, sell, buy, barter, propose a building change), and world/game/rivalry.js keeps the house rivalries. world/game/agents-wire.js runs them once per season, adds the panel section "Agent actions" and draws each rivalry as red-orange lines between the two houses. Needs ?game=on&agents=on. War, certification and canon stay with the steward.

## Not linked yet

- Sims do not walk to the venues. The Lots sim (world/lots/sim.js) has no errand logic: it paths on its own 48 by 42 tile grid only, and nothing reads LotsCity.city.venues. city-link.js prepares the places and the roads; an errand controller is still to be built.
- The brain does not drive kernel agents. It ranks 13 everyday actions for Lots sims only.
- Proposals are not saved between sessions, and the agent suggestions come from a small built-in list of ecosystem module names, not from a scan of the repository.
- Rivalries do not yet pull Lots friendships apart (rivalry.js dragLots is not called) and do not yet weight the kernel's war target (warBias is not used by kernel.js).
- A game with agent actions on is not restored exactly by the browser save, which replays only the steward's actions.
- Nothing here has been seen in a browser this session.
