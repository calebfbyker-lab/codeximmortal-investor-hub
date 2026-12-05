# City engine: the seeded simulation

`docs/city-engine.js` is the sandbox layer from `docs/DESIGN.md` section 3. It is pure logic: no page access, no network, no storage, no AI calls. It is **not loaded by the page yet**; the time dock (next PR) will load it.

## What it does

- Runs a fixed tick. Same seed, same tick and same policy always give the same city, so any state can be rebuilt from an address like `?seed=42&tick=300&growth=0.5&caution=0.3`.
- Takes canon entries (id, name, district) and grows simulated buildings named from them: propose, build (6 ticks), active (about 40 to 60 ticks), renovate (up to twice), retire.
- Keeps state bounded for endless play: at most 24 buildings, 6 simulated agents per district, a 60-entry text archive and a 120-entry event log. At the cap, the oldest, least-connected building retires into the archive.
- Gives every event a stated cause (growth policy, caution policy, build time elapsed, aged out, city at its cap).
- Policies: `growth` (0 to 1) sets how often ideas are proposed; `caution` (0 to 1) sets how often proposals are rejected.

## Rules that do not bend

- Every building is `ev: "simulation"` and `synthetic: true`.
- It never creates money, customers, revenue or prices, and it never creates the capabilities blocked by CI-068 (`FORBIDDEN` matches `city-growth.js`). `problems(state)` checks this and the tests run it.
- Canon entries with `vis: "private"` are skipped, so private names never appear.
- Nothing is saved. The address carries seed, tick and policy; a visit always starts fresh.
- Ticks are capped at 200000. Reaching a tick replays from tick 0, which is fast because state is bounded.

## API

`create(opts)`, `step(state)`, `runTo(opts, tick)`, `snapshot`, `digest`, `summary`, `problems`, `parseQuery(search)`, `toQuery(obj)`, plus `LIMITS` and `FORBIDDEN`.

## Tests

`node --test tools/city_engine/` (Node 20 or newer, no packages). 14 tests cover determinism, bounded state over 5000 ticks, labels and forbidden capabilities, private names, policies, causes, build time, bad input and address parsing.

## Not verified

- Not connected to the page, so nothing here has been seen in a browser.
- Pacing is a first guess: at default policy a three-district city fills most of its cap within about 50 ticks. Tune `growth` scaling and build times after the time dock exists.
