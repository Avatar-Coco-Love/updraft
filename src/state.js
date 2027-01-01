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
      holding: false, boost: 0, speed: 0, x: 0, tilt: 0, sway: 0,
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
        alt: game.alt, light: game.light, flame: game.flame, time: game.time, motes: game.motes,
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

  // Rise speed in m/s. boost: 0 drifting, 1 fully held.
  const speedAt = (level, boost) =>
    C.idleSpeed * (1 + C.flameStep * level) * (1 + (C.holdMultiplier - 1) * boost);

  // One step of lantern motion: rise, then the automatic side-to-side sway.
  function step(game, view, dt) {
    const ease = game.holding ? C.boostIn : C.boostOut;
    game.boost += ((game.holding ? 1 : 0) - game.boost) * (1 - Math.exp(-dt / ease));

    if (game.alt < C.topAlt) {
      game.speed = speedAt(game.flame, game.boost);
      game.alt = Math.min(C.topAlt, game.alt + game.speed * dt);
      game.time += dt;
    } else {
      game.speed = 0;
    }

    game.sway = (game.sway + dt * 2 * Math.PI / C.swayPeriod) % (2 * Math.PI);
    game.x = view.cx + Math.sin(game.sway) * view.playW * C.swayWidth;
    game.tilt = Math.cos(game.sway) * 0.11 * (1 - 0.35 * game.boost);   // leans into its travel
  }

  U.state = { create, load, save, flameCost, canBuyFlame, buyFlame, speedAt, step };
})(window.Updraft = window.Updraft || {});
