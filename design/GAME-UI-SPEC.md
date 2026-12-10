# Lots game UI: refactor plan and design system (v0.1)

Status: design spec plus tested logic (`docs/world/lots/ui/ui-core.js`, `tokens.css`, 21 tests in `tools/world_game/lots-ui-core.test.js`). The DOM components that render it are milestones M2 to M5 below and do not exist yet. Everything in the game is a simulation: Codex cash is a game score, not money, and the figures are illustrations, not running agents.

## 1. Principles

1. The world comes first. The middle 40% of the screen stays clear of HUD in every state.
2. An element earns a permanent place only if the player needs it often and urgently. Everything else is contextual (appears with a selection), ambient (fades), or on-demand (opened by the player). The persistent core is capped at five elements.
3. Act on the thing you are looking at. Click an object or a sim and get its actions beside it, instead of a global list of buttons.
4. Every input gets visible feedback within 100 ms, and every rejection says why.
5. One design language: all colour, type, spacing, motion and layering come from `tokens.css`. Components never use raw values.
6. Pointer, keyboard and reduced-motion users get the same capabilities.
7. Honesty is part of the design: one persistent SIMULATION badge, the score tooltip says "game score, not money", and the first-run tour repeats both. Labels in the world carry names only.

## 2. Minimum viable HUD

Tiers: **P** persistent core (max 5), **C** contextual (needs a selection), **A** ambient (fades on its own), **D** on-demand (player opens it). Margin 12 px. Minimum supported viewport 1024 x 640; below 1024 wide the layout switches to compact (the sim card shrinks to a 220 x 72 chip).

