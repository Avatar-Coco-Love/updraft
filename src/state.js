// Updraft: game state, saving, the upgrades, and lantern motion.
(function (U) {
  'use strict';
  const C = U.config;

  const num = (v, min, max, fallback) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

  const count = (v) => Math.floor(num(v, 0, 1e6, 0));

  // Places in lost.alts, each at most once.
  const freedIn = (list) => (Array.isArray(list) ? C.lost.alts.map((alt, i) => i).filter((i) => list.includes(i)) : []);

  function create(saved) {
    const s = saved && typeof saved === 'object' ? saved : {};
    const freed = freedIn(s.freed), rode = s.rode || {};
    return {
      alt: num(s.alt, 0, C.topAlt, 0),
      light: Math.floor(num(s.light, 0, 1e9, 0)),
      flame: Math.floor(num(s.flame, 0, 200, 0)),
      time: num(s.time, 0, 1e9, 0),
      motes: Math.floor(num(s.motes, 0, 1e9, 0)),
      fins: Math.floor(num(s.fins, 0, C.fins.levels.length, 0)),
      freed, flock: freed.length, magnet: 0,
      tailwind: 0, rush: 0, steer: 0, jolt: 0, struck: 0,
      wet: 0, soaked: false, heavy: 0, warm: 0,
      rode: { gust: count(rode.gust), bolt: count(rode.bolt), met: Math.max(count(rode.met), count(rode.bolt)) },
      fuel: num(s.fuel, C.fuelEmbers, 1, 1),
      holding: false, boost: 0, speed: 0, x: 0, tilt: 0, sway: 0,
      wander: 0, slide: 0, cam: 0,
      out: false, sink: 0, weather: U.storm.create(), chase: U.chase.create(), ending: null,
      trailer: false,
    };
  }

  // Saves from before the Aurora was shortened (no version) had it from 7,000 to 9,200 m.
  // Keep the same share of the Aurora climbed, and finished climbs finished.
  function migrate(s) {
    if (s && !s.version && s.alt > 7000) {
      const stars = U.ending.starsStart;
      s.alt = s.alt >= 9200 ? stars : 7000 + (s.alt - 7000) / 2200 * (stars - 7000);
    }
    return s;
  }

  function load() {
    try {
      return create(migrate(JSON.parse(localStorage.getItem(C.saveKey))));
    } catch (e) {
      return create(null);   // storage blocked, or the save is unreadable
    }
  }

  function save(game) {
    try {
      localStorage.setItem(C.saveKey, JSON.stringify({
        version: 2,
        alt: U.storm.restingAlt(game), fuel: U.storm.restingFuel(game),
        light: game.light, flame: game.flame, time: game.time, motes: game.motes,
        fins: game.fins, freed: game.freed, rode: game.rode,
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

  // Paper Fins: the next level, or undefined once they are full.
  const nextFins = (game) => C.fins.levels[game.fins];
  const finsUnlocked = (game) => game.fins > 0 || game.alt >= C.fins.from;
  const canBuyFins = (game) => finsUnlocked(game) && !!nextFins(game) && game.light >= nextFins(game).cost;

  function buyFins(game) {
    if (!canBuyFins(game)) return false;
    game.light -= nextFins(game).cost;
    game.fins++;
    return true;
  }

  // Rise speed in m/s. boost: 0 drifting, 1 fully held on a strong flame.
  const speedAt = (level, boost) =>
    C.idleSpeed * (1 + C.flameStep * level) * (1 + (C.holdMultiplier - 1) * boost);

  // The calm air's sideways speed at a moment of game time, px/s on a 390px column.
  const breezeAt = (time) =>
    C.wind.breeze * (0.75 * Math.sin(time * 0.043 + 0.9) + 0.25 * Math.sin(time * 0.117));

  // Where the lantern's path will be after rising `metres` more, in world px, if no gust
  // comes. Assumes a mix of holding and drifting.
  function pathAhead(game, view, metres) {
    const seconds = Math.max(0, metres) / speedAt(game.flame, 0.4);
    return game.wander + breezeAt(game.time + seconds / 2) * seconds * view.playW / 390;
  }

  // Sideways motion: the wind carries the lantern, and the camera follows it.
  // The sway is added on top, so the camera does not cancel it out.
  function moveSideways(game, view, dt) {
    const size = view.playW / 390, S = C.sway, W = C.wind;
    // Fins only bite while holding, so letting go in a storm lets go of the steering too.
    const fins = game.fins && !game.ending && !game.out ? C.fins.levels[game.fins - 1].speed : 0;
    game.steer += ((fins ? U.input.steer() : 0) * game.boost - game.steer) * (1 - Math.exp(-dt / 0.12));
    const wind = (breezeAt(game.time) + W.gust * U.storm.sidePush(game) + fins * game.steer) * size;
    game.slide += (wind - game.slide) * (1 - Math.exp(-dt / W.catchUp));
    game.wander += game.slide * dt;
    game.cam += (game.wander - game.cam) * (1 - Math.exp(-dt / W.camera));

    game.sway = (game.sway + dt * 2 * Math.PI / S.period) % (2 * Math.PI);
    const gale = Math.max(-1, Math.min(1, game.slide / (W.gust * 13 * size || 1)));   // 13 m/s is the strongest push
    const still = game.ending ? 1 - game.ending.settle : 1;           // comes to rest for the ending
    const sway = S.width * size * (1 - (1 - S.inGust) * Math.abs(gale)) * still;
    game.x = view.cx + game.wander - game.cam + Math.sin(game.sway) * sway;
    game.tilt = Math.cos(game.sway) * S.tilt * still * (1 - 0.35 * game.boost)
      + game.steer * 0.1
      + Math.sin(game.time * 22) * 0.2 * game.jolt                     // rocked by birds
      + Math.sin(game.time * 19) * 0.45 * game.struck * game.struck      // reels from lightning
      + Math.sin(game.time * 15) * 0.3 * Math.exp(-game.chase.hit * 1.3)   // tumbled by the storm wall
      + gale * W.lean                                                 // leans the way it is blown
      + Math.sin(game.time * 13) * 0.08 * game.weather.wind * game.weather.force           // shudders in a gust
      + Math.sin(game.time * 2.2) * 0.12 * Math.sin(Math.PI * game.sink);
  }

  // One step of lantern motion: weather, rise, then sideways.
  function step(game, view, dt) {
    game.struck = Math.max(0, game.struck - dt / C.strike.seconds);
    const held = game.holding && !game.out && !game.ending && game.struck <= 1 - C.strike.stun;
    const ease = held ? C.boostIn : C.boostOut;
    game.jolt = Math.max(0, game.jolt - dt / 0.9);
    U.tailwind.step(game, dt);
    game.boost += ((held ? 1 : 0) - game.boost) * (1 - Math.exp(-dt / ease));

    if (game.ending) {
      U.ending.step(game, dt);
      moveSideways(game, view, dt);
      return;
    }

    const before = game.alt;
    U.storm.step(game, dt);   // while the flame is out, this moves the lantern
    if (game.out) {
      game.speed = dt > 0 ? (game.alt - before) / dt : 0;
      game.time += dt;
    } else {
      // A gust can push you down, but never back into the layer below.
      const floor = C.layers[U.layerIndexAt(game.alt)].start;
      const rise = speedAt(game.flame, U.storm.lift(game)) * U.soaked.drag(game) - U.storm.push(game);
      game.speed = U.tailwind.speed(game, U.chase.speed(game, rise));
      game.alt = Math.min(C.topAlt, Math.max(floor, game.alt + game.speed * dt));
      game.time += dt;
      if (game.alt >= U.ending.starsStart) U.ending.begin(game);
    }
    U.chase.step(game, dt);

    moveSideways(game, view, dt);
  }

  U.state = { create, load, save, flameCost, canBuyFlame, buyFlame, nextFins, finsUnlocked, canBuyFins, buyFins, speedAt, pathAhead, step };
})(window.Updraft = window.Updraft || {});
