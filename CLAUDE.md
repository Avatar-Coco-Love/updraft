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
- **Update "Current status" below at the end of every session.** Keep it short.

## How the code fits together
- "Modules" here means one classic `<script>` per file, each an IIFE that adds one object to `window.Updraft`. Don't use `import`/`export`: browsers block ES modules on `file://`, which would break opening `index.html` directly.
- `src/config.js` holds all tuning numbers, layers and palettes, plus the shared `game` and `view` shapes. Read it first.
- All art is drawn in code. For phone speed, pre-render glows to offscreen canvases; don't use `shadowBlur` or `ctx.filter` in the frame loop.
- HUD is DOM, not canvas.

## Current status
First playable prototype (session 1).

**Works:** sky and art for all six layers, hold/drift/auto-rise, automatic sway, motes, Flame upgrade, HUD, saving, `?trailer=1`.

**Dev helper:** `?start=5000` begins at that altitude without reading or writing the save.

**Not built yet:** gusts, rain, lightning, flame going out and sinking; Paper upgrade; flock lanterns; the ending (the lantern just stops at 10,000 m) and a way to restart.

**Needs checking:** frame rate and gestures on real phones. If it's slow, first drop a row from `ROWS` in `src/sky.js`. Simulated play time is about 32 minutes, or 26 if the player never lets go; revisit once storms exist.

**Open questions for Cody:** should light build up while the game is closed? Should letting go have a benefit before the storm layers?
