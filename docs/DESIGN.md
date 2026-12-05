# CodexImmortal City: design and simulation rules

Status: draft for human review. This file records decisions. It does not change the live page.

The city looks like a restrained scale model and behaves like a world you can play. It runs on a clock that never ends, and it is always a simulation.

## 1. Visual principles

1. The city is the page. The 3D scene fills the full width and at least 75% of the window height. Title, stats, legend and notice are small and sit at the edge. If chrome pushes the city down, the chrome loses.
2. Looks like a model, plays like a world. Restrained diorama look (simple massing, flat color, no glow, no gradients). Rich behavior.
3. The ground carries the districts. District names are printed on the ground plane, not floating pills. Each district has a subtle ground tint.
4. Less text on the map. At rest: district names plus the six landmark labels listed below. Building names appear on hover, selection or zoom. Markers use shape or icon, not text pills. A label that would overlap another label hides.
5. Color means one thing: evidence. Buildings are neutral paper, stone and clay tones. Each evidence tier gets one flat accent (roof, base band or marker), the same everywhere. Synthetic sandbox content is violet and nothing else is violet.
6. Form follows role. Towers for core systems, terraces for prototypes, low sheds for tools, six civic shapes for the Civic Quarter. Categories should be readable from silhouette alone.
7. Honest by design. Simulated or unverified things never look more solid, bright or finished than verified ones. The notice stays reachable.
8. Quiet interface. One small settings menu (quality, geometry, motion) and one legend rail. One corner radius. Shadow only on things that float. No decorative icons.
9. Type with a job. Serif for names and titles, monospace for IDs and evidence labels, system sans for the rest. No font downloads. Defined size scale and a minimum readable size.

### Settled decisions

- Ground tone: warm paper. Violet (synthetic) and the evidence accents must contrast with it. Cool blueprint grey is rejected because it resembles the current slab.
- Landmarks labeled at rest (public only, curated, in this order), with their node ids in docs/graph-data.js: Investor hub docs (wb-hub); codeximmortalmaster (wl-master); codeximmortalagent (rs-agent); codex-local-llm (rs-local); codeximmortal-homelab-starter (in-start); codeximmortal.com (wb-main).
- Visibility rule: a building whose vis field in docs/graph-data.js is "private" is never labeled at rest. Today that includes, for example, codeximmortal-warlab, codex-revenue-os and codexresourceos. A public building in the War Lab district, such as codeximmortalmaster, may carry a landmark label. Visibility is read from graph-data.js, which was rechecked against the GitHub account on 2026-11-30, and not from older prose files such as repos.md.
- docs/city-sites.json applies its own stricter rule to its own mapping (war-lab buildings are never listed). That rule is separate and is not changed by this file.
- Landmark list is a human curation, not computed from link counts. Change it by editing this file and the LM list in docs/city-labels.js together.

## 2. Playability principles

10. Direct manipulation. Orbit, zoom, hover and click work on the scene. Reset view always works and the camera is bounded.
11. Game-style UI, kept quiet. One small time dock (play, pause, speed, scrubber). A compact inspector (the provenance panel) opens on selection. The HUD never covers the city.
12. Visible feedback. Every action gets an immediate visual response. Selection outline, soft pulse when a proposal is accepted, distinct look when rejected. No silent state changes.
13. Cause and effect. Selecting a building highlights its inputs, parent and connections. Every event in the log has a short stated cause.
14. Calm at rest. Motion signals change. Nothing animates constantly. Reduced motion replaces animation with step changes.
15. Degrades gracefully. Low quality turns off flows and shadows. Keyboard users can reach the inspector. The scene stays readable at 1280px and at phone width.

## 3. Simulation mechanics

### 3.1 Infinite time, bounded state

