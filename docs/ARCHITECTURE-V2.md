# CodexImmortal City v2: architecture blueprint

Status: draft for human review. This file records a plan. Nothing in it is implemented, and it does not change the live page.

Basis: written from a partial read of docs/city.js (shaders, geometry helpers, building recipes, figures, camera setup). Not yet read: city.js input handling, click-picking and the draw loop; docs/city-engine.js; docs/city-sim3d.js. Statements about those are marked as unknown.

v2 is the current city, reorganized so the scene, the simulation and the interface each have one owner. It is not a rewrite.

## 1. Goals and constraints

Keep: the WebGL engine, the tiered-tower look, the evidence colors, and graph-data.js and CityEngine as the data and simulation sources.

Remove: text patching of city.js by other files, duplicated layout and placement logic, and a dock and console that live on the page instead of in the world.

Rules that do not bend (from DESIGN.md):

- Only humans merge canon. A sandbox result becomes canon only as an exported proposal, reviewed and merged by a human.
- Every sandbox object is violet and marked as a simulation. Nothing else is violet.
- Private buildings (vis "private") are never labeled at rest.
- The public page makes no AI calls and saves nothing in the browser.
- No invented agents, businesses, customers or revenue.

## 2. Target architecture

| Layer | Owns | Source today | v2 change |
|---|---|---|---|
| Data | Canon nodes, visibility, proposals | graph-data.js, city-growth.json | Unchanged and read-only |
| Simulation | Seeded ticks, phases, events with causes | CityEngine | Unchanged; emits a stable event shape |
| Scene model | One list of placed objects, each tagged canon or sandbox, with tier, phase, position and footprint | Split across city.js and city-sim3d.js | New. Renderer, picking, labels and the list view all read it |
| Renderer | Shaders, building recipes, buffers, camera | city.js | Split into modules; one recipe set for canon and sandbox |
| Interaction | Select, hover, fly-to, named views | Inside city.js plus city-api.js | Public CityWorld API and events, replacing the text patch |
| Shell | Page frame, stage bar, inspector, console | layout.css, dock, console | Talks to the world only through CityWorld |

The scene model is the main new piece. Today the same building is described in several places, which is why simulated buildings do not look like the real ones.

### Contracts

- Events (DOM CustomEvents): city:select, city:focus, city:tick, city:event. The shell listens; it never reaches into renderer internals.
- Camera: named views for city, district and building, with flyTo and a bounded orbit.
- Rebuild policy: the static buffer rebuilds only when canon or the filter changes. A separate sandbox buffer rebuilds only when the scene model reports a change. The dynamic buffer (figures, cars) rebuilds each frame.

## 3. Scene model (scene/model.js)

Pure code: no DOM and no GL, so it can be tested in Node.

```js
SceneModel.create({ nodes, districts, engine })  // engine optional
  .objects()            // all PlacedObject, canon first, then sandbox
  .byId(id)
  .update(simState)     // returns { added, removed, changed } ids
  .pickBoxes()          // AABB list for click-picking
  .labels(view)         // label candidates with priority and visibility
```

```js
PlacedObject = {
  id, name, layer: "canon" | "sandbox",
  kind: "repo" | "module" | "product" | "site" | "civic" | "spire",
  district, evidence,   // specified | unverified | packaged | tested | simulation
  phase,                // canon: "built"; sandbox: building | active | renovating | retired
  progress,             // 0..1 within the phase
  x, z, w, d, h, topY,
  vis,                  // "public" | "private"
  seed                  // stable hash of id
}
```

Placement:

- Canon: port the current layout rules unchanged (the per-district grids, the hash seed hash(id) % 997, the footprint and height per type). A golden test pins every position to today's values so the city does not move.
- Sandbox: lots on the outer edge of the district whose canon idea the building is named for, filled in birth order, capped by the engine's maximum of active buildings. Open decision (section 6).

Rules enforced in the model:

