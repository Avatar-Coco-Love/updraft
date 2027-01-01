// Updraft: the rules of fuel, gusts, rain and lightning, and the flame going out.
// No drawing here; weather.js and lantern.js show what this file decides.
(function (U) {
  'use strict';
  const C = U.config;
  const clamp = U.sky.art.clamp, smooth = U.sky.art.smooth;

  let wait = null;      // seconds until the next event; null = not scheduled yet
  let event = null;     // the layer weather the current event started with
  let clock = 0;        // seconds into the current stage
  let heldFor = 0;      // seconds of the current gust spent holding
  let taught = false;   // the meadow's first gust has come
  let fall = null;      // { from, to, seconds } while sinking
  let rainClock = Math.random() * 100;

  const create = () => ({ rain: 0, wind: 0, kind: '', stage: '', k: 0, force: 1, side: 1, seed: 0 });
  const layerOf = (game) => C.layers[U.layerIndexAt(game.alt)];
  const schedule = (w) => { wait = w.every * (0.7 + Math.random() * 0.6); };

  // Only a held flame is exposed: letting go always makes a hit small, and so does a Tailwind.
  const exposed = (game) => game.holding && !U.tailwind.on(game);
  const exposure = (game) => C.driftCost + (1 - C.driftCost) * (exposed(game) ? game.boost : 0);

  function endEvent(W) {
    W.kind = W.stage = '';
    W.k = 0;
    event = null;
  }

  // Still learning this danger: see `lessons` in config.js.
  const learning = (game, kind) => game.rode[kind] < C.lessons[kind];

  // The first strikes cannot put the flame out, whether or not the player lets go for them.
  const spared = (game, kind) => (kind === 'bolt' ? game.rode.met < C.lessons.bolt : learning(game, kind));

  // Lightning finds a lantern that is holding: it is stunned and thrown down, as well as burned.
  function strike(game) {
    const cost = event.bolt * exposure(game);
    if (exposure(game) < 0.4) game.rode.bolt++;
    else {
      game.struck = 1;
      game.boost = 0;
    }
    hurt(game, game.fuel < C.fuelLow ? cost : Math.min(cost, game.fuel - C.fuelEmbers));   // only a low flame can go out
    game.rode.met++;
  }

  function hurt(game, amount) {
    if (event.deadly && !spared(game, game.weather.kind)) {
      game.fuel = Math.max(0, game.fuel - amount);
      if (game.fuel === 0) goOut(game);
    } else {
      game.fuel = Math.max(Math.min(game.fuel, C.fuelEmbers), game.fuel - amount);
    }
  }

  function goOut(game) {
    const to = layerOf(game).start, depth = game.alt - to;
    fall = { from: game.alt, to, seconds: Math.min(C.sinkTime[1], Math.max(C.sinkTime[0], depth / 300)) };
    game.out = true;
    game.sink = game.tailwind = game.rush = 0;
    U.soaked.reset(game);
    endEvent(game.weather);
  }

  // Sinks to the start of the layer, then the flame catches again.
  function sink(game, dt) {
    game.sink = Math.min(1, game.sink + dt / fall.seconds);
    game.alt = fall.from + (fall.to - fall.from) * smooth(0, 1, game.sink);
    if (game.sink < 1) return;
    game.alt = fall.to;
    game.out = false;
    game.sink = 0;
    game.fuel = 1;
    fall = null;
    wait = C.calmAfterRelight;
    U.motes.reset();       // the way back up is lit again
    U.embers.reset();
  }

  // Calls off the event in progress.
  function calm(game) {
    if (event) endEvent(game.weather);
  }

  // Forgets any event or fall in progress, for when the lantern is moved elsewhere.
  function reset(game) {
    endEvent(game.weather);
    game.weather.wind = game.weather.rain = 0;
    game.out = false;
    game.sink = game.tailwind = game.rush = game.jolt = game.struck = 0;
    U.soaked.reset(game);
    U.chase.reset(game);
    fall = null;
    wait = null;
    taught = false;
  }

  // The meadow's one gentle gust. It starts during a good hold, so letting go means something.
  function firstGustDue(game, first) {
    if (!first || taught || !learning(game, 'gust') || game.alt < first.from || game.alt > first.by + 10) return false;
    return game.alt >= first.by || (game.holding && game.boost > 0.7 && game.fuel > 0.5);
  }

  function beginEvent(W, w, kind) {
    event = w;
    clock = heldFor = 0;
    W.kind = kind;
    W.stage = 'warn';
    W.force = w.force || 1;
    W.side = Math.random() < 0.5 ? -1 : 1;
    W.seed++;
  }

  function stepEvent(game, layer, dt) {
    const W = game.weather, w = layer.weather, first = layer.firstGust;
    if (W.kind && !w && event !== first) endEvent(W);   // risen out of the storm into a calm layer
    if (!W.kind && firstGustDue(game, first)) {
      taught = true;
      beginEvent(W, first, 'gust');
    }
    if (!W.kind) {
      if (!w) { wait = null; return; }
      if (wait === null) schedule(w);
      if (U.chase.on(game)) {                // a chase has its own strikes, and a rest after it
        wait = Math.max(wait, C.chase.rest);
        if (U.chase.boltDue(game)) beginEvent(W, w, 'bolt');
        return;
      }
      wait -= dt;
      if (U.tailwind.on(game)) wait = Math.max(wait, 1.5);   // never cuts a rush short
      if (wait > 0) return;
      beginEvent(W, w, Math.random() < w.bolts ? 'bolt' : 'gust');
      schedule(w);
    }

    const bolt = W.kind === 'bolt', warning = W.stage === 'warn';
    const length = warning ? (bolt ? C.boltWarn : C.gustWarn) : (bolt ? C.boltHit : C.gustHit);
    clock += dt;
    W.k = clamp(clock / length);

    if (warning) {
      if (W.k < 1) return;
      clock = 0;
      W.stage = 'hit';
      W.k = 0;
      if (bolt) strike(game);
      return;
    }
    if (!bolt) {
      if (exposed(game)) heldFor += dt;
      hurt(game, event.gust * exposure(game) * dt / length);
    }
    if (!W.kind || W.k < 1) return;      // a hit that put the flame out has already ended
    if (!bolt && heldFor < 0.3 * length) game.rode.gust++;
    endEvent(W);
  }

  function windNow(W) {
    if (W.kind !== 'gust') return 0;
    if (W.stage === 'warn') return 0.15 * smooth(0.3, 1, W.k);
    const swell = 0.72 + 0.28 * Math.cos((W.k - 0.12) * 2 * Math.PI * 2.5);   // three surges
    return Math.max(0.15 * (1 - W.k), smooth(0, 0.1, W.k) * smooth(1, 0.8, W.k) * swell);
  }

  function step(game, dt) {
    const W = game.weather, layer = layerOf(game), w = layer.weather;

    // Showers come and go over about a minute, and swell in over a few seconds.
    rainClock += dt;
    const shower = smooth(-0.35, 0.45, Math.sin(rainClock * 0.11) + 0.35 * Math.sin(rainClock * 0.29));
    W.rain += ((w ? w.rain * shower : 0) - W.rain) * (1 - Math.exp(-dt / 2.5));
    if (W.rain < 0.002) W.rain = 0;

    if (game.out) {
      sink(game, dt);
    } else {
      U.soaked.step(game, w, dt);
      if (game.chase.phase === 'caught') {
        // the storm has hold of the flame: see chase.js
      } else if (game.warm > 0) {
        U.embers.kindle(game, dt);
      } else if (game.holding && U.tailwind.on(game)) {
        // the wind does the lifting, and no flame is burned
      } else if (game.holding) {
        const burn = C.fuelBurn * (1 + C.rainBurn * W.rain);
        game.fuel = Math.max(Math.min(game.fuel, C.fuelEmbers), game.fuel - burn * dt);
      } else {
        // Rain keeps a resting flame low: it recovers up to this, and a stronger one is beaten down to it.
        const most = 1 - (w && w.dim ? w.dim * W.rain : 0);
        if (game.fuel < most) game.fuel = Math.min(most, game.fuel + C.fuelRest * (1 - C.rainRest * W.rain) * dt);
        else game.fuel = Math.max(most, game.fuel - C.rainDim * dt);
      }
      stepEvent(game, layer, dt);
    }
    W.wind += (windNow(W) - W.wind) * (1 - Math.exp(-dt / 0.08));
  }

  // Downward push in m/s. Drifting lanterns ride most of it out.
  const push = (game) => (event
    ? event.push * game.weather.wind * (C.driftPush + (1 - C.driftPush) * (game.holding ? game.boost : 0)) : 0)
    + C.strike.knock * U.state.speedAt(game.flame, 0) * game.struck * game.struck;

  // How far a strike has thrown the lantern down the screen, in px.
  const dip = (game, view) => C.strike.dip * view.scale * Math.sin(Math.PI * Math.sqrt(1 - game.struck)) * (game.struck > 0 ? 1 : 0);

  // Sideways push in m/s, right positive. It carries every lantern, held or drifting:
  // it is the sign of danger, and costs nothing by itself.
  const sidePush = (game) => event && game.weather.kind === 'gust'
    ? event.push * game.weather.wind * game.weather.side : 0;

  // The rain is holding the flame down.
  const dimmed = (game) => {
    const w = layerOf(game).weather;
    return !!(w && w.dim) && game.weather.rain > 0.4;
  };

  // How much of a hold turns into lift: all of it until the flame runs low.
  const lift = (game) => game.boost * clamp(game.fuel / C.fuelLow);

  // Where a save should resume: a sinking lantern has already lost its height.
  // One in the ending resumes at the foot of the Stars, and plays the ending again.
  const restingAlt = (game) => (fall ? fall.to : game.ending ? U.ending.starsStart : game.alt);
  const restingFuel = (game) => (fall ? 1 : game.fuel);

  U.storm = { create, reset, calm, step, goOut, dip, learning, exposed, exposure, push, sidePush, dimmed, lift, restingAlt, restingFuel };
})(window.Updraft = window.Updraft || {});
