// Updraft: game state, saving, the flame upgrade, and lantern motion.
(function (U) {
  'use strict';
  const C = U.config;

  const num = (v, min, max, fallback) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

  function create(saved) {
    const s = saved && typeof saved === 'object' ? saved : {};
    return {
      alt: num(s.alt, 0, C.topAlt, 0),
      light: Math.floor(num(s.light, 0, 1e9, 0)),
      flame: Math.floor(num(s.flame, 0, 200, 0)),
      time: num(s.time, 0, 1e9, 0),
      motes: Math.floor(num(s.motes, 0, 1e9, 0)),
      fuel: num(s.fuel, C.fuelEmbers, 1, 1),
      holding: false, boost: 0, speed: 0, x: 0, tilt: 0, sway: 0,
      out: false, sink: 0, weather: U.storm.create(),
      trailer: false,
    };
  }

  function load() {
    try {
      return create(JSON.parse(localStorage.getItem(C.saveKey)));
    } catch (e) {
      return create(null);   // storage blocked, or the save is unreadable
    }
  }

  function save(game) {
    try {
      localStorage.setItem(C.saveKey, JSON.stringify({
        alt: U.storm.restingAlt(game), fuel: U.storm.restingFuel(game),
        light: game.light, flame: game.flame, time: game.time, motes: game.motes,
      }));
      return true;
    } catch (e) {
      return false;
    }
  }

  const flameCost = (level) => Math.round(C.flameBaseCost * Math.pow(C.flameCostGrowth, level));
  const canBuyFlame = (game) => game.light >= flameCost(game.flame);

  function buyFlame(game) {
    if (!canBuyFlame(game)) return false;
    game.light -= flameCost(game.flame);
    game.flame++;
    return true;
  }

  // Rise speed in m/s. boost: 0 drifting, 1 fully held on a strong flame.
  const speedAt = (level, boost) =>
    C.idleSpeed * (1 + C.flameStep * level) * (1 + (C.holdMultiplier - 1) * boost);

  // One step of lantern motion: weather, rise, then the automatic side-to-side sway.
  function step(game, view, dt) {
    const held = game.holding && !game.out;
    const ease = held ? C.boostIn : C.boostOut;
    game.boost += ((held ? 1 : 0) - game.boost) * (1 - Math.exp(-dt / ease));

    const before = game.alt;
    U.storm.step(game, dt);   // while the flame is out, this moves the lantern
    if (game.out) {
      game.speed = dt > 0 ? (game.alt - before) / dt : 0;
      game.time += dt;
    } else if (game.alt < C.topAlt) {
      // A gust can push you down, but never back into the layer below.
      const floor = C.layers[U.layerIndexAt(game.alt)].start;
      game.speed = speedAt(game.flame, U.storm.lift(game)) - U.storm.push(game);
      game.alt = Math.min(C.topAlt, Math.max(floor, game.alt + game.speed * dt));
      game.time += dt;
    } else {
      game.speed = 0;
    }

    game.sway = (game.sway + dt * 2 * Math.PI / C.swayPeriod) % (2 * Math.PI);
    game.x = view.cx + Math.sin(game.sway) * view.playW * C.swayWidth;
    game.tilt = Math.cos(game.sway) * 0.11 * (1 - 0.35 * game.boost)    // leans into its travel
      + Math.sin(game.time * 13) * 0.13 * game.weather.wind             // shudders in a gust
      + Math.sin(game.time * 2.2) * 0.12 * Math.sin(Math.PI * game.sink);
  }

  U.state = { create, load, save, flameCost, canBuyFlame, buyFlame, speedAt, step };
})(window.Updraft = window.Updraft || {});
