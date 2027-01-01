# Updraft: instructions for Claude

Solo entry by Cody for Asmongold's AI Game Jam (Jan 2027), with Claude as the builder. Played in a phone browser and on desktop, hosted on GitHub Pages from this repo (`main` branch, root).

## Rules
- **Brand-new game.** Never reuse code or assets from Cody's other repos (Lumen Core, Gloamdeep).
- **Plain HTML + vanilla JS modules + HTML5 Canvas.** No build step, no frameworks, no npm. It must run by opening `index.html` and on GitHub Pages.
- **Mobile-first portrait layout** that also works on desktop. Every input works with touch, mouse, and keyboard.
- **Save progress to localStorage.**
- **Keep files small and organized in `/src`.**
- **`DESIGN.md` is the source of truth.** Don't add features that aren't in it without asking.
- **Keep sessions focused on one task.**
- **Use subagents for big or separate chunks of work** so the main conversation's context stays small. Give each one its own files and a clear contract, then check the combined result yourself.
- **Merge finished work into `main` yourself** once a task is done and tested, then push. `main` is the live game, so never merge anything untested or half-done.
- **Update "Current status" below at the end of every session.** Keep it short.

## How the code fits together
- "Modules" here means one classic `<script>` per file, each an IIFE that adds one object to `window.Updraft`. Don't use `import`/`export`: browsers block ES modules on `file://`, which would break opening `index.html` directly.
- `src/config.js` holds all tuning numbers, layers and palettes, plus the shared `game` and `view` shapes. Read it first.
- All art is drawn in code. For phone speed, pre-render glows to offscreen canvases; don't use `shadowBlur` or `ctx.filter` in the frame loop.
- HUD is DOM, not canvas.

## Current status
Session 2: storms, and a reason to let go.

**Works:** sky and art for all six layers, hold/drift/auto-rise, automatic sway, motes, Flame upgrade, HUD, saving, `?trailer=1`. New: the flame as fuel (burns while held, recovers while drifting), gusts, rain, lightning, the flame going out and sinking to the layer's start, and tips that teach each danger.

**Where it lives:** rules in `src/storm.js`, weather art in `src/weather.js`, all numbers in `src/config.js` (per-layer `weather`).

**Dev helper:** `?start=5000` begins at that altitude without reading or writing the save.

**Not built yet:** Paper upgrade (storm resistance); flock lanterns; the ending (the lantern just stops at 10,000 m) and a way to restart.

**Needs checking:** frame rate and gestures on real phones. If it's slow, first drop a row from `ROWS` in `src/sky.js`, then lower the streak count in `drawBlow` in `src/weather.js`. Simulated play time is about 35 to 37 minutes when reacting to most warnings, 52 on average when careless (worst 95), and 73 if the player never holds. Retune when Paper exists.

**Decided:** no offline progress for the jam.
