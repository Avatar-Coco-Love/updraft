// Updraft: the ending. Reaching the Stars takes the lantern out of the player's hands:
// it glides up, gathers into a point of light, and scatters into a constellation in
// the shape of a lantern, with one more star for each lantern in the flock.
(function (U) {
  'use strict';
  const C = U.config.ending, A = U.sky.art;
  const { clamp, lerp, smooth, hash } = A;
  const starsStart = U.config.layers[U.config.layers.length - 1].start;

  // The figure, in units of its own half height: [x, y, size].
  const FIGURE = [
    [-0.34, -1.00, 1.0], [0.38, -0.96, 0.8],      // crown
    [0.76, -0.55, 1.1], [0.61, 0.08, 0.75], [0.40, 0.60, 1.0],
    [0.02, 0.93, 1.7],                            // the flame, brightest of all
    [-0.43, 0.63, 0.85], [-0.60, 0.04, 1.0], [-0.73, -0.60, 0.8],
  ];
  const LINES = [[5, 4], [5, 6], [4, 6], [4, 3], [6, 7], [3, 2], [7, 8], [2, 1], [8, 0], [0, 1]];
  const MAX_FLOCK = 24;        // more stars than this would crowd the sky

  const halo = A.glow(128, [255, 190, 110], 2.2);
  const pale = A.glow(64, [214, 226, 255], 2);
  const core = A.glow(32, [255, 250, 232], 1.1);

  let curtain = 0;             // 0..1 darkness over everything, for starting again
  let onLeave = null;

  function begin(game) {
    U.storm.reset(game);
    game.ending = { time: 0, from: game.alt, speed: Math.max(0, game.speed), lantern: 1, settle: 0 };
  }

  // Moves the lantern while the ending plays. Returns false once it has been left.
  function step(game, dt) {
    const E = game.ending;
    E.time += dt;
    // A smooth glide that starts at whatever speed the lantern arrived with.
    const u = clamp(E.time / C.glide), before = game.alt;
    game.alt = E.from + E.speed * C.glide * u * (1 - u) * (1 - u) + (Math.max(C.alt, E.from) - E.from) * u * u * (3 - 2 * u);
    game.speed = dt > 0 ? (game.alt - before) / dt : 0;
    E.settle = smooth(0, C.gather, E.time);
    E.lantern = 1 - smooth(C.gather, C.scatter, E.time);

    if (!onLeave) return;
    curtain = Math.min(1, curtain + dt / 0.9);
    if (curtain < 1) return;
    const done = onLeave;
    onLeave = null;
    done();
  }

  // Darkens the sky, then calls fn to start again. The dark lifts by itself.
  function leave(fn) { if (!onLeave) onLeave = fn; }
  const cancel = () => { onLeave = null; };

  const spot = { x: 0, y: 0, size: 1 };
  function place(i, view) {
    const r = Math.min(view.h * 0.19, view.playW * 0.33), cx = view.cx, cy = view.h * 0.29;
    if (i < FIGURE.length) {
      spot.x = cx + FIGURE[i][0] * r; spot.y = cy + FIGURE[i][1] * r; spot.size = FIGURE[i][2];
    } else {                   // the flock streams from the flame, up and around the lantern
      const j = i - FIGURE.length, a = 1.25 - (j + 1) * 0.13;
      const reach = 1.12 + (hash(j, 7) - 0.5) * 0.14;
      spot.x = cx + Math.cos(a) * reach * r; spot.y = cy + Math.sin(a) * reach * r;
      spot.size = 0.5 + hash(j, 8) * 0.25;
    }
    return spot;
  }

  const arrival = (i) => C.scatter + 1.1 + (i < FIGURE.length ? i * 0.12 : 1.4 + (i - FIGURE.length) * 0.1);

  function drawFigure(ctx, view, game, t) {
    const E = game.ending, s = view.scale;
    ctx.globalCompositeOperation = 'lighter';

    // The lantern's light swelling as it gathers, then letting go.
    const swell = smooth(C.gather, C.scatter, E.time) * (1 - smooth(C.scatter, C.scatter + 1.3, E.time));
    if (swell > 0.01) {
      ctx.globalAlpha = swell * 0.9;
      const z = (190 + 260 * smooth(C.scatter - 0.3, C.scatter + 1.2, E.time)) * s;
      A.blit(ctx, halo, game.x, view.lanternY, z, z);
      A.blit(ctx, core, game.x, view.lanternY, 34 * s * swell, 34 * s * swell);
    }
    if (E.time < C.scatter - 0.2) return;

    // Lines join up once both of their stars are home.
    ctx.strokeStyle = '#ffdcae';
    ctx.lineWidth = 1.3 * s;
    LINES.forEach(([a, b], i) => {
      const k = smooth(0, 0.9, E.time - C.scatter - 2.2 - i * 0.16);
      if (!k) return;
      const p = place(a, view), ax = p.x, ay = p.y;
      place(b, view);
      const gap = 9 * s / Math.hypot(spot.x - ax, spot.y - ay);      // stop short of the stars
      ctx.globalAlpha = 0.5 * k;
      ctx.beginPath();
      ctx.moveTo(lerp(ax, spot.x, gap), lerp(ay, spot.y, gap));
      ctx.lineTo(lerp(ax, spot.x, gap + (1 - 2 * gap) * k), lerp(ay, spot.y, gap + (1 - 2 * gap) * k));
      ctx.stroke();
    });

    for (let i = 0, n = FIGURE.length + Math.min(MAX_FLOCK, game.flock); i < n; i++) {
      const home = arrival(i), k = smooth(home - 1.3, home, E.time);
      if (!k) continue;
      place(i, view);
      const bow = Math.sin(k * Math.PI) * (hash(i, 5) - 0.5) * 150 * s;
      const x = lerp(game.x, spot.x, k) + bow, y = lerp(view.lanternY, spot.y, k);
      const land = E.time > home ? Math.exp(-(E.time - home) * 2.5) : 0;      // a small flare on arriving
      const z = spot.size * s * (1 + land * 0.8) * (0.93 + 0.07 * Math.sin(t * 1.9 + i * 2.3));
      ctx.globalAlpha = 0.8 * Math.min(1, k * 5);
      A.blit(ctx, halo, x, y, 58 * z, 58 * z);
      A.blit(ctx, pale, x, y, 46 * z, 2.6 * z);                   // a faint cross
      A.blit(ctx, pale, x, y, 2.6 * z, 46 * z);
      ctx.globalAlpha = Math.min(1, k * 5);
      A.blit(ctx, core, x, y, 13 * z, 13 * z);
    }
  }

  function draw(ctx, view, game, t, dt) {
    if (game.ending) drawFigure(ctx, view, game, t);
    ctx.globalCompositeOperation = 'source-over';
    if (curtain > 0) {
      ctx.globalAlpha = smooth(0, 1, curtain);
      ctx.fillStyle = '#0b0920';
      ctx.fillRect(0, 0, view.w, view.h);
      if (!onLeave) curtain = Math.max(0, curtain - dt / 1.2);
    }
    ctx.globalAlpha = 1;
  }

  const showScreen = (game) => !!game.ending && !onLeave && game.ending.time > C.screen;

  U.ending = { starsStart, begin, step, leave, cancel, draw, showScreen };
})(window.Updraft = window.Updraft || {});
