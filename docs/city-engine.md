# City engine and time dock

`docs/city-engine.js` is the sandbox layer from `docs/DESIGN.md` section 3. It is pure logic: no page access, no network, no storage, no AI calls. `docs/city-dock.js` loads it on the page and shows it as a compact time dock under the city. `index.html` loads both (after `city-labels.js`) and links `visual/dock.css`.

## What the engine does

- Runs a fixed tick. Same seed, same tick and same policy always give the same city, so any state can be rebuilt from an address like `?seed=42&tick=300&growth=0.5&caution=0.3`.
- Takes canon entries (id, name, district) and grows simulated buildings named from them: propose, build (6 ticks), active (about 40 to 60 ticks), renovate (up to twice), retire.
- Keeps state bounded for endless play: at most 24 buildings, 6 simulated agents per district, a 60-entry text archive and a 120-entry event log. At the cap, the oldest, least-connected building retires into the archive.
- Gives every event a stated cause (growth policy, caution policy, build time elapsed, aged out, city at its cap).
- Policies: `growth` (0 to 1) sets how often ideas are proposed; `caution` (0 to 1) sets how often proposals are rejected.

## What the dock does

- Starts paused at tick 0, or at the seed and tick in the address. A visit always starts fresh; nothing is saved in the browser.
- Play and pause, speed 1x, 4x or 16x (ticks per second), a scrubber that replays to any tick, Reset, New seed, and growth and caution sliders that replay the same tick under the new policy.
- Once you interact, it keeps the address updated (about once a second while playing, and on pause or scrub) so a state can be shared. Other address parameters and the `#node=` link are kept.
- Shows the seed, tick, building and agent counts, and the last 8 events with their causes.
- Marks everything violet and says it is a simulation. It shows numbers and text only. It does **not** draw simulated buildings in the 3D scene yet and does not edit `city.js`.
- Pauses when the tab is hidden. If the engine or `NODES` is missing it adds nothing and the page is unchanged.

## Rules that do not bend

- Every building is `ev: "simulation"` and `synthetic: true`.
- It never creates money, customers, revenue or prices, and never the capabilities blocked by CI-068 (`FORBIDDEN` matches `city-growth.js`). `problems(state)` checks this and the tests run it.
- Canon entries with `vis: "private"` are skipped, so private names never appear in the dock.
- Ticks are capped at 200000. Reaching a tick replays from tick 0, which is fast because state is bounded.

## Tests

`node --test "tools/city_engine/*.test.js"` (no packages). Use the quoted glob on Windows with Node 21 or newer, because the bare directory form `node --test tools/city_engine/` fails there with MODULE_NOT_FOUND. On Node 20 the bare directory form works. It runs the engine tests, plus `city_dock.test.js`, which checks the dock's helper functions and runs the dock against a small fake page (no real browser) to exercise play, pause, speed, scrub, reset, new seed, sliders and fallbacks.

## Not verified

- The dock has not been seen in a real browser. Layout, spacing and contrast need a screenshot.
- Pacing is a first guess: at default policy a three-district city fills most of its cap within about 50 ticks.
- The engine file header still says it is not connected to the page; that comment is out of date and will be corrected in a later change.
