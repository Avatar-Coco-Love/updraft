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
Session 4: reachable motes and more sway (from Cody's playtest).

**Works:** sky and art for all six layers, hold/drift/auto-rise, motes, Flame upgrade, flame as fuel, gusts, rain, lightning, sinking, tips, HUD, saving, `?trailer=1`, a following camera and endless sky. New: every row of motes has one in the lantern's path and some off to the sides; the lantern pulls nearby motes in, harder when not holding; the sway is halfway between the first version (too wild) and session 3 (too still).

**Where it lives:** sideways feel is in `sway` and `wind` in `src/config.js`; the motion is `moveSideways` in `src/state.js`. Mote placing and pull are the `mote...` and `pull` numbers in `src/config.js`, used by `src/motes.js`. Storm rules are in `src/storm.js`, weather art in `src/weather.js`.

**Adding scenery:** anything in the world must move with `game.cam` (times a parallax) and repeat forever. Only the moon, milky way and afterglow stay fixed.

**Dev helper:** `?start=5000` begins at that altitude without reading or writing the save.

**Not built yet:** Paper upgrade (storm resistance); flock lanterns; the ending (the lantern just stops at 10,000 m) and a way to restart.

**Needs checking:** Cody's feel for the sway, gusts and mote pull; frame rate and gestures on real phones. If it's slow, first drop a row from `ROWS` in `src/sky.js`, then lower the streak count in `drawBlow` in `src/weather.js`. Simulated play time is about 34 minutes when reacting to most warnings, about 41 when careless, and 71 if the player never holds. Simulated catch per row of motes: about 1.2 drifting, 0.8 holding, 0.9 just after a gust. More motes means a faster climb, so `flameCostGrowth` was raised to balance it. Retune when Paper exists.

**Decided:** no offline progress for the jam.
