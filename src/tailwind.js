// Updraft: the Tailwind. A few seconds of very fast rising that burns no flame. Whatever gives
// it calls give(); this file holds its feel (speed, camera) and its art (rushing air, ribbons).
(function (U) {
  'use strict';
  const C = U.config, T = C.tailwind, A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash } = A;
  const wrap = (v, n) => ((v % n) + n) % n;
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // A line of rushing air: white, with a slate edge so it also shows on pale cloud.
  const line = A.pixels(24, 256, (x, y, out) => {
    const v = y / 255, d = Math.abs(x - 11.5), body = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.7)), 1.4);
    const white = Math.exp(-d * d / 7), edge = Math.exp(-d * d / 40) * 0.22, a = white + edge * (1 - white);
    out[0] = lerp(52, 255, white / a); out[1] = lerp(66, 248, white / a); out[2] = lerp(112, 232, white / a);
    out[3] = a * body;
  });
  const warm = A.glow(128, [255, 206, 130], 1.6);
  const flash = A.glow(128, [255, 246, 220], 1.5);

  let run = 0;                 // how far the air has rushed by, in screens
  let kick = 9;                // seconds since the last one began
  let lastCam = null, slid = 0;

  function give(game, seconds) {
    game.tailwind = Math.max(game.tailwind, seconds);
    kick = 0;
  }

  // Called before the lantern moves. rush eases in fast and out gently.
  function step(game, dt) {
    game.tailwind = Math.max(0, game.tailwind - dt);
    const on = game.tailwind > 0;
    game.rush += ((on ? 1 : 0) - game.rush) * (1 - Math.exp(-dt / (on ? T.easeIn : T.easeOut)));
    if (!on && game.rush < 0.003) game.rush = 0;
    kick += dt;
    run += dt * lerp(0.5, 2.1, game.rush);
  }

  // Rise speed in m/s, from what it would be without the Tailwind.
  const speed = (game, normal) => lerp(normal, U.state.speedAt(game.flame, 1) * T.speed, game.rush);

  // How far up the screen the lantern has surged, in px: a leap, then the camera catches up.
  const surge = (game, view) => (calm.matches ? 0.3 : 1) * T.surge * view.scale * game.rush * (0.35 + 0.65 * smooth(1.6, 0.25, kick));

  // The camera's zoom: a quick punch in, then a slow release.
  const zoom = (game) => (calm.matches ? 1 : 1 + T.zoom * game.rush * (0.4 + 0.6 * smooth(1.3, 0.15, kick)));

  function drawLines(ctx, view, game, front) {
    const s = view.scale, n = front ? 7 : Math.round(24 + view.w / 24);
    for (let i = 0; i < n; i++) {
      const id = front ? i + 200 : i, z = front ? 1.9 + hash(id, 1) * 0.8 : 0.45 + hash(id, 1) * 0.9;
      const h = (150 + 210 * z) * s, w = (front ? 34 : 11 + 12 * z) * s, span = view.h + h;
      const far = (hash(id, 2) + run * (0.55 + z * 0.6)) * span, lap = Math.floor(far / span);
      const x = wrap(hash(id, 3 + lap * 5) * (view.w + 60) - slid * z, view.w + 60) - 30;
      const clear = smooth(20 * s, 90 * s, Math.abs(x - game.x));      // leave the lantern in the open
      ctx.globalAlpha = game.rush * clear * (front ? 0.3 : 0.45 + hash(id, 4) * 0.5);
      if (ctx.globalAlpha > 0.01) ctx.drawImage(line, x - w / 2, far % span - h, w, h);
    }
  }

  // Ribbons of wind wound around the lantern, trailing below it. They unwind as time runs out.
  function drawRibbons(ctx, view, game, t, front) {
    const s = view.scale, left = clamp(game.tailwind / T.seconds), long = (70 + 190 * left) * s, N = 26;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < N; i++) {
        const v = i / N, a = v * 7.5 - t * 11 + k * TAU / 3;
        if ((Math.sin(a + 0.15) > 0) !== front) continue;           // the near half passes in front
        const at = (u) => {
          const b = u * 7.5 - t * 11 + k * TAU / 3, r = lerp(50, 16, u) * s;
          return [game.x - Math.sin(game.tilt) * u * long + Math.cos(b) * r, view.lanternY - 34 * s + u * (long + 60 * s) + Math.sin(b) * r * 0.3];
        };
        const p = at(v), q = at(v + 1 / N), fade = Math.sin(Math.PI * Math.min(1, v * 1.2 + 0.12)) * game.rush;
        for (const [width, style, alpha] of [[8, '#ffd896', 0.3], [3.4, '#fffaea', 0.95]]) {
          ctx.globalAlpha = Math.max(0, fade) * alpha * (front ? 1 : 0.55);
          ctx.strokeStyle = style;
          ctx.lineWidth = width * (1 - v * 0.6) * s;
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
          ctx.stroke();
        }
      }
    }
  }

  function drawBack(ctx, view, game, t) {
    if (lastCam !== null) slid += game.cam - lastCam;
    lastCam = game.cam;
    if (game.rush < 0.01) return;
    const s = view.scale;
    drawLines(ctx, view, game, false);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * game.rush;                                // a wake of light below
    A.blit(ctx, warm, game.x, view.lanternY + 130 * s, 130 * s, 420 * s);
    const k = clamp(kick / 0.5);
    if (k < 1 && !calm.matches) {
      ctx.globalAlpha = 0.75 * (1 - k) * (1 - k);
      A.blit(ctx, flash, game.x, view.lanternY, (260 + 520 * k) * s, (260 + 520 * k) * s);
    }
    ctx.globalCompositeOperation = 'source-over';
    drawRibbons(ctx, view, game, t, false);
    ctx.globalAlpha = 1;
  }

  function drawFront(ctx, view, game, t) {
    if (game.rush < 0.01) return;
    drawRibbons(ctx, view, game, t, true);
    drawLines(ctx, view, game, true);
    ctx.globalAlpha = 1;
  }

  // The Tailwind is carrying the lantern: nothing can hit it, and holding burns nothing.
  const on = (game) => game.tailwind > 0;

  U.tailwind = { give, step, speed, surge, zoom, on, drawBack, drawFront };
})(window.Updraft = window.Updraft || {});
