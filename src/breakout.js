// Updraft: breaking out of the Storm Crown. A ceiling of black cloud lies across the top of the
// layer. The lantern climbs up through it, and bursts out into the clear sky of the Aurora.
(function (U) {
  'use strict';
  const C = U.config, K = C.chase.ceiling, A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash } = A;
  const wrap = (v, n) => ((v % n) + n) % n;
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const flash = A.glow(192, [226, 255, 236], 1.3);
  const green = A.glow(128, [96, 240, 184], 1.4);
  const ring = A.pixels(256, 256, (x, y, out) => {
    const d = Math.hypot(x - 127.5, y - 127.5) / 128;
    out[0] = 214; out[1] = 255; out[2] = 226;
    out[3] = Math.exp(-Math.pow((d - 0.86) / 0.035, 2)) + 0.35 * smooth(0.45, 0.86, d) * smooth(0.9, 0.86, d);
  });

  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  // The ceiling stays put in the world: rows of billows from its underside up to its top.
  function drawCeiling(ctx, view, game, t, front) {
    const s = view.scale, top = screenY(K.to, view, game), foot = screenY(K.from, view, game);
    if (foot < -150 * s || top > view.h + 150 * s) return;
    if (!front && foot > top) {
      const g = ctx.createLinearGradient(0, top, 0, foot), edge = Math.min(0.4, 90 * s / (foot - top));
      g.addColorStop(0, 'rgba(14,12,30,0)');
      g.addColorStop(edge, 'rgba(14,12,30,1)');
      g.addColorStop(1 - edge, 'rgba(14,12,30,1)');
      g.addColorStop(1, 'rgba(14,12,30,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, top, view.w, foot - top);
    }
    const gap = (front ? 300 : 112) * s, rows = Math.max(1, Math.round((foot - top) / gap)), step = (front ? 230 : 128) * s;
    const p = front ? 1.1 : 0.9, margin = 190 * s, n = Math.ceil((view.w + margin * 2) / step), span = n * step;
    for (let r = rows; r >= 0; r--) {                         // from the foot up, so the top edge is crisp
      const y0 = lerp(top, foot, r / rows), crown = r === 0 && !front;
      if (y0 < -170 * s || y0 > view.h + 170 * s) continue;
      for (let i = 0; i < n; i++) {
        const id = i + r * 97 + (front ? 5000 : 0), z = (front ? 300 : 240) * s * (0.8 + hash(id, 1) * 0.5);
        const x = wrap((i + hash(id, 2)) * step - game.cam * p + t * (r % 2 ? 11 : -9) * s, span) - margin;
        const y = y0 + ((hash(id, 3) - 0.5) * 46 + Math.sin(t * 0.9 + id) * 7) * s + (crown ? 40 * s : 0);
        if (x < -z / 2 || x > view.w + z / 2) continue;
        const set = crown || r === rows ? U.wall.billows.pale : U.wall.billows.dark;
        ctx.globalAlpha = front ? 0.42 : 1;
        A.blit(ctx, set[id % set.length], x, y, z, z);
      }
    }
    if (!front) {                                            // the aurora lights the ceiling from above
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5;
      A.blit(ctx, green, view.cx, top, view.w * 2, 260 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }

  const drawBack = (ctx, view, game, t) => drawCeiling(ctx, view, game, t, false);

  function drawFront(ctx, view, game, t) {
    drawCeiling(ctx, view, game, t, true);
    const age = game.chase.out, s = view.scale;
    if (age > 2.4) return;
    // Torn cloud flung outward, with one soft flash and a ring of light.
    const k = clamp(age / 1.5), out = 1 - Math.pow(1 - k, 3);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + hash(i, 1) * 0.4, d = (60 + 420 * out * (0.6 + hash(i, 2) * 0.6)) * s, z = (90 + 130 * hash(i, 3)) * (1 - 0.4 * k) * s;
      ctx.globalAlpha = 0.8 * (1 - k);
      if (ctx.globalAlpha > 0.01) A.blit(ctx, U.wall.billows.dark[i % 3], game.x + Math.cos(a) * d, view.lanternY + (Math.sin(a) * d * 0.8 + 260 * k * k * s), z, z);
    }
    ctx.globalCompositeOperation = 'lighter';
    const burst = smooth(0, 0.06, age) * Math.exp(-age * 2.4) * (calm.matches ? 0.25 : 1), wide = Math.max(view.w, view.h);
    ctx.globalAlpha = burst * 0.6;
    A.blit(ctx, flash, game.x, view.lanternY, wide * (1.1 + out), wide * (1.1 + out));
    ctx.globalAlpha = 0.9 * (1 - k) * (1 - k);
    A.blit(ctx, ring, game.x, view.lanternY, (80 + 1100 * out) * s, (80 + 1100 * out) * s);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  U.breakout = { drawBack, drawFront };
})(window.Updraft = window.Updraft || {});