| id | tier | anchor | size | shows when | holds |
|---|---|---|---|---|---|
| clock | P | top-left | 264 x 56 | always | day and time (display), speed control: Pause, 1x, 4x, 12x, 40x |
| badge | P | top-center | 168 x 24 | always | SIMULATION badge |
| score | P | top-right | 248 x 56 | always | ruling house (crown) and the selected household's game score |
| rail | P | left, under the clock | 84 x 284 | always | 14 portraits in 7 household pairs; click selects; a dot shows mood |
| camera | P | bottom-right | 120 x 40 | always | Home, Quarter, Follow |
| simcard | C | bottom-left | 288 x 196 | a sim is selected | portrait, name, role, mood word, six need bars with icons, current action and queue |
| ctxbar | C | right of the card | 400 x 64 | a sim is selected | the sim's next-best actions as a grid; Free will switch |
| toasts | A | top-center, below the badge | 320 x 120 | an event just happened | up to 3 events, 6 s each, hover pauses |
| build | D | right edge | 320 x fill | key B or the Build chip | catalog grid by category, ghost placement |
| details | D | right edge | 320 x fill | key Tab | wishes, skills, relationships, history |
| diag | D | top-left, after the rail | 240 x 64 | `?diag=on` or key ` | frames, fps, vertices, hook errors |
| settings | D | centre modal | 420 x 360 | key Esc | sound, motion, help, save and load |

Rules, all enforced by `ui-core.js` tests: no two visible elements overlap at 1024 x 640, 1280 x 720 or 1920 x 1080; P and C elements never enter the centre zone, including at 800 x 600 compact; only one drawer is open at a time; a drawer sits between the top bar and the context bar.

## 3. Menus that replace the placeholders

**Radial menu** (Sims-style): opens at the pointer on click or long press of an object or another sim. Radius 84 px, items 44 px, up to 8 slices starting at twelve o'clock. If the ring would leave the screen the centre is pushed inward. With more than 8 options the last slice is More and opens the grid. If the screen is too small for the ring it falls back to the grid. Picking is by angle: any pointer position past the 24 px dead centre selects a slice, the dead centre or anything beyond 150 px cancels. Keys 1 to 8 pick, Esc cancels. The centre shows the target name and, for a disabled slice, the reason.

**Grid menu**: 64 px tiles, 8 px gap, up to 320 px wide, so 4 columns. Arrow keys move, Enter picks, nothing wraps between rows. Used for the Build catalog, overflow, and compact screens.

| Placeholder today | Replacement |
|---|---|
| 14 action buttons (Cook, Sleep, Watch TV, Work out and so on) | Object radial: click the fridge, bed or TV and see only what that object offers. The sim's own actions (Go to work, Nap) are on the sim radial. |
| Socialize select box and 5 buttons | Click another sim: social radial (Chat, Joke, Compliment, Hug, Flirt) with a relationship ring in the centre |
| Buy list of 11 buttons | Build drawer (grid), then a ghost preview on the lot grid, rotate, confirm, sell |
| List of 14 sim buttons | Portrait rail |
| Speed buttons | Segmented control in the clock cluster; Space and 1 to 4 stay |
| Fly to sim, Fly to quarter, Follow | Camera chips |
| Recent events text | Toasts, with the full log in Details |
| Diagnostics line | Developer overlay, off by default |
| Free will button | Switch in the context bar |

## 4. Typography and icons

System font stack only (no downloads). Numbers use tabular figures so the clock and cash do not jitter. No more than three type sizes in one component. Emphasis comes from weight and colour, not size alone.

| role | size / line | weight | use |
|---|---|---|---|
| display | 22 / 28 | 700 | clock |
| title | 16 / 22 | 650 | sim name, drawer title, modal title |
| body | 13 / 18 | 400 | descriptions, toasts, menu labels |
| label | 12 / 16, uppercase, tracked | 600 | badge, section labels, button text |
| caption | 11 / 14 | 500 | hints, timestamps, units (never below 11 px) |

Contrast: text 4.5:1 or better, interface parts (bars, rings, icons) 3:1 or better against the surface; the tests check every token pair. State is never colour alone: need bars also carry an icon and a number.

**Icons**: one family, 24 px grid, 2 px stroke, rounded caps and joins, `currentColor`, shipped as one SVG sprite.

| tier | size | use |
|---|---|---|
| 1 | 24 px | radial and grid menu items, camera chips, speed control |
| 2 | 16 px | need bars (hunger, energy, social, fun, hygiene, bladder), status markers |
| 3 | 12 px | inline in text, bubbles above heads |

Set to draw: needs (6); actions (eat, sleep, nap, shower, toilet, tv, game, logic, paint, workout, read, relax, cafe, work); social (chat, joke, compliment, hug, flirt); UI (pause, play, fast, faster, fastest, build, rotate, sell, details, settings, home, quarter, follow, crown, cash, close, more).

## 5. State-driven feedback

Each control runs the same state machine (`createFeedback` in `ui-core.js`) and the DOM layer only applies `data-fb="<state>"`:

| state | enters on | animation | time | sound cue | leaves on |
|---|---|---|---|---|---|
| idle | default | none | 0 | none | pointer enters |
| hover | pointer enters | lift 1 px, brighten | 120 ms | none | pointer leaves, press |
| pressed | pointer down, Enter, Space | scale .96 | 80 ms | tick | release, leave (cancels) |
| pending | release (action sent) | spinner appears after 400 ms | until answer | none | resolve, reject, cancel |
| success | resolve | pulse 1.08 | 200 ms, held 600 ms | ok | hold ends |
| rejected | reject, or click on disabled | shake 4 px, red outline, reason text | 240 ms, held 900 ms | no | hold ends |
| disabled | action unavailable | dim to 45% | 0 | none | enable |

Clicking a disabled control shows the reason from the game (for example "In use" or "Not enough cash"), so nothing fails silently.

World feedback uses the same vocabulary: hover outlines an object, selection puts a pulsing ring under the sim, an accepted action shows an icon bubble over the head (sleep, hunger, chat), a purchase pops the object in with a short scale-up, a rejection flashes the object red once. Reduced motion (the OS setting) replaces every movement with a colour or opacity change, caps durations at 80 ms and removes the shake. The CSS and the logic implement the same mapping.

## 6. Refactor plan

| milestone | work | exit test |
|---|---|---|
| M0 (done) | Tokens, layout solver, radial and grid math, feedback state machine, this spec | `node --test tools/world_game/lots-ui-core.test.js` passes |
| M1 | Fullscreen game mode: hide page chrome and the old preview caption, one owner of the stage; keep Leave game | the stage fills the window; Esc leaves |
| M2 | HUD shell: clock, badge, score, rail, camera chips from `layout()`; old panel removed | screenshot at 1280 x 720 has no element in the centre zone |
| M3 | Sim card, context bar, toasts; labels reduced to names and shown for the selected, hovered and nearby sims | the 22-label wall is gone |
| M4 | Radial menu for objects and sims, grid for Build, ghost placement; delete the 40-button panel | every old action is reachable in at most two clicks |
| M5 | Icon sprite, sound cues, world feedback, first-run tour | no text-only buttons remain |
| M6 | Automated browser screenshots at the three desktop sizes plus compact, and a performance budget, run with the unit tests | a layout regression fails the build |

Definition of done for every milestone: unit tests green, a screenshot reviewed at 1280 x 720 and 1024 x 640, no console errors, nothing uses raw colours or sizes outside `tokens.css`.

## 7. Sources used for the principles

- Game HUD design (persistent core, contextual rest, 100 ms feedback): https://www.wandr.studio/blog/game-hud-design
- Minimum viable HUD, edge anchoring: https://www.strayspark.studio/blog/game-ui-ux-design-principles
- Radial menus in The Sims and other games: https://champicky.com/2022/01/21/radial-menus-in-video-games/ and https://blog.prototypr.io/putting-the-rad-back-in-radial-menus-66ea76a39acc
