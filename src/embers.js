// Updraft: warm ember pockets, the Rain Belt's signature. Glowing coals adrift in the rain.
// Flying through one refills the flame and dries the lantern. A missed one costs nothing.
(function (U) {
  'use strict';
  const C = U.config, E = C.embers, A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, hash } = A;

  const COALS = 11, SPARKS = 9;
  const aura = A.glow(256, [255, 122, 40], 1.5);     // wide warmth, which shows through the rain
  const heart = A.glow(128, [255, 196, 104], 1.5);
  const shade = A.glow(128, [58, 18, 30], 1.2);
  const coal = A.glow(48, [255, 104, 34], 1.3);
  const core = A.glow(24, [255, 240, 196], 0.9);

  const places = new Map();    // place in E.list -> world px, while near the screen
  const taken = new Map();     // place -> seconds since it was flown through
  let seen = false;

  const screenX = (x, view, game) => view.cx + x - game.cam;
  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  function update(dt, view, game) {
    const size = view.playW / 390, s = view.scale;
    // They float in the same air, so a gust carries them along with the lantern.
    const wind = C.wind.gust * U.storm.sidePush(game) * size * E.windborne;
    seen = false;
    taken.forEach((age, i) => taken.set(i, age + dt));
    E.list.forEach(([alt, side], i) => {
      const y = screenY(alt, view, game);
      if (game.ending || y < -130 * s || y > view.h + 130 * s) { places.delete(i); return; }
      if (!places.has(i)) places.set(i, U.state.pathAhead(game, view, alt - game.alt) + side * size);
      if (taken.has(i) || game.out) return;
      const dx = game.x - screenX(places.get(i), view, game), d = Math.hypot(dx, y - view.lanternY);
      let move = wind * dt;
      if (d < E.reach * size) move += dx * (1 - Math.exp(-dt * 0.6));     // drawn to the flame
      places.set(i, places.get(i) + move);
      if (d < E.touch * size) {
        taken.set(i, 0);
        U.soaked.dried(game);
        game.warm = E.warm;
        U.particles.burst(game.x, view.lanternY, 12);
      } else if (y > 30 * s && y < view.lanternY) seen = true;
    });
  }

  // While warm, the flame climbs back to full. Called by storm.js in place of the rain's effect.
  function kindle(game, dt) {
    game.warm = Math.max(0, game.warm - dt);
    game.fuel = Math.min(1, game.fuel + dt / (E.warm * 0.8));
  }

  function drawPocket(ctx, x, y, s, t, i, age) {
    const gone = age === undefined ? 0 : clamp(age / 0.5), alpha = (1 - gone) * (1 - gone), grow = 1 + gone * 0.8;
    const beat = 0.9 + 0.1 * Math.sin(t * 2.1 + i * 1.7);
    ctx.globalAlpha = 0.5 * alpha;
    A.blit(ctx, shade, x, y, 190 * s, 180 * s);
    ctx.globalAlpha = 0.6 * alpha * beat;
    A.blit(ctx, aura, x, y, 330 * s * grow, 310 * s * grow);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6 * alpha * beat;
    A.blit(ctx, aura, x, y, 440 * s * grow, 410 * s * grow);
    ctx.globalAlpha = 0.28 * alpha * beat;
    A.blit(ctx, heart, x, y, 130 * s * grow, 120 * s * grow);
    ctx.globalCompositeOperation = 'source-over';     // added light would melt the coals into one blob
    for (let j = 0; j < COALS; j++) {                // coals circling slowly, each breathing
      const a = t * (0.3 + hash(j, 41) * 0.35) + j / COALS * TAU + i, r = (12 + hash(j, 42) * 42) * grow;
      const px = x + Math.cos(a) * r * s, py = y + Math.sin(a) * r * 0.8 * s;
      const hot = 0.6 + 0.4 * Math.sin(t * (1.6 + hash(j, 43)) + j * 2.3), z = (11 + hash(j, 44) * 10) * s;
      ctx.globalAlpha = alpha * lerp(0.7, 1, hot);
      A.blit(ctx, coal, px, py, z * 1.9, z * 1.9);
      ctx.globalAlpha = alpha * hot;
      A.blit(ctx, core, px, py, z * 0.75, z * 0.75);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < SPARKS; j++) {               // sparks lifting out of it
      const k = (t * (0.35 + hash(j, 45) * 0.3) + hash(j + i * 7, 46)) % 1;
      const px = x + ((hash(j, 47) - 0.5) * 80 + Math.sin(t * 2 + j * 2) * 8) * s, py = y + (34 - k * 120) * s;
      ctx.globalAlpha = alpha * Math.sin(k * Math.PI) * 0.9;
      A.blit(ctx, coal, px, py, 13 * s, 13 * s);
      A.blit(ctx, core, px, py, 4.5 * s, 4.5 * s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function draw(ctx, view, game, t) {
    const s = view.scale;
    places.forEach((wx, i) => {
      const x = screenX(wx, view, game), age = taken.get(i);
      if (age > 0.5 || x < -220 * s || x > view.w + 220 * s) return;
      drawPocket(ctx, x, screenY(E.list[i][0], view, game), s, t, i, age);
    });
    if (game.warm > 0 && !game.ending) {             // the warmth it takes along
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 * Math.sin(Math.PI * clamp(game.warm / E.warm));
      A.blit(ctx, aura, game.x, view.lanternY, 420 * s, 420 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  // After sinking, the pockets on the way back up glow again.
  const reset = () => taken.clear();

  // For when the lantern is moved elsewhere.
  function restart() {
    reset();
    places.clear();
    seen = false;
  }

  // The tip that fits what is happening here, if any.
  const tip = (game) => (seen ? 'ember' : game.soaked && !game.warm ? 'soaked' : U.storm.dimmed(game) ? 'rain' : '');

  U.embers = { update, kindle, draw, reset, restart, tip };
})(window.Updraft = window.Updraft || {});