- Sandbox objects always carry evidence "simulation".
- Private objects never produce a label.
- Nothing in the model can be written back as canon.

Tests: positions match the golden file; no two footprints overlap; every sandbox object has the simulation evidence value; the at-rest labels are exactly the six landmarks in DESIGN.md; the same seed and tick give the same list twice.

Unknown until the engine is read: the exact fields for build duration and progress.

## 4. Renderer modules

Material IDs below were inferred from the branches of the current fragment shader, not from documentation.

| Module | Responsibility | Comes from |
|---|---|---|
| gl/context | Context creation, resize from the container's CSS size, context-loss recovery | Top of city.js, resize() |
| gl/shaders | Surface, line and sky shaders; a named material table (glass 0, stone 1, emissive 2, ground 3, ghost 4, road 5, water 6, sim window 7, large window 8, foliage 9, gold 10, concrete 11) | VS_S, FS_S, FS_K |
| geo/primitives | quad, box, prism, pyramid, boxT, lineBox; a 13-float vertex (position, normal, color, material, seed, lit, fade) | Geometry helpers |
| geo/recipes | zig tier builder, tree, palm, column, drape, fins, dentils; one recipe per kind; figure and car builders | zig, buildNode, figure |
| scene/buffers | Static (canon), ghost, line, sandbox and dynamic buffers; the update policy | buildStatic, dynScene |
| gfx/shadow | Sun shadows: phase one wraps the 56-box ray test; phase two is a shadow map | occl, shadow, shadowBox |
| camera | State, matrices, named views, bounded orbit, eased flyTo | cam, camEye, lookAt, persp |
| picking | Ray against the scene model's pick boxes | Not read yet |
| labels | DOM label projection and the at-rest label rules | city-labels.js |
| world | The public CityWorld API and events | Replaces city-api.js |

Design points:

- One recipe set. zig takes a placed object and a material profile, so canon and sandbox buildings go through the same path and get the same quality. Construction phases use the same tiers: ghost lines for tiers not yet built, solid for finished ones.
- Shadows today are a per-pixel ray test against at most 56 boxes (NB=56), which is why simulated buildings cannot cast. Phase one keeps that loop but fills it from the scene model by nearest-to-camera. Phase two renders a depth pass from the sun and samples it with a small blur, which removes the box limit and the per-pixel loop. Phase two needs a depth-texture extension or depth packed into color, so support has to be checked first.
- Sizing comes from CSS, not from a hard-coded 16:9, which removes the need for the stage-height patch in city-stage.js.
- Pure modules (model, primitives, recipes) are tested in Node: vertex counts, bounds, nothing below ground. A headless-browser screenshot test checks that the canvas is not blank and the framing holds, if WebGL renders in that environment (not yet confirmed).

## 5. Migration path

1. Fold the patch files into city.js as readable code, then split it into modules with no behavior change. Add the scene model.
2. Draw sandbox objects through the same tier builder, with construction phases that match the engine.
3. Camera views, a fly-in on load, and district focus from the filters.
4. Shadows (phase one, then the shadow-map decision).
5. Sun and window lighting tied to the tick; simulated agents walking to build sites; district names printed on the ground.
6. The simulation bar on the stage (play, speed, event line, console drawer), built last.

Each step is its own pull request with before and after screenshots, keeps the old behavior until the new one is checked in a real browser, and can be reverted on its own.

## 6. Risks and open decisions

Risks:

- city.js input, picking and the draw loop have not been read.
- Headless WebGL rendering in the build environment is unconfirmed.
- GitHub Actions billing may block CI; a missing check is not a pass.
- Mobile performance is untested, and the current sandbox plot position (-62, 36) was a guess.

Open decisions for the project owner:

- Structure: native ES modules with no bundler, or plain script files.
- Placement: sandbox buildings in their own plot, or inside the districts they are named after.
- Shadows: shadow map, or nearest-56 selection as a smaller stopgap.
