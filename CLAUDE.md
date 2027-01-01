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
Session 6: playable start to finish. Cody's playtest led to a new layer plan in `DESIGN.md` (one signature thing per layer), and fixes to storms and the Aurora.

**Works:** sky and art for all six layers, hold/drift/auto-rise, motes and their pull, Flame upgrade, flame as fuel, gusts, rain, lightning, sinking, tips, HUD, saving, `?trailer=1`, a following camera and endless sky. Layer-name banners, the ending, the end screen with Play Again, and `?debug=1`. New: the warning ring, big storm tips that stay until the player has let go twice (`game.rode`, `lessons` in `src/config.js`), 5-second gusts, a calm Aurora of 700 m.

**Where it lives:** sideways feel is in `sway` and `wind` in `src/config.js`; the motion is `moveSideways` in `src/state.js`. Mote placing and pull are the `mote...` and `pull` numbers in `src/config.js`, used by `src/motes.js`. Storm rules are in `src/storm.js`, weather art in `src/weather.js`. The ending is `src/ending.js`, timed by `ending` in `src/config.js`; the banner and end screen are in `src/hud.js`.

**The ending:** it starts at 7,700 m, where the Stars begin, so nobody steers through the Stars and there are no motes there. A finished save reopens into the ending until Play Again is pressed. Anything that moves the lantern elsewhere must go through `moved()` in `src/main.js`.

**Adding scenery:** anything in the world must move with `game.cam` (times a parallax) and repeat forever. Only the moon, milky way, afterglow and the constellation stay fixed.

**Dev helpers:** `?debug=1` adds buttons that jump to any layer. `?start=5000` begins at that altitude; `?start=7690` is just before the ending. Neither reads or writes the save.

**Saves:** `version: 2` since the Aurora shrank; `migrate` in `src/state.js` moves older saves.

**Next:** build the signatures in `DESIGN.md`, one layer per session, starting with the Dusk Meadow. Paper Fins (steering) come with the Cloud Sea.

**Not built yet:** every signature, buff and debuff; Paper Fins; flock lanterns. `game.flock` is saved and the ending already draws and counts it, but nothing raises it, so "Lanterns gathered" always says 1.

**Needs checking:** Cody's feel for the new storm length, ring and hint, the Aurora's length, sway and mote pull; whether sinking to the start of the layer is too harsh; frame rate and gestures on real phones. If it's slow, first drop a row from `ROWS` in `src/sky.js`, then lower the streak count in `drawBlow` in `src/weather.js`. One simulated climb that reacts to warnings took about 29 minutes: 5, 7, 8, 7, then under 2 in the Aurora. Retune when signatures exist.

**Decided:** no offline progress for the jam.
