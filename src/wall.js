// Updraft: the storm wall's art. Dark cloud boiling up from below, lit from inside by lightning.
// Only reads game.chase. Each billow swells and rises for a few seconds and then melts into the
// next, so the wall churns without ever repeating.
(function (U) {
  'use strict';
  const A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash, noise, fbm } = A;
  const wrap = (v, n) => ((v % n) + n) % n;
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // A heap of round billows, lit faintly from above. tone: 0 near and black .. 1 far and violet.
  const Z = 176;
  function billow(seed, tone) {
    const lobes = [[0, 8, 48]];
    for (let i = 0; i < 15; i++) {
      const a = hash(seed, i) * TAU, r = 14 + hash(seed, i + 20) * 17, d = 20 + hash(seed, i + 40) * 30;
      lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, r]);
    }
    lobes.sort((a, b) => a[1] - b[1]);                      // lower ones sit in front
    return A.pixels(Z, Z, (x, y, out) => {
      const n = fbm(x * 0.06 + seed * 9, y * 0.06, 4) - 0.5, m = fbm(x * 0.05 + 40, y * 0.05 + seed * 5, 3) - 0.5;
      const px = x - Z / 2 + n * 26, py = y - Z / 2 + m * 26;
      let light = 0, body = 0;
      for (const [lx, ly, r] of lobes) {
        const dx = (px - lx) / r, dy = (py - ly) / r, d = Math.hypot(dx, dy);
        if (d >= 1.15) continue;
        const k = smooth(1.15, 0.8, d);
        light = lerp(light, clamp(0.34 - dy * 0.62 - dx * 0.2 + n * 0.5), k);
        body = Math.max(body, smooth(1.15, 0.55, d));
      }
      light *= light * smooth(Z * 0.95, Z * 0.2, y) * 1.4;
      out[0] = lerp(8, 78, light) + tone * 12; out[1] = lerp(7, 66, light) + tone * 9; out[2] = lerp(18, 112, light) + tone * 22;
      out[3] = body * smooth(Z / 2, Z * 0.4, Math.hypot(x - Z / 2, y - Z / 2));
    });
  }
  const dark = [1, 2, 3].map((n) => billow(n, 0)), pale = [4, 5].map((n) => billow(n, 1));

  // Lightning inside the cloud: bright at heart, broken up by the billows in front of it.
  const inside = A.pixels(224, 160, (x, y, out) => {
    const d = Math.hypot((x - 112) / 112, (y - 80) / 80), n = fbm(x * 0.035, y * 0.045, 4), heart = Math.exp(-d * d * 6);
    out[0] = lerp(128, 244, heart); out[1] = lerp(98, 232, heart); out[2] = 255;
    out[3] = Math.exp(-d * d * 3) * clamp(1 - d) * (0.25 + 1.1 * smooth(0.36, 0.66, n));
  });
  const warm = A.glow(128, [255, 160, 84], 1.5);
  const violet = A.glow(128, [136, 104, 240], 1.5);

  const coral = A.glow(128, [255, 84, 70], 1.5);

  // Darkness with a hole in it, for closing in on the lantern.
  const SHADE = [7, 5, 16];
  const hole = A.pixels(128, 128, (x, y, out) => {
    out[0] = SHADE[0]; out[1] = SHADE[1]; out[2] = SHADE[2];
    out[3] = smooth(0.24, 0.98, Math.hypot(x - 63.5, y - 63.5) / 63.5);
  });
  function closeIn(ctx, view, x, y, radius, alpha) {
    const l = Math.round(x - radius), u = Math.round(y - radius), d = Math.round(radius * 2), r = l + d, b = u + d;
    ctx.globalAlpha = alpha;
    ctx.drawImage(hole, l, u, d, d);
    ctx.fillStyle = 'rgb(' + SHADE + ')';
    if (u > 0) ctx.fillRect(0, 0, view.w, u);
    if (b < view.h) ctx.fillRect(0, b, view.w, view.h - b);
    const top = Math.max(0, u), tall = Math.min(view.h, b) - top;
    if (l > 0) ctx.fillRect(0, top, l, tall);
    if (r < view.w) ctx.fillRect(r, top, view.w - r, tall);
  }

  // How near it is to catching the lantern, 0..1, and a heartbeat that quickens with it.
  const threat = (game) => smooth(0.62, 0.06, game.chase.gap) * smooth(0.3, 0.9, game.chase.near);
  const heart = () => Math.pow(0.5 + 0.5 * Math.sin(beat), 3);

  // step, size: px between billows and across one. y: px below the crest. p: sideways parallax.
  // rise: px each billow climbs in its life. rate: lives per second.
  const ROWS = [
    { set: pale, step: 124, size: 250, y: 6,   p: 0.5, rise: 70,  rate: 0.16, wind: 9 },
    { set: dark, step: 136, size: 270, y: 62,  p: 0.7, rise: 90,  rate: 0.21, wind: -13 },
    { set: dark, step: 165, size: 300, y: 142, p: 0.9, rise: 100, rate: 0.26, wind: 17 },
  ];
  const FRONT = { set: dark, step: 190, size: 320, y: 205, p: 1.15, rise: 110, rate: 0.3, wind: -24 };
  // Torn smoke that reaches for the lantern as the wall comes close.
  const SMOKE = { set: dark, step: 130, size: 120, y: -6, p: 0.8, rise: 150, rate: 0.34, wind: 20 };

  let run = 0, lastT = 0;      // the churn's own clock, which runs faster as the climax builds
  let beat = 0, tight = 0;     // the heartbeat's phase; eased 0..1 how far the dark has closed in

  // Screen y of the crest.
  const crestY = (view, game) => lerp(view.lanternY + 40 * view.scale, view.h - 26 * view.scale, game.chase.gap);

  function drawRow(ctx, view, game, R, r, top, alpha) {
    const s = view.scale, step = R.step * s, margin = R.size * s * 0.75, n = Math.ceil((view.w + margin * 2) / step), span = n * step;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 2; j++) {
        const id = i * 2 + j + r * 701, life = run * R.rate * (0.8 + hash(id, 1) * 0.4) + hash(id, 2) * 0.4 + j * 0.5;
        const lap = Math.floor(life), k = life - lap;
        const x = wrap((i + hash(id, 3 + lap * 5)) * step + run * R.wind * s - game.cam * R.p, span) - margin;
        const swell = (noise((x + game.cam * R.p) / s * 0.007 + r * 7, run * 0.22) - 0.5) * 80 * s;
        const z = R.size * s * (0.75 + hash(id, 4 + lap * 5) * 0.45) * lerp(0.72, 1.12, k);
        const y = top + (R.y + R.rise * (0.55 - k)) * s + swell;
        if (y - z / 2 > view.h) continue;
        const a = alpha * smooth(0, 0.22, k) * smooth(1, 0.72, k);
        if (a < 0.02 || x < -z / 2 || x > view.w + z / 2) continue;
        ctx.globalAlpha = a;
        A.blit(ctx, R.set[id % R.set.length], x, y, z, z);
      }
    }
  }

  // Each cell flares and dies away every few seconds: slow pulses, never a strobe.
  function drawInside(ctx, view, game, top, low) {
    const s = view.scale, G = game.chase, n = Math.max(2, Math.round(view.w / (230 * s)));
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const id = i + low * 50, life = run * (0.24 + 0.1 * hash(id, 61)) + hash(id, 62), lap = Math.floor(life), k = life - lap;
      if (hash(id, 63 + lap) > 0.55 + 0.45 * G.power) continue;
      const a = smooth(0, 0.05, k) * Math.exp(-k * 5.5) * (calm.matches ? 0.4 : 1);
      if (a < 0.02) continue;
      const x = (i + hash(id, 64 + lap)) / n * view.w, y = top + (60 + 70 * low + hash(id, 65 + lap) * 90) * s;
      ctx.globalAlpha = a * 0.5;
      A.blit(ctx, violet, x, y, 520 * s, 360 * s);
      ctx.globalAlpha = a;
      A.blit(ctx, inside, x, y, (280 + 120 * G.power) * s, (190 + 70 * G.power) * s);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Lightning that crawls along the crest, more of it the nearer the wall is.
  function drawCrawl(ctx, view, game, top, near) {
    const s = view.scale, n = Math.max(3, Math.round(view.w / (130 * s)));
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const life = run * (0.5 + 0.3 * hash(i, 81)) + hash(i, 82), lap = Math.floor(life), k = life - lap;
      if (hash(i, 83 + lap) > 0.25 + 0.65 * near) continue;
      const a = smooth(0, 0.06, k) * Math.exp(-k * 4) * (0.35 + 0.65 * near) * (calm.matches ? 0.5 : 1);
      if (a < 0.03) continue;
      const long = (110 + hash(i, 84 + lap) * 130) * s, x0 = (i + hash(i, 85 + lap)) / n * view.w - long / 2;
      ctx.beginPath();
      for (let j = 0; j <= 12; j++) {
        const v = j / 12, y = top + (18 - Math.sin(v * Math.PI) * 34 * hash(i, 86 + lap) + (hash(i * 31 + j, lap) - 0.5) * 26) * s;
        if (j) ctx.lineTo(x0 + v * long, y); else ctx.moveTo(x0, y);
      }
      for (const [w, color, q] of [[7, '#7a5cff', 0.3], [3, '#b9a8ff', 0.6], [1.2, '#ffffff', 1]]) {
        ctx.lineWidth = w * s;
        ctx.strokeStyle = color;
        ctx.globalAlpha = a * q;
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawBack(ctx, view, game, t) {
    const G = game.chase, dt = Math.min(0.1, Math.max(0, t - lastT)), s = view.scale;
    lastT = t;
    run += dt * (G.phase ? 1 + 0.6 * G.power : 0.6);         // calmer as it falls away, so nothing in it climbs
    const near = threat(game), gripped = G.phase === 'caught';
    beat += dt * lerp(4, 9, gripped ? 1 : near);
    tight += ((gripped ? 0.45 + 0.55 * G.grip : 0) - tight) * (1 - Math.exp(-dt / (gripped ? 0.3 : 0.5)));
    if (G.near < 0.01 && G.gap > 1.39) return;
    const top = crestY(view, game), shown = smooth(0, 0.25, G.near);
    // The whole sky darkens, most of all below.
    ctx.globalAlpha = G.near * (0.16 + 0.14 * G.power);
    ctx.fillStyle = '#080716';
    ctx.fillRect(0, 0, view.w, view.h);
    if (top > view.h + 170 * s) { ctx.globalAlpha = 1; return; }
    const rim = A.clamp(G.near) * (0.14 + 0.16 * G.power);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = rim * (0.8 + 0.2 * Math.sin(run * 1.7));
    A.blit(ctx, violet, view.cx, top + 50 * s, view.w * 1.9, 430 * s);   // a sickly light along the crest
    ctx.globalCompositeOperation = 'source-over';
    drawRow(ctx, view, game, ROWS[0], 1, top, shown);
    drawInside(ctx, view, game, top, 0);
    drawRow(ctx, view, game, ROWS[1], 2, top, shown);
    if (top + 120 * s < view.h) {                              // solid below the crest
      const g = ctx.createLinearGradient(0, top + 70 * s, 0, top + 230 * s);
      g.addColorStop(0, 'rgba(11,9,24,0)');
      g.addColorStop(1, 'rgba(11,9,24,0.96)');
      ctx.globalAlpha = shown;
      ctx.fillStyle = g;
      ctx.fillRect(0, top + 70 * s, view.w, view.h - top);
    }
    if (near > 0.01) {                                       // the crest glows the colour of danger
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = near * (0.3 + 0.3 * heart());
      A.blit(ctx, coral, game.x, top + 40 * s, view.w * 1.5, 210 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
    drawInside(ctx, view, game, top, 1);
    drawRow(ctx, view, game, ROWS[2], 3, top, shown);
    const close = smooth(0.75, 0.1, G.gap) * shown;
    if (close > 0.01) {
      drawRow(ctx, view, game, SMOKE, 4, top, close * 0.9);
      ctx.globalCompositeOperation = 'lighter';              // the flame lights the cloud that hunts it
      ctx.globalAlpha = close * 0.5 * (0.3 + 0.7 * game.fuel);
      A.blit(ctx, warm, game.x, Math.max(top, view.lanternY) + 46 * s, 330 * s, 170 * s);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (shown > 0.01) drawCrawl(ctx, view, game, top, near);
    ctx.globalAlpha = 1;
  }

  // The nearest billows pass in front of the lantern, and close over it when it is caught.
  function drawFront(ctx, view, game) {
    const G = game.chase, shown = smooth(0, 0.25, G.near), top = crestY(view, game);
    if (shown < 0.01 || top > view.h + 60 * view.scale) return;
    const s = view.scale, near = threat(game), far = Math.hypot(view.w, view.h);
    const over = smooth(0, -0.7, G.gap);
    drawRow(ctx, view, game, FRONT, 5, top, shown * lerp(0.92, 0.42, over));
    if (over > 0.01) {
      ctx.globalAlpha = over * 0.3 * shown;
      ctx.fillStyle = '#090716';
      ctx.fillRect(0, 0, view.w, view.h);
      drawInside(ctx, view, game, view.lanternY - 160 * view.scale, 2);
      ctx.globalCompositeOperation = 'lighter';              // the flame still shows through it
      ctx.globalAlpha = over * 0.8;
      A.blit(ctx, warm, game.x, view.lanternY + 14 * view.scale, 250 * view.scale, 250 * view.scale);
      ctx.globalCompositeOperation = 'source-over';
    }
    // The dark closes in from the edges as the wall nears, then shut around a caught lantern.
    // Breaking free opens it again.
    const dark = Math.max(near * (0.5 + 0.14 * heart()), 0.9 * smooth(0, 0.5, tight)) * shown;
    if (dark > 0.01) closeIn(ctx, view, game.x, view.lanternY, lerp(lerp(far, far * 0.72, near), (165 + 14 * heart()) * s, smooth(0, 1, tight)), dark);
    ctx.globalAlpha = 1;
  }

  // How hard the screen shakes, in px: a rumble as the wall nears, and a jolt as it strikes.
  function shake(game, view, t) {
    const G = game.chase;
    if (calm.matches) return [0, 0];
    const rumble = G.phase === 'run' ? 2.6 * smooth(0.65, 0, G.gap) : G.phase === 'caught' ? 3 * G.grip : 0;
    const size = (rumble + 9 * Math.exp(-G.hit * 2.6) + 5 * Math.exp(-G.out * 3) + 15 * Math.pow(game.struck, 3)) * view.scale;
    return size < 0.05 ? [0, 0] : [(noise(t * 17, 3) - 0.5) * 2 * size, (noise(t * 19, 8) - 0.5) * 2 * size];
  }

  U.wall = { drawBack, drawFront, shake, billows: { dark, pale } };
})(window.Updraft = window.Updraft || {});
