# Updraft (working title)

**Pitch:** An idle game about a paper lantern rising through the sky. Calm but tense. One-touch controls. Ends when you reach the stars, about 30 minutes of natural play.

## Core loop
1. The lantern rises slowly on its own (idle).
2. **Hold** anywhere (touch, mouse button, or Space) to catch the updraft and rise faster, burning the flame down. **Let go** to drift while the flame recovers. The rhythm is hold, release, and read the sky.
3. Collect **light motes** floating in the sky. Most lie in or near the lantern's path, so a normal climb gathers plenty. The lantern gently pulls in nearby motes, and pulls harder while you are **not** holding, so letting go to rest is also how you gather light.
4. Spend light on upgrades:
   - **Flame:** rise speed.
   - **Paper Fins** (planned, 2 or 3 levels, unlocks in the Cloud Sea): gentle steering. See Sideways movement.
   - Lanterns are not bought: you free lost ones on the way up (planned). They join your flock, trail behind you, and earn light passively.

## Sideways movement
- **Calm by default.** The lantern sways slowly and clearly from side to side around the centre, and a faint breeze carries it along.
- **No steering at first.** Beyond the sway, only wind moves it sideways. A storm gust shoves it hard to one side, so a sudden shove always means danger.
- **Paper Fins (planned) add gentle steering.** While holding, slide the finger or mouse left or right (or use the arrow keys) and the lantern leans that way; each level leans harder. Letting go in a storm also lets go of the steering, so the wind still matters.
- **Gusts are a chance too.** Some motes float off to the sides, where only the wind can take you.
- **The sky has no walls.** The camera follows the lantern, and the clouds, hills, motes and weather continue forever in both directions.

## Sky layers (in order)
Each layer changes the sky colors, and its name shows briefly as a banner when you enter it. Each layer also has **one signature thing** to do, so no two feel alike. The climb builds to the Storm Crown, then rests. Signatures are built one layer per session; the "Now" column says what exists today.

| # | Layer | Height | Mood | Signature | Now |
|---|---|---|---|---|---|
| 1 | **Dusk Meadow** | 0 to 1,000 m | Calm tutorial | Lost lanterns to free, which join the flock. Fireflies to collect. One very gentle first gust that teaches "let go!" | Calm climb only |
| 2 | **Cloud Sea** | 1,000 to 2,800 m | First speed rush | Updraft rings that boost you, and bird flocks to avoid. **Paper Fins** unlock here | Gentle gusts, which teach letting go until the meadow does |
| 3 | **Rain Belt** | 2,800 to 4,800 m | Keep the flame alive | Rain dims the flame; warm ember pockets refill it | Rain and gusts |
| 4 | **Storm Crown** | 4,800 to 7,000 m | The climax | The storm chases from below, with lightning strikes and warning flashes | Gusts, lightning, rain |
| 5 | **Aurora** | 7,000 to 7,700 m | Calm reward, under 2 minutes | Aurora ribbons to ride for speed. Never any storms | Calm, short climb |
| 6 | **Stars** | from 7,700 m | The ending | The constellation | Built |

Rules for every signature:
- It can be played with one thumb, and is announced before it matters.
- Missing a good thing costs nothing. Hitting a bad thing costs flame or speed, never a game over.
- Intense moments are short, and followed by a rest.

### Buffs and debuffs (planned)
Short, and always visible on the lantern itself. Each arrives with the layer that uses it.
- **Tailwind** (from updraft rings and aurora ribbons): a few seconds of much faster rising that burns no flame.
- **Spark magnet** (from fireflies): the lantern's pull on motes reaches much farther for a while.
- **Soaked** (from heavy rain): heavier, so it rises slower until an ember pocket or a dry spell dries it.

## Tension
- **The flame is the fuel.** One strength, shown by the flame itself and a thin bar. Holding burns it and drifting restores it. A low flame lifts poorly, so short holds with rests beat holding on. Holding alone never puts it out; only weather can.
- **Every danger is announced, and hurts as much as you are holding.** Let go in time and it does little.
  - **Gusts** push down and sideways, and drain the flame. Being carried sideways costs nothing by itself. Gentle ones in the Cloud Sea teach the warning and can't put the flame out. They are dangerous in the Rain Belt and Storm Crown. A gust gives about 3 seconds of warning, then blows in swells for about 5.
  - **Rain** (Rain Belt, Storm Crown) makes holding burn faster and resting slower.
  - **Lightning** (Storm Crown) builds as a glow in the cloud, then strikes once.
  - **The warning ring** closes in on the lantern before every gust and strike: thick and coral while you hold, thin and pale once you let go. The sky darkens under a gust too.
  - **The first storms teach.** A large "Let go!" shows until you have let go for two gusts, and the same again for two lightning strikes. Until then that danger can't put the flame out.
  - The Dusk Meadow, the Aurora and the Stars are calm.
- If the flame goes out, you sink back to the start of the current layer but keep your light and upgrades. The flame then relights at full strength, and the motes on the way back up return.
- No harsh game over.

## Ending
Reaching the Stars starts the ending by itself. The lantern glides up out of your hands, gathers into light, and becomes a lantern-shaped constellation, with one more star for each lantern in the flock. An end screen then shows total time and lanterns gathered (yours included). **Play Again** starts a brand-new climb: light and upgrades reset.

## Look
Procedural canvas art only: gradients, glow, parallax clouds, particles. Warm lantern glow against a shifting sky. It must look great in a screen recording.

## Trailer mode
Adding `?trailer=1` to the URL hides all HUD/UI for clean recording.

## Debug mode
Adding `?debug=1` to the URL shows buttons that jump to any layer. It never reads or writes the save.

## Out of scope
Offline progress (revisit after the jam), accounts, ads, in-app purchases, multiplayer, and external art assets.
