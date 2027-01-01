// Updraft: getting wet. Heavy rain in the Rain Belt slowly wets the paper; once it is wet
// through, the lantern is Soaked, and rises slower until an ember pocket or a dry spell dries it.
// game.wet builds first and shows on the paper, so being Soaked never comes as a surprise.
(function (U) {
  'use strict';
  const C = U.config, S = C.soaked, A = U.sky.art;
  const { clamp, smooth, hash } = A;

  const bead = A.glow(24, [214, 234, 250], 1);
  const steam = A.glow(96, [236, 240, 246], 1.4);
  let puff = 9;                // seconds since an ember pocket dried a wet lantern
  let puffs = 0;               // how wet it was, which is how much steam there is

  // weather: this layer's weather, or undefined where it is calm.
  function step(game, weather, dt) {
    puff += dt;
    const rain = weather && weather.soak ? game.weather.rain : 0;
    if (game.warm > 0) game.wet = Math.max(0, game.wet - dt / 0.5);
    else if (rain > S.from) game.wet = Math.min(1, game.wet + rain * dt / weather.soak);
    else game.wet = Math.max(0, game.wet - dt / S.dry);
    if (game.wet >= 1) game.soaked = true;
    else if (game.wet <= 0) game.soaked = false;
    game.heavy += ((game.soaked ? 1 : 0) - game.heavy) * (1 - Math.exp(-dt / 0.6));
  }

  // Share of the usual rise speed that is left.
  const drag = (game) => 1 - S.slow * game.heavy;

  // Called as an ember pocket warms the lantern.
  function dried(game) {
    puff = 0;
    puffs = smooth(0.1, 0.8, game.wet);
  }

  function reset(game) {
    game.wet = game.heavy = game.warm = 0;
    game.soaked = false;
    puff = 9;
  }

  // Water beading on the paper and dripping off it, and steam as it dries.
  function draw(ctx, view, game, t) {
    if (game.ending) return;
    const s = view.scale;
    if (game.wet > 0.15) {
      const n = Math.round(3 + 9 * game.wet);
      for (let i = 0; i < n; i++) {
        const far = t * (0.55 + hash(i, 21) * 0.5) * (0.7 + 0.5 * game.heavy) + hash(i, 22), lap = Math.floor(far), k = far - lap;
        // Down the paper, hang at the rim for a moment, then fall.
        const run = clamp(k / 0.55), fall = clamp((k - 0.62) / 0.38), side = (hash(i, 23 + lap * 3) - 0.5) * 2;
        const along = -34 + 66 * run, wide = 31 - 11 * run * run;
        const c = Math.cos(game.tilt), d = Math.sin(game.tilt), lx = side * wide, ly = along + 200 * fall * fall;
        const x = game.x + (lx * c - along * d) * s, y = view.lanternY + (ly + lx * d) * s;
        ctx.globalAlpha = smooth(0, 0.12, k) * (1 - fall) * smooth(0.1, 0.5, game.wet);
        A.blit(ctx, bead, x, y, (5 + 1.5 * game.heavy) * s, (8 + 15 * fall) * s);
      }
    }
    if (puff < 1.8 && puffs > 0.01) {
      for (let i = 0; i < 9; i++) {
        const k = clamp((puff - hash(i, 31) * 0.4) / 1.4), out = Math.sqrt(k);
        if (k <= 0 || k >= 1) continue;
        const a = i / 9 * Math.PI * 2 + hash(i, 32), z = (34 + 60 * out) * s;
        ctx.globalAlpha = puffs * 0.42 * Math.sin(Math.PI * Math.pow(k, 0.6));
        A.blit(ctx, steam, game.x + Math.cos(a) * (24 + 48 * out) * s, view.lanternY + (Math.sin(a) * (30 + 30 * out) + 30 * k) * s, z, z);
      }
    }
    ctx.globalAlpha = 1;
  }

  U.soaked = { step, drag, dried, reset, draw };
})(window.Updraft = window.Updraft || {});
