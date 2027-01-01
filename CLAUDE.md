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
Session 11: playable start to finish. After Cody's playtest, lightning and the storm wall now have real consequences, and the flame sits inside the lantern.

**Works:** sky and art for all six layers, hold/drift/auto-rise, motes and their pull, Flame upgrade, flame as fuel, gusts, rain, lightning, sinking, tips, HUD, saving, `?trailer=1`, a following camera and endless sky. Layer-name banners, the ending, the end screen with Play Again, and `?debug=1`. The warning ring, and big storm tips that stay until the player has let go for 1 gust and 2 bolts (`game.rode`, `lessons` in `src/config.js`). Only the first 2 bolts are harmless to the flame's life, counted by `rode.met`, let go for or not.

**Where it lives:** sideways feel is in `sway` and `wind` in `src/config.js`; the motion is `moveSideways` in `src/state.js`. Mote placing and pull are the `mote...` and `pull` numbers in `src/config.js`, used by `src/motes.js`. Storm rules are in `src/storm.js`, weather art in `src/weather.js`. The ending is `src/ending.js`, timed by `ending` in `src/config.js`; the banner and end screen are in `src/hud.js`.

**The meadow:** lost lanterns and the flock are `src/flock.js`, fireflies and the magnet `src/fireflies.js`; heights and timings are `lost`, `flock`, `fireflies`, `pull.magnet` and the meadow's `firstGust` in `src/config.js`. Saves keep `freed` (places in `lost.alts`, so only add to its end); `game.flock` is its length.

**The Cloud Sea:** rings are `src/rings.js`, birds `src/birds.js`; all numbers are `rings`, `birds`, `tailwind` and `fins` in `src/config.js`. `src/tailwind.js` holds the rush's speed, camera and art; anything can start one with `U.tailwind.give(game, seconds)`, so the Aurora's ribbons should use it. The camera surge moves `view.lanternY` away from `view.restY`. Birds aim at a holding lantern until they come into view, then fly straight; in tests, always holding was always hit and letting go within half a second nearly never was. Steering is `steer` in `src/input.js`, and only bites while holding.

**The Rain Belt:** pockets are `src/embers.js`, Soaked is `src/soaked.js`; numbers are `embers`, `soaked`, `rainDim`, and `dim` and `soak` in the layer's weather, in `src/config.js`. Only layers with `dim` and `soak` have those effects, so the Storm Crown has neither. In simulated climbs without steering, about 17 of 23 pockets were caught and the lantern was Soaked for a fifth of the layer; with level 1 fins, about 21.

**The Storm Crown:** rules are `src/chase.js`, the wall's art `src/wall.js`, the cloud ceiling and breakout `src/breakout.js`; all numbers are `chase` in `src/config.js`. Difficulty is mostly each chase's `pace`, in times the drifting speed, so it is equal at every flame level. `storm.js` starts no gusts during a chase and asks `U.chase.boltDue` for its strikes. Being caught is `struggle` in `chase.js` and `chase.caught` in the config: the flame drains until the player holds long enough. The light torn loose is `src/scatter.js` (`chase.scatter`). The closing dark, heartbeat and crawling lightning are in `src/wall.js`.

**Lightning:** `strike` in `src/storm.js` and in the config. `game.struck` runs 1 to 0 after a held hit and drives the knock, stun, dip, shake and sparks. A hit only puts out a flame below `fuelLow`.

**Simulated Storm Crown climbs:** careful players are caught about once at most and never lose the flame. Ones who miss a quarter of the strikes are struck 3 to 4 times, caught about 3 times, and rarely lose it. One who never holds, even when caught, can no longer get through; one who never lets go loses the flame again and again. Times for the layer: about 6.5 minutes at flame 20, 9 at flame 12, 5 at flame 28; 7.5, 11 and 6.5 for the sloppier player.

**Storm art:** nothing in a clearing storm may move up the screen; it reads as falling.

**The ending:** it starts at 7,700 m, where the Stars begin, so nobody steers through the Stars and there are no motes there. A finished save reopens into the ending until Play Again is pressed. Anything that moves the lantern elsewhere must go through `moved()` in `src/main.js`.

**Adding scenery:** anything in the world must move with `game.cam` (times a parallax) and repeat forever. Only the moon, milky way, afterglow and the constellation stay fixed.

**Pausing:** `src/pause.js`. While paused, the frame loop in `src/main.js` stops stepping and drawing; it only redraws after a resize.

**Dev helpers:** `?debug=1` adds an icon that opens a menu: jump to any layer, or get 100 light. `?start=5000` begins at that altitude; `?start=7690` is just before the ending. Neither reads or writes the save. Jumping to the meadow brings its lanterns, fireflies and first gust back.

**Saves:** `version: 2` since the Aurora shrank; `migrate` in `src/state.js` moves older saves.

**Next:** build the signatures in `DESIGN.md`, one layer per session, next the Aurora: ribbons to ride for speed.

**Not built yet:** the Aurora's signature.

**Needs checking:** how the new strikes, the struggle and the scattered light feel, and whether losing the flame high in the Storm Crown (back to 4,800 m) is too much; how tense the chases feel, and the frame rate inside the cloud ceiling on a real phone (the heaviest few seconds in the game; if slow, widen `gap` and `step` in `src/breakout.js`). The aurora curtain has a hard vertical edge in places, from before the chase was built. Cody's feel for the Rain Belt (simulated players who let go to rest never lost their flame there, so it may be too kind), and pausing on a real phone; the rush, the birds' fairness, fin strength and prices (40, 110, 240); the clearing storm and firefly count; freeing lanterns, the magnet, the first gust and the flock's income; the storm length, ring and hint, the Aurora's length, sway and mote pull; whether sinking to the start of the layer is too harsh; frame rate and gestures on real phones. If it's slow, first drop a row from `ROWS` in `src/sky.js`, then lower the streak count in `drawBlow` in `src/weather.js`. One simulated climb that reacts to warnings took about 25.5 minutes: 5, 5, 7, 6.5, then under 2 in the Aurora. Retune when all signatures exist.

**Decided:** no offline progress for the jam.
