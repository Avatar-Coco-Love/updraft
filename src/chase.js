// Updraft: the rules of the Storm Crown's chase. A wall of storm rises from below in short bursts.
// Climb and it falls behind; rest too long and it catches the lantern, tears light loose, and drags it
// down while the flame drains. Holding breaks free; staying caught puts the flame out.
// No drawing here: see wall.js, breakout.js and scatter.js.
//
// The wall's distance is game.chase.gap: 0 touches the lantern, 1 is the foot of the screen, and
// AWAY is out of sight. It closes by how fast the lantern rises compared with its own drifting
// speed, so a chase is equally hard at every flame level.
(function (U) {
  'use strict';
  const C = U.config, K = C.chase, LIST = K.list;
  const { clamp, lerp, smooth } = U.sky.art;
  const AWAY = 1.4;

  let clock = 0;          // seconds into the phase
  let quiet = 0;          // seconds since the last chase, and since the last gust or strike
  let settled = 0;
  let next = null;        // place in the list of the next chase; null = work it out from the altitude
  let bolt = 0;           // seconds until the next strike of this chase
  let told = '';          // the tip for how the last chase ended
  let close = false;      // the wall is near enough to warn about

  // phase: '' | 'warn' | 'run' | 'caught'. power: 0..1 how far the climax has built.
  // near: eased 0..1, a chase is on. out: seconds since breaking out above the storm.
  const create = () => ({ phase: '', gap: AWAY, power: 0, near: 0, grip: 0, hit: 9, out: 99 });

  const chases = (game) => !!(C.layers[U.layerIndexAt(game.alt)].weather || {}).chase;
  const on = (game) => game.chase.phase !== '';
  const last = () => next === LIST.length - 1;

  function enter(game, phase) {
    game.chase.phase = phase;
    clock = 0;
    if (phase === '') quiet = settled = 0;
  }

  function pick(alt) {
    const i = LIST.findIndex((c) => c.at > alt);
    next = i < 0 ? LIST.length - 1 : i;
  }

  function begin(game) {
    enter(game, 'warn');
    told = '';
    bolt = K.firstBolt;
    game.chase.power = next / (LIST.length - 1);
  }

  function caught(game) {
    enter(game, 'caught');
    told = 'freed';
    game.chase.hit = 0;
    game.chase.grip = 1;
    game.fuel = Math.max(Math.min(game.fuel, C.fuelEmbers), game.fuel - K.caught.cost);
    U.scatter.spill(game);
    U.storm.calm(game);                                // a strike on its way would be one blow too many
  }

  // A struggle against the clock: the flame drains until the player holds for long enough.
  function struggle(game, dt) {
    const G = game.chase, H = K.caught, least = clock < H.grace ? Math.min(game.fuel, C.fuelEmbers) : 0;
    game.fuel = Math.max(least, game.fuel - H.drain * dt);
    if (game.holding) G.grip -= dt * game.boost * lerp(H.weak, 1, clamp(game.fuel / C.fuelLow)) / H.free;
    else G.grip = Math.min(1, G.grip + dt / H.tighten);
    if (G.grip <= 0) { G.grip = 0; end(game); }
    else if (game.fuel === 0) U.storm.goOut(game);
  }

  // It has been outrun, or has let go. The last chase comes again until the lantern breaks out.
  function end(game) {
    enter(game, '');
    if (!last()) next++;
  }

  function breakOut(game) {
    enter(game, '');
    told = '';
    next = null;
    game.chase.out = 0;
    U.tailwind.give(game, K.release);
  }

  // Called after the lantern has moved.
  function step(game, dt) {
    const G = game.chase, was = G.phase;
    G.hit += dt;
    G.out += dt;
    clock += dt;
    quiet += dt;
    settled = game.weather.kind ? 0 : settled + dt;
    if (game.out) {
      if (on(game)) enter(game, '');
      next = null;
      told = '';
    } else if (!chases(game)) {
      if (next !== null) breakOut(game);
    } else {
      if (next === null) pick(game.alt);
      const now = LIST[next];
      if (!was) {
        if (game.alt >= now.at && quiet > K.rest && settled > 1.5) begin(game);
      } else if (was === 'warn') {
        if (clock >= K.warn) enter(game, 'run');
      } else if (was === 'run') {
        bolt -= dt;
        G.gap = Math.min(K.lead, G.gap + (game.speed / U.state.speedAt(game.flame, 0) - now.pace) * dt / K.reach);
        if (G.gap <= 0) caught(game);
        else if (now.seconds && clock >= now.seconds) { told = 'outran'; end(game); }
      } else struggle(game, dt);
    }

    // Where the wall is when it is not racing: rising into view, closing over the lantern, or falling away.
    if (G.phase === 'warn') G.gap = lerp(AWAY, K.lead, smooth(0, 1, clock / K.warn));
    else if (G.phase === 'caught') G.gap += (-0.9 - G.gap) * (1 - Math.exp(-dt / 0.35));
    else if (!G.phase) G.gap = Math.min(AWAY, G.gap + dt * 0.75);
    close = G.phase === 'run' && G.gap < (close ? 0.5 : 0.36);
    G.near += ((on(game) ? 1 : 0) - G.near) * (1 - Math.exp(-dt / 0.9));
  }

  // Rise speed in m/s, from what it would be: the storm drags a caught lantern back down.
  function speed(game, normal) {
    if (game.chase.phase !== 'caught') return normal;
    return lerp(normal, -K.caught.drag * U.state.speedAt(game.flame, 0), smooth(0, 0.4, clock) * smooth(0, 0.3, game.chase.grip));
  }

  // storm.js asks this during a chase. A strike never comes too near the end, or in the ceiling.
  function boltDue(game) {
    const now = LIST[next];
    if (game.chase.phase !== 'run' || !now.bolts || bolt > 0 || game.chase.gap < K.boltGap) return false;
    if (now.seconds ? clock > now.seconds - 2.5 : game.alt > K.ceiling.from - 8) return false;
    bolt = now.bolts * (0.85 + Math.random() * 0.3);
    return true;
  }

  // For when the lantern is moved elsewhere.
  function reset(game) {
    game.chase = create();
    next = null;
    told = '';
    close = false;
    clock = quiet = settled = 0;
  }

  function tip(game) {
    const phase = game.chase.phase;
    if (phase === 'caught') return 'caught';
    if (phase === 'warn' || (phase === 'run' && clock < 2)) return 'chase';
    if (close && !game.weather.kind) return 'close';     // a strike on its way says the opposite
    if (phase || quiet > 5 || !chases(game)) return '';
    return told === 'freed' && U.scatter.any() ? 'spill' : told;
  }

  // How far the camera lifts the lantern to show the wall, in px.
  const lift = (game, view) => K.lift * view.scale * smooth(0, 1, game.chase.near);

  U.chase = { create, step, speed, on, boltDue, reset, tip, lift };
})(window.Updraft = window.Updraft || {});
