// Updraft: the paper lantern, its flame and glow, and the light motes.
// The paper is shaded once per pixel into a sprite; the flame and light are live.
(function (U) {
  'use strict';

  const A = U.sky.art, TAU = Math.PI * 2;

  // Body runs from TOP to MOUTH in local units; the whole lantern is about 90 tall.
  const TOP = -48, MOUTH = 31, WIDE = 33, NECK = 20;
  const BOX = { x: -40, y: -54, w: 80, h: 98 };

  const wide = A.glow(384, [255, 146, 48], 2.1);
  const inner = A.glow(192, [255, 186, 98], 1.7);
  const hot = A.glow(96, [255, 236, 180], 1.8);
  // The flame as it shows through the paper: a soft teardrop, base at the bottom.
  const through = A.pixels(64, 128, (x, y, out) => {
    const v = 1 - (y + 0.5) / 128, d = Math.abs(x + 0.5 - 32) / 32;
    const wide = 0.72 * Math.pow(Math.sin(Math.PI * Math.pow(A.clamp(v * 1.06), 0.55)), 0.9);
    const k = A.smooth(wide + 0.12, wide * 0.6, d) * A.smooth(1, 0.8, v) * A.smooth(0, 0.1, v), heart = A.smooth(0.85, 0.15, d / Math.max(wide, 0.01)) * A.smooth(0.85, 0.3, v);
    out[0] = 255; out[1] = A.lerp(164, 252, heart); out[2] = A.lerp(52, 220, heart);
    out[3] = k;
  });
  const moteHalo = A.glow(128, [255, 158, 48], 1.7);
  const moteShade = A.glow(96, [92, 32, 66], 1.3);
  const moteCore = A.glow(64, [255, 246, 206], 0.75);

  // Dark ember red, through orange and amber, to cream.
  const RAMP = [[74, 24, 34], [170, 56, 36], [236, 116, 44], [255, 180, 84], [255, 232, 168], [255, 250, 226]];
  function ramp(v, out) {
    const k = A.clamp(v) * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(k)), f = k - i;
    for (let j = 0; j < 3; j++) out[j] = A.lerp(RAMP[i][j], RAMP[i + 1][j], f);
  }

  // Half width of the paper at local height y.
  function halfWidth(y) {
    const v = (y - TOP) / (MOUTH - TOP);
    if (v <= 0 || v > 1) return 0;
    const taper = A.lerp(WIDE, NECK, Math.pow(A.smooth(0.12, 1.08, v), 1.15));
    return taper * Math.pow(1 - Math.pow(1 - Math.min(1, v / 0.27), 2.5), 0.45);
  }

  let body = null, dark = null, small = null, smallDark = null, bodyKey = 0;
  function bakeBody(res) {
    body = A.pixels(BOX.w * res, BOX.h * res, (px, py, out) => {
      const x = BOX.x + (px + 0.5) / res, y = BOX.y + (py + 0.5) / res;
      out[3] = 0;
      // The mouth curves down toward us.
      const curve = 4.6 * Math.sqrt(Math.max(0, 1 - (x / NECK) * (x / NECK)));
      const yy = y - curve * A.smooth(-10, MOUTH, y);
      const hw = halfWidth(yy);
      if (hw <= 0) return;
      const edge = Math.min((hw - Math.abs(x)) * res, (yy - TOP) * res, (MOUTH - yy) * res);
      if (edge <= -0.5) return;

      const u = Math.max(-1, Math.min(1, x / hw)), turn = Math.asin(u), v = (yy - TOP) / (MOUTH - TOP);
      // Three and a bit panels face us, slightly rotated so it is not symmetrical.
      const panel = (turn + 0.2) / 0.86, cell = Math.floor(panel + 0.5), off = Math.abs(panel + 0.5 - Math.floor(panel + 0.5) - 0.5) * 2;
      const seam = A.smooth(0.9, 1, off);
      const billow = 1 - off * off * 0.16;                       // paper bulges between ribs
      const fire = Math.exp(-Math.pow((1 - v) * 1.35, 2)) * 0.5 + Math.exp(-Math.pow((1 - v) * 3.4, 2)) * 0.28;
      const facing = Math.pow(Math.cos(turn), 0.55);
      const fibre = (A.fbm(x * 0.5 + 9, y * 0.12 + 4, 4) - 0.5) * 0.15;
      const crease = (A.fbm(x * 0.13 + cell * 7, y * 0.16 + x * 0.05, 3) - 0.5) * 0.2;
      let light = (0.4 + fire) * billow * A.lerp(0.55, 1, facing) + fibre + crease * (1 - v * 0.5);
      light += 0.035 * (hash2(cell) - 0.5) * 2;
      light *= 1 - seam * 0.24;
      light -= A.smooth(0.1, 0, v) * 0.1;
      light -= A.smooth(0.972, 0.985, v) * 0.5;                  // bamboo hoop
      ramp(light, out);
      // A breath of cool sky on the upper shoulder.
      const cool = A.smooth(0.3, 0, v) * 0.16 + (1 - facing) * 0.1;
      out[0] = A.lerp(out[0], 196, cool); out[1] = A.lerp(out[1], 142, cool); out[2] = A.lerp(out[2], 168, cool);
      out[3] = A.clamp(edge + 0.5) * 0.97;
    });
  }
  // The same paper as a flat cool shade, laid over it as the flame dims.
  function bakeDark() {
    dark = A.canvas(body.width, body.height);
    const g = dark.getContext('2d');
    g.drawImage(body, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.86;
    g.fillStyle = '#2c2238';
    g.fillRect(0, 0, dark.width, dark.height);
  }
  // Bakes the paper for this screen, if it has not been yet.
  function bake(view) {
    const res = Math.min(6, Math.ceil(view.scale * Math.min(3, window.devicePixelRatio || 1) * 1.25));
    if (body && bodyKey === res) return;
    bodyKey = res;
    bakeBody(res);
    bakeDark();
    small = half(body);
    smallDark = half(dark);
  }
  // Half-size copies, so the little lanterns stay smooth.
  function half(img) {
    const c = A.canvas(Math.ceil(img.width / 2), Math.ceil(img.height / 2)), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  const hash2 = (n) => A.hash(n + 50, 3);

  // One teardrop of fire, base at (0, 0), leaning by sway.
  function tongue(ctx, w, h, sway) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-w * 1.15, -h * 0.05, -w, -h * 0.48, sway, -h);
    ctx.bezierCurveTo(w, -h * 0.48, w * 1.15, -h * 0.05, 0, 0);
    ctx.fill();
  }

  // Paper Fins: a pair on the lower body, longer with each level, that tip as the player steers.
  function drawFins(ctx, game, t) {
    const long = 15 + game.fins * 5;
    for (const side of [-1, 1]) {
      const tip = Math.sin(t * 1.9 + side) * 0.05 + (game.steer || 0) * side * 0.35;
      ctx.save();
      ctx.translate(side * 23, 6);
      ctx.scale(side, 1);
      ctx.rotate(tip);
      ctx.fillStyle = '#c9523a';
      ctx.beginPath();
      ctx.moveTo(-5, -12);
      ctx.quadraticCurveTo(long * 0.7, -6, long + 4, 13);
      ctx.quadraticCurveTo(long * 0.5, 9, -5, 15);
      ctx.fill();
      ctx.fillStyle = '#ffb765';
      ctx.beginPath();
      ctx.moveTo(-5, -9);
      ctx.quadraticCurveTo(long * 0.6, -4, long, 10);
      ctx.quadraticCurveTo(long * 0.4, 5, -5, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(122,40,40,.7)';        // bamboo ribs
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4, -3); ctx.lineTo(long * 0.82, 6);
      ctx.moveTo(-4, 4); ctx.lineTo(long * 0.6, 7);
      ctx.stroke();
      ctx.restore();
    }
  }

  // How brightly the flame burns, eased so a strike or a relight does not jump.
  let burning = 1, lastT = 0;
  function easeBurning(game, t) {
    const want = game.out ? 0 : (0.28 + 0.72 * Math.pow(game.fuel, 0.8)) * (1 - 0.15 * game.heavy);
    burning += (want - burning) * (1 - Math.exp(-Math.min(0.1, Math.max(0, t - lastT)) / 0.18));
    lastT = t;
    return burning;
  }

  function draw(ctx, view, game, t) {
    const lit = easeBurning(game, t);
    const size = game.ending ? game.ending.lantern : 1;      // it gathers into a point of light
    if (size < 0.01) return;
    const s = view.scale * size, boost = A.clamp(game.boost || 0) * lit, level = Math.min(1, (game.flame || 0) / 25);
    const flicker = 0.86 + 0.1 * (A.noise(t * 7, 1) * 2 - 1) + 0.06 * Math.sin(t * 23) * A.noise(t * 3, 5);
    // A weak flame gutters: deeper, quicker dips as it runs low.
    const gutter = 1 - (1 - lit) * 0.45 * A.noise(t * 11, 31);
    const power = flicker * (1 + boost * 0.35 + level * 0.15) * lit * gutter;
    bake(view);

    ctx.save();
    ctx.translate(game.x, view.lanternY + Math.sin(t * 1.1) * 2 * s);

    // Glow on the air around it. A normal-blend pass keeps the warmth on pale skies.
    const big = (430 + boost * 190 + level * 90) * s * (0.96 + flicker * 0.05);
    ctx.globalAlpha = Math.min(0.62, 0.42 * power);
    A.blit(ctx, wide, 0, 6 * s, big * 0.8, big * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.6, 0.33 * power);
    A.blit(ctx, wide, 0, 4 * s, big * 1.25, big * 1.25);
    ctx.globalAlpha = Math.min(0.9, 0.48 * power);
    A.blit(ctx, inner, 0, 4 * s, (190 + boost * 50) * s, (205 + boost * 60) * s);
    ctx.globalCompositeOperation = 'source-over';

    ctx.rotate(game.tilt || 0);
    ctx.scale(s, s);

    if (game.fins) drawFins(ctx, game, t);

    drawBurner(ctx, game, t, lit, boost, level);     // hangs inside the mouth, so the paper covers it

    // The baked paper, then again as added light when the flame flares.
    ctx.globalAlpha = 1;
    ctx.drawImage(body, BOX.x, BOX.y, BOX.w, BOX.h);
    const shade = Math.max((1 - lit) * 0.8, game.wet * 0.3 + game.heavy * 0.3);
    if (shade > 0.016) {                                         // unlit or wet paper, cool and dark
      ctx.globalAlpha = shade;
      ctx.drawImage(dark, BOX.x, BOX.y, BOX.w, BOX.h);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = A.clamp((power - 0.72) * 0.42);
    ctx.drawImage(body, BOX.x, BOX.y, BOX.w, BOX.h);
    // Light of the flame through the lower paper.
    ctx.globalAlpha = Math.min(0.6, 0.27 * power);
    A.blit(ctx, hot, Math.sin(t * 9) * 0.6, 14, 50, 64 + boost * 14);
    ctx.globalCompositeOperation = 'source-over';
    if (lit > 0.04) {                                            // and its shape, soft and blurred by the paper
      const f = flameAt(game, t, lit, boost, level), tall = f.h * 1.3;
      ctx.globalAlpha = Math.min(0.85, lit * 1.1) * flicker;
      ctx.save();
      ctx.transform(1, 0, -f.sway / f.h, 1, 0, BASE - 4);
      ctx.drawImage(through, -10 * f.fire, -tall, 20 * f.fire, tall);
      ctx.restore();
    }
    ctx.restore();
  }

  const BASE = 36.5;           // local y where the flame meets the cup, just inside the mouth

  // The live flame's size and lean.
  const flameNow = { fire: 1, h: 20, sway: 0 };
  function flameAt(game, t, lit, boost, level) {
    flameNow.fire = 0.35 + 0.65 * lit;
    flameNow.h = (19 + boost * 9 + level * 3) * flameNow.fire * (0.88 + 0.24 * A.noise(t * 9, 11));
    flameNow.sway = (A.noise(t * 5, 20) - 0.5) * 5 - (game.tilt || 0) * 10;
    return flameNow;
  }

  function drawBurner(ctx, game, t, lit, boost, level) {
    ctx.save();
    // Two wires and a small cup just under the hoop.
    ctx.strokeStyle = 'rgba(70,26,30,.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-NECK + 2, MOUTH + 1); ctx.quadraticCurveTo(-10, 37, 0, 38);
    ctx.quadraticCurveTo(10, 37, NECK - 2, MOUTH + 1);
    ctx.stroke();
    ctx.fillStyle = '#4a1c22';
    ctx.beginPath();
    ctx.ellipse(0, 38, 5.2, 2.2, 0, 0, TAU);
    ctx.fill();

    // Flame: three nested tongues.
    if (lit < 0.04) { ctx.restore(); return; }
    const { fire, h, sway } = flameAt(game, t, lit, boost, level);
    ctx.translate(0, BASE + 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.75 * lit;
    A.blit(ctx, inner, 0, -h * 0.4, 46 + boost * 14, 50 + boost * 18);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.min(0.9, lit * 4);
    ctx.fillStyle = '#ff8a2b';
    tongue(ctx, 6.4 * fire, h, sway);
    ctx.fillStyle = '#ffcf5e';
    ctx.globalAlpha = Math.min(0.95, lit * 4);
    tongue(ctx, 4.6 * fire, h * 0.74, sway * 0.6);
    ctx.fillStyle = '#fffbe6';
    tongue(ctx, 2.8 * fire, h * 0.46, sway * 0.3);
    ctx.restore();
  }

  // Another, smaller lantern. lit: 0 dark paper, 1 burning. Its middle is at (x, y).
  function drawSmall(ctx, view, x, y, size, tilt, lit, t, seed) {
    bake(view);
    const s = view.scale * size, power = lit * (0.88 + 0.12 * Math.sin(t * 6 + seed * 4) * A.noise(t * 3, seed + 60));
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.4 * power;
    A.blit(ctx, wide, 0, 6 * s, 240 * s, 240 * s);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4 * power;
    A.blit(ctx, inner, 0, 6 * s, 170 * s, 180 * s);
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(tilt);
    ctx.scale(s, s);
    ctx.globalAlpha = 1;
    ctx.drawImage(small, BOX.x, BOX.y, BOX.w, BOX.h);
    if (lit < 0.98) {
      ctx.globalAlpha = 1 - lit;
      ctx.drawImage(smallDark, BOX.x, BOX.y, BOX.w, BOX.h);
    }
    ctx.globalAlpha = 0.9 * power;
    A.blit(ctx, hot, 0, 19, 46, 52);
    A.blit(ctx, hot, 0, 34, 13, 9);
    ctx.restore();
  }

  function drawMote(ctx, x, y, r, t, seed) {
    const phase = (seed || 0) * 12.9898, pulse = 0.88 + 0.12 * Math.sin(t * 2.3 + phase);
    // Plum shade then amber, normally blended: reads on pale cloud and dark sky alike.
    ctx.globalAlpha = 0.42;
    A.blit(ctx, moteShade, x, y, r * 5.4, r * 5.4);
    ctx.globalAlpha = 0.95;
    A.blit(ctx, moteHalo, x, y, r * 5.2 * pulse, r * 5.2 * pulse);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 * pulse;
    A.blit(ctx, moteHalo, x, y, r * 8 * pulse, r * 8 * pulse);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    A.blit(ctx, moteCore, x, y, r * 2.1, r * 2.1);
    // Two specks circling it.
    for (let i = 0; i < 2; i++) {
      const a = t * (0.9 + i * 0.4) + phase + i * 2.6;
      ctx.globalAlpha = 0.55 + 0.4 * Math.sin(a * 2);
      A.blit(ctx, moteCore, x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.05, r * 0.6, r * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  U.lantern = { draw, drawSmall, drawMote };
})(window.Updraft = window.Updraft || {});
