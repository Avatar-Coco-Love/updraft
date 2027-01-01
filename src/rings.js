// Updraft: updraft rings, the Cloud Sea's signature. Hoops of rising air float on the way up,
// some beside the path. Rising through one gives the Tailwind. A missed one costs nothing.
(function (U) {
  'use strict';
  const C = U.config, R = C.rings, A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, smooth, hash } = A;

  const WIDE = 66, TALL = 21;  // half sizes of the hoop, seen from a little below
  const shine = A.glow(128, [255, 232, 178], 1.5);
  const shade = A.glow(128, [44, 56, 104], 1.3);

  const places = new Map();    // place in R.list -> world px, while near the screen
  const taken = new Map();     // place -> seconds since it was flown through, on this climb
  let seen = false, lastAlt = null;

  const screenX = (x, view, game) => view.cx + x - game.cam;
  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  function update(dt, view, game) {
    const size = view.playW / 390, from = lastAlt === null ? game.alt : lastAlt;
    lastAlt = game.alt;
    seen = false;
    taken.forEach((age, i) => taken.set(i, age + dt));
    R.list.forEach(([alt, side], i) => {
      const y = screenY(alt, view, game);
      if (game.ending || y < -90 * view.scale || y > view.h + 90 * view.scale) { places.delete(i); return; }
      if (!places.has(i)) places.set(i, U.state.pathAhead(game, view, alt - game.alt) + side * size);
      if (taken.has(i) || game.out) return;
      const off = Math.abs(screenX(places.get(i), view, game) - game.x);
      if (from < alt && game.alt >= alt && off < R.reach * size) {
        taken.set(i, 0);
        U.tailwind.give(game, C.tailwind.seconds);
        U.particles.burst(game.x, view.lanternY, 8);
      } else if (y > 40 * view.scale && y < view.lanternY) seen = true;
    });
  }

  // Half a hoop: the far half is drawn behind the lantern, the near half in front.
  function drawHalf(ctx, x, y, s, t, i, near, grow, alpha) {
    const start = near ? 0 : Math.PI, w = WIDE * s * grow, h = TALL * s * grow;
    for (const [width, style, a, dy] of [[11, '#34406e', 0.2, 2], [6, '#ffdc94', 0.55, 0], [2.6, '#fffdf2', 1, 0]]) {
      ctx.globalAlpha = a * alpha * (near ? 1 : 0.7);
      ctx.strokeStyle = style;
      ctx.lineWidth = width * s;
      ctx.beginPath();
      ctx.ellipse(x, y + dy * s, w, h, 0, start, start + Math.PI);
      ctx.stroke();
    }
    for (let j = 0; j < 5; j++) {                    // loose threads of air racing round it
      const a = (t * (2.2 + hash(j, 3)) + j * TAU / 5 + i) % TAU;
      if ((Math.sin(a + 0.4) > 0) !== near) continue;
      const out = 1.1 + hash(j, 5) * 0.16;
      ctx.globalAlpha = 0.8 * alpha;
      ctx.strokeStyle = '#fff8e0';
      ctx.lineWidth = 1.7 * s;
      ctx.beginPath();
      ctx.ellipse(x, y + (hash(j, 6) - 0.5) * 12 * s, w * out, h * out, 0, a, a + 0.8);
      ctx.stroke();
    }
  }

  // Wisps climbing through the hoop, which say "up".
  function drawLift(ctx, x, y, s, t, i) {
    ctx.lineCap = 'round';
    for (let j = 0; j < 7; j++) {
      const k = (t * (0.75 + hash(j, 7) * 0.4) + hash(j + i * 9, 8)) % 1, px = x + (j / 6 - 0.5) * WIDE * 1.5 * s;
      const py = y + (50 - k * 130) * s, show = Math.sin(k * Math.PI);
      for (const [width, style, a] of [[5, '#34406e', 0.16], [2.2, '#fff6dc', 0.85]]) {
        ctx.globalAlpha = a * show;
        ctx.strokeStyle = style;
        ctx.lineWidth = width * s;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - (12 + 20 * show) * s);
        ctx.stroke();
      }
    }
  }

  function each(ctx, view, game, t, near) {
    const s = view.scale;
    places.forEach((wx, i) => {
      const x = screenX(wx, view, game), y = screenY(R.list[i][0], view, game), age = taken.get(i);
      if (age > 0.6 || x < -120 * s || x > view.w + 120 * s) return;
      const gone = age === undefined ? 0 : clamp(age / 0.6), alpha = (1 - gone) * (1 - gone);
      const breath = 1 + 0.04 * Math.sin(t * 2.6 + i);
      if (!near) {
        ctx.globalAlpha = 0.4 * alpha;
        A.blit(ctx, shade, x, y, 230 * s, 120 * s);
        ctx.globalAlpha = 0.75 * alpha;
        A.blit(ctx, shine, x, y, 210 * s, 90 * s);
        if (!gone) drawLift(ctx, x, y, s, t, i);
      }
      drawHalf(ctx, x, y, s, t, i, near, breath + smooth(0, 1, gone) * 1.6, alpha);
    });
    ctx.globalAlpha = 1;
  }

  // For when the lantern is moved elsewhere.
  function restart() {
    places.clear();
    taken.clear();
    lastAlt = null;
    seen = false;
  }

  // The tip that fits what is happening here, if any.
  const tip = (game) => (U.tailwind.on(game) ? 'tailwind' : seen ? 'ring' : '');

  U.rings = {
    update, restart, tip,
    drawBack: (ctx, view, game, t) => each(ctx, view, game, t, false),
    drawFront: (ctx, view, game, t) => each(ctx, view, game, t, true),
  };
})(window.Updraft = window.Updraft || {});