- The clock never ends. The user can play, pause and change speed.
- State is bounded so an endless run stays stable: cycles of propose, build, age, renovate, retire instead of accumulation.
- Hard caps: a maximum number of active buildings, and a maximum number of simulated agents per district. When a cap is hit, the oldest or least-connected building retires into an archive entry (text only).
- Level of detail: distant or old buildings draw cheaply.
- Deterministic: each run has a seed. Same seed and same tick give the same city. A seed and tick can be shared as a link.
- The engine is a small pure-JavaScript module with a fixed tick and unit tests, independent of the renderer.

### 3.2 Two layers

| Layer | What it is | Who changes it |
|---|---|---|
| Canon | Real repos, CI modules, registry entries, tools | Only merged pull requests approved by a human |
| Sandbox | The endless simulation in the visitor's browser | Simulation rules and the visitor's own play |

- Sandbox buildings take names, roles and links from canon, so they represent real repo ideas and prototypes.
- Everything the sandbox produces is synthetic, labeled, and violet.
- A sandbox result becomes canon only by being exported as a proposal, reviewed, and merged by a human. The public page never calls AI itself.

### 3.3 What the player can do

- Play, pause, and set speed with no end date.
- Place or prioritize an idea (prototype, module, tool) and watch the city develop around it.
- Change policies such as growth rate or caution level and compare outcomes between seeds.
- Read why things happen from the event log.
- Reset, or start a new seed, at any time.

### 3.4 Persistence (settled)

Every visit starts fresh from the seed. The URL carries the seed and tick so any state can be reproduced and shared. Nothing is saved in the visitor's browser. Reasons: a saved sandbox could look like a real record of progress, and stale saved state is a bug source that cannot be tested without a real browser. Revisit only after the engine has real-browser test coverage.

## 4. Rules that do not bend

- No real money, customers, traction or business claims. Sandbox revenue and customers are removed or shown as plainly fictional units.
- No claim of live agents.
- Simulated agents never gain capabilities that project safety rules forbid, including the payment, money-movement, custody and customer-messaging capabilities blocked by CI-068.
- Simulated and unverified content is always visibly marked, including during play.
- A visible Reset and New seed always work.

## 5. Build order

1. Static design: palette, ground, labels, layout.
2. Interaction layer: hover, selection highlight, inspector.
3. Clock and simulation engine, with unit tests.
4. Life layer: flows and agent markers driven by engine state.
5. Animated epoch replay and export-as-proposal.

Each step ships as its own small pull request, is checked by screenshot, and can be reverted on its own.

## 6. Page layout

Status: implemented on branch agents/doc-layout. Not yet checked with the real 3D scene in a browser.

The page follows the pattern of a documentation page built around a 3D scene: a compact top bar, the scene as the first thing you see, then explanation below it. This section applies principle 1 to the page frame.

1. Order, top to bottom: site bar, one-row title block (title, one-line lede, three facts, the notice), the city with its district filters and view controls on the stage, the stage caption and evidence key, then a text column with the legend, details, Q&A and directory. On screens 1101px and wider, a sticky "On this page" rail sits to the right of the text column. On narrower screens the site bar carries the same links.
2. Size: city-stage.js sizes the stage to the room left under the title block, between 360px and 75% of its width, and never more than 90% of the window height. On phones the cap is 1.15 times the width. Adding ?stage=classic to the address turns this off.
3. The notice stays in the title block, above the city, with its wording unchanged. The short legend and the full-legend control stay on the page. Nothing that was visible before is hidden.
4. Filters sit on the stage at 901px and wider and above it on narrower screens. View controls (geometry lens, quality, reset view, motion) are one group at the top right of the stage. The simulation dock and console stay below the stage for now. A later step may fold them into a bar on the stage.
5. Files: docs/visual/layout.css owns the page frame. docs/visual/visual.css owns the toolbar, demo panel, motion rules and palette. docs/city-stage.js owns stage height. tools/city_engine/page_contract.test.js checks that the IDs, script order, notice text and loader the city scripts depend on are still in docs/index.html.
6. Known gap: the motion toggle saves its setting in the visitor's browser, which section 3.4 says nothing does. It stores one preference, not simulation state. It should either be documented as an exception to 3.4 or removed.
