# Updraft (working title)

**Pitch:** An idle game about a paper lantern rising through the sky. Calm but tense. One-touch controls. Ends when you reach the stars, about 30 to 45 minutes of natural play.

## Core loop
1. The lantern rises slowly on its own (idle).
2. **Hold** anywhere (touch, mouse button, or Space) to catch the updraft and rise faster, burning the flame down. **Let go** to drift while the flame recovers. The rhythm is hold, release, and read the sky.
3. Collect **light motes** floating in the sky.
4. Spend light on upgrades:
   - **Flame:** rise speed.
   - **Paper:** storm resistance.
   - **New lanterns:** join your flock, trail behind you, and earn light passively.

## Sideways movement
- **Calm by default.** The lantern stays near the centre with a very slow, slight sway, and a faint breeze carries it along.
- **Only wind moves it sideways.** There is no steering. A storm gust shoves it hard to one side, so strong sideways movement always means danger.
- **The sky has no walls.** The camera follows the lantern, and the clouds, hills, motes and weather continue forever in both directions.

## Sky layers (in order)
Each layer changes the sky colors and adds a bit more danger.

1. Dusk Meadow
2. Cloud Sea
3. Rain Belt
4. Storm Crown
5. Aurora
6. Stars (the ending)

## Tension
- **The flame is the fuel.** One strength, shown by the flame itself and a thin bar. Holding burns it and drifting restores it. A low flame lifts poorly, so short holds with rests beat holding on. Holding alone never puts it out; only weather can.
- **Every danger is announced, and hurts as much as you are holding.** Let go in time and it does little.
  - **Gusts** push down and sideways, and drain the flame. Being carried sideways costs nothing by itself. Gentle ones in the Cloud Sea teach the warning and can't put the flame out. They are dangerous from the Rain Belt up to the Aurora.
  - **Rain** (Rain Belt, Storm Crown) makes holding burn faster and resting slower.
  - **Lightning** (Storm Crown) builds as a glow in the cloud, then strikes once.
  - The Dusk Meadow and the Stars are calm.
- If the flame goes out, you sink back to the start of the current layer but keep your light and upgrades. The flame then relights at full strength, and the motes on the way back up return.
- No harsh game over.

## Ending
Reaching the Stars, where your flock becomes a constellation. An end screen shows total time and lanterns gathered.

## Look
Procedural canvas art only: gradients, glow, parallax clouds, particles. Warm lantern glow against a shifting sky. It must look great in a screen recording.

## Trailer mode
Adding `?trailer=1` to the URL hides all HUD/UI for clean recording.

## Out of scope
Offline progress (revisit after the jam), accounts, ads, in-app purchases, multiplayer, and external art assets.
