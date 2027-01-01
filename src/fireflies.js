// Updraft: fireflies. Small swarms float in the lantern's path. Touching one gives the Spark
// Magnet: its fireflies circle the lantern, which pulls motes from much farther away. They
// leave one by one, so the last of them shows the magnet running out.
(function (U) {
  'use strict';
  const C = U.config, F = C.fireflies, A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash } = A;

  const COUNT = 14;            // fireflies in a swarm
  const shade = A.glow(48, [40, 34, 62], 1.2);
  const halo = A.glow(64, [190, 240, 84], 1.7);
  const core = A.glow(24, [250, 255, 205], 0.9);
  const haze = A.glow(128, [150, 232, 96], 1.5);   // light around a whole swarm, so it shows from afar
  const dusk = A.glow(128, [34, 44, 62], 1.3);

  const swarms = new Map();    // altitude -> world px, while near the screen
  const taken = new Set();     // altitudes already collected on this climb
  let from = null;             // where the circling swarm was met: { x: world px, alt }
  let age = 0, seen = false;   // seconds since then; a swarm is ahead

  const sizeOf = (view) => view.playW / 390;
  const screenX = (x, view, game) => view.cx + x - game.cam;
  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  function update(dt, view, game) {
    game.magnet = Math.max(0, game.magnet - dt);
    age += dt;
    seen = false;
    for (const alt of F.alts) {
      if (taken.has(alt)) continue;
      const y = screenY(alt, view, game);
      if (game.ending || y < -90 * view.scale || y > view.h + 90 * view.scale) { swarms.delete(alt); continue; }
      if (!swarms.has(alt)) swarms.set(alt, U.state.pathAhead(game, view, alt - game.alt));
      if (game.out) continue;
      const dx = game.x - screenX(swarms.get(alt), view, game), d = Math.hypot(dx, y - view.lanternY);
      if (d < F.reach * sizeOf(view)) swarms.set(alt, swarms.get(alt) + dx * (1 - Math.exp(-dt * 1.2)));   // curious
      if (d < F.touch * sizeOf(view)) {
        from = { x: swarms.get(alt), alt };
        age = 0;
        game.magnet = F.seconds;
        taken.add(alt);
        swarms.delete(alt);
      } else if (y > 50 * view.scale && y < view.lanternY) seen = true;
    }
  }

  // How strongly the magnet pulls, 0..1. It eases away at the end.
  const pull = (game) => smooth(0, 1.5, game.magnet);

  function drawFly(ctx, x, y, s, t, seed, alpha) {
    const blink = 0.45 + 0.55 * smooth(-0.5, 0.6, Math.sin(t * (1.6 + hash(seed, 3)) + seed * 2.4));
    ctx.globalAlpha = 0.5 * alpha;                 // a dusky shade, so the light shows on a pale sky
    A.blit(ctx, shade, x, y, 32 * s, 32 * s);
    ctx.globalAlpha = blink * alpha;
    A.blit(ctx, halo, x, y, 44 * s, 44 * s);
    A.blit(ctx, core, x, y, 13 * s, 13 * s);
  }

  // Each firefly's own wandering path around the middle of its swarm.
  const swarmX = (i, t) => Math.sin(t * (0.5 + hash(i, 11) * 0.5) + i * 2.2) * (18 + hash(i, 12) * 44);
  const swarmY = (i, t) => Math.cos(t * (0.45 + hash(i, 13) * 0.5) + i * 1.3) * (14 + hash(i, 14) * 34);

  function draw(ctx, view, game, t) {
    const s = view.scale;
    swarms.forEach((wx, alt) => {
      const x = screenX(wx, view, game), y = screenY(alt, view, game);
      ctx.globalAlpha = 0.45;
      A.blit(ctx, dusk, x, y, 240 * s, 200 * s);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.62 + 0.18 * Math.sin(t * 2.2);
      A.blit(ctx, haze, x, y, 230 * s, 190 * s);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < COUNT; i++) drawFly(ctx, x + swarmX(i, t) * s, y + swarmY(i, t) * s, s, t, i, 1);
    });
    if (from && game.magnet > 0 && !game.ending) {
      const x0 = screenX(from.x, view, game), y0 = screenY(from.alt, view, game);
      for (let i = 0; i < COUNT; i++) {
        const left = game.magnet - (i / COUNT) * F.seconds * 0.8;      // seconds until this one leaves
        if (left <= 0) continue;
        const k = smooth(0, 0.9, age - i * 0.05), a = t * (1.1 + hash(i, 15) * 0.5) + i / COUNT * TAU;
        const r = (58 + hash(i, 16) * 20 + (1 - clamp(left)) * 50) * s;
        const x = lerp(x0 + swarmX(i, t) * s, game.x + Math.cos(a) * r, k);
        const y = lerp(y0 + swarmY(i, t) * s, view.lanternY + Math.sin(a) * r * 0.8, k);
        drawFly(ctx, x, y, s, t, i, clamp(left));
      }
    }
    ctx.globalAlpha = 1;
  }

  // For when the lantern is moved elsewhere.
  function restart() {
    swarms.clear();
    taken.clear();
    from = null;
    seen = false;
  }

  // The tip that fits what is happening here, if any.
  const tip = (game) => (game.magnet > F.seconds - 6 ? 'magnet' : seen ? 'flies' : '');

  U.fireflies = { update, draw, restart, pull, tip };
})(window.Updraft = window.Updraft || {});
