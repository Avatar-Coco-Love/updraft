// Updraft: the whole backdrop (gradient, stars, moon, clouds, meadow, aurora).
// Everything is a pure function of game.alt, game.cam and t, so a loaded save looks right.
// Expensive shapes are baked once into small sprites; frames only blit them.
(function (U) {
  'use strict';

  const TAU = Math.PI * 2;
  const layers = U.config.layers;

  // ---------- shared art helpers (also used by particles.js and lantern.js) ----------

  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const wrap = (v, n) => ((v % n) + n) % n;

  // Integer hash to 0..1.
  function hash(a, b) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 1013, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  function fbm(x, y, octaves) {
    let sum = 0, amp = 0.5, total = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x, y) * amp;
      total += amp;
      amp *= 0.5;
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.7;
    }
    return sum / total;
  }

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const css = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a === undefined ? 1 : a})`;

  // A sprite painted per pixel. fn(x, y, out) fills out = [r, g, b, alpha 0..1].
  // Alpha is dithered so big soft glows do not band.
  function pixels(w, h, fn) {
    const c = canvas(w, h), g = c.getContext('2d');
    const img = g.createImageData(c.width, c.height), d = img.data, out = [255, 255, 255, 0];
    for (let y = 0, i = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++, i += 4) {
        fn(x, y, out);
        d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2];
        d[i + 3] = Math.floor(clamp(out[3]) * 255 + hash(x, y));
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Round glow sprite. Higher power = tighter core.
  function glow(size, color, power) {
    const r = size / 2;
    return pixels(size, size, (x, y, out) => {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
      out[0] = color[0]; out[1] = color[1]; out[2] = color[2];
      out[3] = d >= 1 ? 0 : Math.pow(1 - d, power) * (1 - d * d);
    });
  }

  function blit(ctx, img, x, y, w, h) {
    ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  }

  // ---------- palette by altitude ----------

  const stops = layers.map((l, i) => ({
    mid: (l.start + (i + 1 < layers.length ? layers[i + 1].start : U.config.topAlt)) / 2,
    sky: l.sky.map(hex), cloud: hex(l.cloud), amount: l.cloudAmount, stars: l.stars,
  }));

  function blendAt(alt) {
    let i = 0;
    while (i < stops.length - 2 && alt >= stops[i + 1].mid) i++;
    return { i, k: smooth(stops[i].mid, stops[i + 1].mid, alt) };
  }

  function paletteAt(alt) {
    const { i, k } = blendAt(alt), a = stops[i], b = stops[i + 1];
    return {
      top: mix(a.sky[0], b.sky[0], k), mid: mix(a.sky[1], b.sky[1], k), low: mix(a.sky[2], b.sky[2], k),
      cloud: mix(a.cloud, b.cloud, k), stars: lerp(a.stars, b.stars, k),
    };
  }

  function amountAt(alt) {
    const { i, k } = blendAt(Math.max(0, alt));
    return lerp(stops[i].amount, stops[i + 1].amount, k);
  }

  // Piecewise smooth curve through [alt, value] pairs.
  function curve(points, alt) {
    for (let i = 1; i < points.length; i++) {
      if (alt < points[i][0]) {
        return lerp(points[i - 1][1], points[i][1], smooth(points[i - 1][0], points[i][0], alt));
      }
    }
    return points[points.length - 1][1];
  }

  // How high the bank of clouds stands at the bottom of the screen, 0..1.
  const BANK = [[500, 0], [1300, 1], [2400, 0.95], [3300, 0.5], [4300, 0.5], [5700, 0.85], [6900, 0.6], [8100, 0.42], [9300, 0]];
  const MOON = [[0, 0.95], [2600, 0.9], [3600, 0.14], [5000, 0.12], [6600, 0.3], [7600, 0.97], [9800, 0.97]];

  // ---------- baked sprites ----------

  const CW = 448, CH = 256;      // cloud sprite size
  let clouds = null;             // [{ body, lit, rim }] alpha masks
  const tinted = [[], []];       // [far, near][shape] coloured copies
  let tintTemp, moonSprite, moonGlow, starDot, starGlow, warmDot, milky, grain;

  // Evaluate fn(x, y) once per pixel; the masks below read it several times.
  function field(fn) {
    const a = new Float32Array(CW * CH);
    for (let y = 0, i = 0; y < CH; y++) for (let x = 0; x < CW; x++) a[i++] = fn(x, y);
    return (x, y) => a[Math.max(0, Math.min(CH - 1, y)) * CW + x];
  }
  const mask = (fn) => pixels(CW, CH, (x, y, out) => { out[3] = fn(x, y); });

  // Ragged offsets that roughen every cloud outline.
  const warp = new Float32Array(CW * CH * 2);
  function bakeWarp() {
    for (let y = 0, i = 0; y < CH; y++) {
      for (let x = 0; x < CW; x++) {
        warp[i++] = (fbm(x / 22, y / 22, 3) - 0.5) * 24;
        warp[i++] = (fbm(x / 22 + 50, y / 22 + 20, 3) - 0.5) * 24;
      }
    }
  }

  // Billowing cloud: a heap of soft balls.
  function bakeCumulus(seed) {
    const balls = [], base = CH * 0.74, n = 6 + Math.floor(hash(seed, 1) * 3), peak = 0.25 + hash(seed, 2) * 0.5;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, arch = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - peak) / (u < peak ? peak : 1 - peak), 1.5)), 0.8);
      const r = 21 + arch * 36 + hash(seed, i + 10) * 12;
      const x = 66 + u * (CW - 132) + (hash(seed, i + 30) - 0.5) * 20, y = base - r * 0.5 - arch * 46 * (0.5 + hash(seed, i + 50) * 0.5);
      balls.push([x, y, r]);
      for (let k = 0; k < 9; k++) {          // smaller florets budding from the upper side
        const a = -Math.PI * (0.02 + 0.96 * hash(seed * 50 + i, k)), q = r * (0.26 + hash(seed * 50 + i, k + 20) * 0.26);
        const reach = r * (0.55 + hash(seed * 50 + i, k + 40) * 0.42);
        balls.push([x + Math.cos(a) * reach, y + Math.sin(a) * reach, q]);
      }
    }
    // Each ball adds thickness and its own soft top light, so puffs melt together.
    const f = new Float32Array(CW * CH), l = new Float32Array(CW * CH);
    for (const [bx, by, r] of balls) {
      const R = r * 1.3, m = R + 9;
      for (let y = Math.max(0, Math.floor(by - m)); y < Math.min(CH, by + m); y++) {
        for (let x = Math.max(0, Math.floor(bx - m)); x < Math.min(CW, bx + m); x++) {
          const dx = (x + warp[(y * CW + x) * 2] - bx) / R, dy = (y + warp[(y * CW + x) * 2 + 1] - by) / R;
          const q = 1 - dx * dx - dy * dy;
          if (q <= 0) continue;
          const w = q * q;
          f[y * CW + x] += w;
          l[y * CW + x] += w * (dx * 0.5 - dy * 1.05);
        }
      }
    }
    const fine = field((x, y) => (f[y * CW + x] > 0 ? fbm(x / 30 + seed * 31, y / 26 + seed * 7, 5) - 0.5 : 0));
    const dens = field((x, y) => {
      const v = f[y * CW + x];
      if (v <= 0) return 0;
      const fog = smooth(base - 40, base + 24, y + fine(Math.floor(x * 0.6), y) * 70);
      return smooth(0.03, 0.42, v + fine(x, y) * 0.55 * Math.min(1, v * 4)) * (1 - fog) * smooth(0, 16, Math.min(x, CW - x, y));
    });
    const shade = (x, y) => l[y * CW + x] / (f[y * CW + x] + 0.05);
    return {
      body: mask(dens),
      lit: mask((x, y) => {
        const d = dens(x, y);
        return d <= 0 ? 0 : d * clamp(0.4 + shade(x, y) * 1.25 + fine(x, y) * 0.9) * lerp(1, 0.3, smooth(CH * 0.25, CH * 0.78, y));
      }),
      rim: mask((x, y) => {
        const d = dens(x, y);
        return d <= 0 ? 0 : d * clamp(0.05 - shade(x, y) * 0.6 + smooth(CH * 0.45, CH * 0.78, y) * 0.5);
      }),
    };
  }

  // Flat veil of stratus: stretched noise inside a soft lens.
  function bakeStratus(seed) {
    const dens = field((x, y) => {
      const u = (x - CW / 2) / (CW * 0.49), v = (y - CH / 2) / (CH * 0.3);
      const lens = Math.max(0, 1 - u * u - v * v);
      if (lens <= 0) return 0;
      const n = fbm(x / 120 + seed * 9, y / 17 + x / 190 + seed * 4, 5);
      return lens * smooth(0.36, 0.78, n + lens * 0.14) * 0.95;
    });
    return {
      body: mask(dens),
      lit: mask((x, y) => dens(x, y) * clamp(0.55 + (dens(x, y) - dens(x, y - 7)) * 1.5)),
      rim: mask((x, y) => dens(x, y) * clamp(0.3 + (dens(x, y) - dens(x, y + 7)) * 1.5)),
    };
  }

  function bakeAll() {
    bakeWarp();
    clouds = [1, 2, 3, 4, 5, 6].map((s) => (s > 4 ? bakeStratus(s) : bakeCumulus(s)));
    for (const set of tinted) for (let i = 0; i < clouds.length; i++) set.push(canvas(CW, CH));
    tintTemp = canvas(CW, CH);

    moonGlow = glow(256, [255, 236, 214], 2.6);
    moonSprite = pixels(192, 192, (x, y, out) => {
      const dx = (x - 95.5) / 84, dy = (y - 95.5) / 84, d = Math.hypot(dx, dy);
      const maria = smooth(0.38, 0.74, fbm(x / 30 + 6.4, y / 30 + 5.2, 4));
      const shade = 1 - maria * 0.15 - Math.pow(clamp(d), 4) * 0.1 - clamp(-dx * 0.7 + dy * 0.5) * 0.16;
      out[0] = 255 * shade; out[1] = 244 * shade; out[2] = 226 * lerp(shade, 1, 0.25);
      out[3] = clamp((1 - d) * 84);
    });
    starDot = glow(24, [255, 255, 255], 2.2);
    starGlow = pixels(64, 64, (x, y, out) => {       // soft star with a faint cross
      const dx = Math.abs(x - 31.5) / 32, dy = Math.abs(y - 31.5) / 32, d = Math.hypot(dx, dy);
      const ray = Math.max(Math.exp(-dx * 42) * Math.pow(clamp(1 - dy), 3), Math.exp(-dy * 42) * Math.pow(clamp(1 - dx), 3));
      out[3] = clamp(Math.exp(-d * d * 190) * 1.2 + Math.exp(-d * 7) * 0.3 * clamp(1 - d) + ray * 0.4);
    });
    warmDot = glow(48, [255, 168, 64], 1.7);
    milky = pixels(420, 420, (x, y, out) => {
      const u = (x - 210) / 210, v = (y - 210) / 210;
      const along = (u - v) * 0.707, across = (u + v) * 0.707 + (fbm(along * 2 + 5, 3, 3) - 0.5) * 0.35;
      const band = Math.exp(-across * across * 11);
      const dust = smooth(0.42, 0.7, fbm(along * 4 + 9, across * 8 + 4, 5)) * Math.exp(-across * across * 60);
      const gas = fbm(u * 4 + 20, v * 4 + 11, 5);
      const a = band * (0.1 + gas * 0.55) * (1 - dust * 0.34);
      const warm = clamp(band * 1.1 - 0.35 + gas * 0.4);
      out[0] = lerp(96, 236, warm); out[1] = lerp(108, 190, warm); out[2] = lerp(214, 222, warm);
      out[3] = a * 0.7 * smooth(1, 0.72, Math.max(Math.abs(u), Math.abs(v)));
    });
    grain = pixels(128, 128, (x, y, out) => {
      const v = hash(x + 41, y + 7);
      out[0] = out[1] = out[2] = v > 0.5 ? 255 : 0;
      out[3] = Math.abs(v - 0.5) * 0.045;
    });
  }

  function tintCloud(near, i, p) {
    const c = tinted[near][i], g = c.getContext('2d'), m = tintTemp.getContext('2d');
    const haze = near ? 0.06 : 0.34;
    const shadow = mix(mix(p.cloud, p.top, near ? 0.5 : 0.42), p.mid, haze);
    const light = mix(mix(p.cloud, [255, 250, 240], 0.28), p.mid, haze);
    const rim = mix(mix(p.low, p.cloud, 0.3), p.mid, haze);
    g.globalCompositeOperation = 'copy';
    g.drawImage(clouds[i].body, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = css(shadow);
    g.fillRect(0, 0, CW, CH);
    g.globalCompositeOperation = 'source-atop';
    for (const [mask, color, a] of [[clouds[i].rim, rim, 0.75], [clouds[i].lit, light, 1]]) {
      m.globalCompositeOperation = 'copy';
      m.drawImage(mask, 0, 0);
      m.globalCompositeOperation = 'source-in';
      m.fillStyle = css(color);
      m.fillRect(0, 0, CW, CH);
      g.globalAlpha = a;
      g.drawImage(tintTemp, 0, 0);
    }
    g.globalAlpha = 1;
  }

  // Retint one cloud per frame as the palette drifts; all at once after a jump.
  let tintAlt = -1e9, tintNext = 0;
  const TINTS = 12;
  function updateTints(alt, p) {
    if (Math.abs(alt - tintAlt) > 120) {
      for (let i = 0; i < TINTS; i++) tintCloud(i % 2, i >> 1, p);
      tintAlt = alt;
      tintNext = TINTS;
    } else if (tintNext < TINTS) {
      tintCloud(tintNext % 2, tintNext >> 1, p);
      tintNext++;
    } else if (Math.abs(alt - tintAlt) > 12) {
      tintAlt = alt;
      tintNext = 0;
    }
  }

  // ---------- gradient, cached and refreshed every couple of metres ----------

  let back = null, backAlt = -1e9, palette = null;
  function updateBack(view, alt) {
    const sized = back && back.width === Math.round(view.w) && back.height === Math.round(view.h);
    if (sized && Math.abs(alt - backAlt) < 2) return;
    if (!sized) back = canvas(view.w, view.h);
    backAlt = alt;
    const p = palette = paletteAt(alt), g = back.getContext('2d'), w = back.width, h = back.height;
    const grad = g.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 14; i++) {
      // Quadratic blend through the three colours, so there is no crease in the middle.
      const u = Math.pow(i / 14, 1.15), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      const e = Math.min(1, b * 1.25), n = a + e + c;
      grad.addColorStop(i / 14, css([0, 1, 2].map((j) => (p.top[j] * a + p.mid[j] * e + p.low[j] * c) / n)));
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    // Afterglow low on the horizon, strongest at dusk.
    const warm = 1 - smooth(200, 2900, alt);
    if (warm > 0.01) {
      const r = Math.max(h * 0.55, w * 0.42);
      g.save();
      g.translate(view.cx - view.playW * 0.16, h * 0.82);
      g.scale(1.35, 0.8);
      const s = g.createRadialGradient(0, 0, 0, 0, 0, r);
      s.addColorStop(0, `rgba(255,222,160,${0.62 * warm})`);
      s.addColorStop(0.25, `rgba(255,186,120,${0.36 * warm})`);
      s.addColorStop(0.6, `rgba(255,130,110,${0.1 * warm})`);
      s.addColorStop(1, 'rgba(255,120,110,0)');
      g.fillStyle = s;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    g.fillStyle = g.createPattern(grain, 'repeat');
    g.fillRect(0, 0, w, h);
  }

  // ---------- stars, moon, milky way ----------

  // At the top of the sky a third of the stars gather along the milky way.
  // Those hold still, like the milky way; the rest slide a little with the camera.
  function starX(i, y, view, alt, slide) {
    if (i % 3) return wrap(hash(i, 1) * (view.w + 40) - slide, view.w + 40) - 20;
    const x = hash(i, 1) * view.w, a = smooth(7200, 9500, alt);
    if (!a) return x;
    const mid = view.w * 0.5 + view.h * 0.42 - y;
    return lerp(x, mid + (hash(i, 1) + hash(i, 9) - 1) * Math.max(view.w, view.h) * 0.36, a);
  }

  function drawStars(ctx, view, alt, cam, t, amount) {
    if (amount < 0.02) return;
    const { w, h } = view, band = h + 40;
    const n = Math.round(Math.min(300, 100 + w * h / 4200)) * 2;
    for (let i = 0; i < n; i++) {
      const size = hash(i, 3), big = i % 19 === 0, depth = big ? 0.1 : 0.03 + size * 0.05;
      const y = wrap(hash(i, 2) * band + alt * depth * 3, band) - 20;
      const twinkle = 0.72 + 0.28 * Math.sin(t * (0.7 + size * 1.8) + i * 2.4);
      const a = amount * twinkle * lerp(1, clamp(1.15 - y / h), 1 - amount * 0.75) * (big ? 1 : 0.35 + size * 0.6)
        * (i < n / 2 ? 1 : smooth(0.5, 1, amount));   // the second half only comes out up high
      if (a < 0.02) continue;
      const s = big ? (20 + size * 16) : 2.8 + size * size * 4.4;
      ctx.globalAlpha = a > 1 ? 1 : a;
      blit(ctx, big ? starGlow : starDot, starX(i, y, view, alt, cam * depth * 0.5), y, s, s);
    }
    // A shooting star now and then, in the clear high sky.
    const slot = Math.floor(t / 11), life = (t - slot * 11 - 4) / 0.9;
    if (amount > 0.6 && life > 0 && life < 1) {
      const len = 110 * view.scale, x = hash(slot, 81) * w * 0.8 + life * len * 2.4, y = h * (0.08 + hash(slot, 82) * 0.3) + life * len;
      ctx.globalAlpha = Math.sin(life * Math.PI) * 0.8;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(1, 2.4));
      ctx.drawImage(starDot, 0, 12, 12, 1, -len, -0.8, len, 1.6);
      blit(ctx, starDot, 0, 0, 6, 6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawMilky(ctx, view, alt) {
    const a = smooth(7200, 9500, alt);
    if (a <= 0) return;
    const s = Math.max(view.w, view.h) * 1.3;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.95;
    blit(ctx, milky, view.w * 0.5, view.h * 0.42 + (alt - 9600) * 0.03, s, s);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawMoon(ctx, view, alt, shown) {
    const a = curve(MOON, alt) * shown;
    if (a < 0.005) return;
    const x = view.cx + Math.min(view.w * 0.25, 420 * view.scale), y = view.h * (0.2 + alt * 0.000006);
    const r = 27 * view.scale;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.42;
    blit(ctx, moonGlow, x, y, r * 15, r * 15);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a;
    blit(ctx, moonSprite, x, y, r * 2.28, r * 2.28);
    ctx.globalAlpha = 1;
  }

  // ---------- clouds ----------

  // p: parallax against the play field, row: px between rows, width: cloud px, wind: px/s
  const DEPTHS = [
    { p: 0.06, row: 74,  width: 210, wind: 1.6, alpha: 0.62, near: 0, gap: 230, fill: 0.55 },
    { p: 0.15, row: 150, width: 370, wind: 3.4, alpha: 0.8,  near: 0, gap: 390, fill: 0.62 },
    { p: 0.34, row: 330, width: 640, wind: 7,   alpha: 0.88, near: 1, gap: 760, fill: 0.85 },
    { p: 0.72, row: 900, width: 1080, wind: 13, alpha: 0.34, near: 1, gap: 1300, fill: 0.9 },
  ];

  function drawClouds(ctx, view, alt, cam, t) {
    const s = view.scale;
    for (let d = 0; d < DEPTHS.length; d++) {
      const D = DEPTHS[d], row = D.row * s, pxm = U.config.pxPerMetre * D.p;
      const scroll = alt * pxm, maxH = D.width * s * 0.5;
      const first = Math.floor((scroll - maxH) / row), last = Math.ceil((scroll + view.h + maxH) / row);
      // Each row is an endless line of cells with at most one cloud in each.
      const cell = (view.w + D.width * s * 1.3) / Math.max(1, Math.round(view.w / (D.gap * s)));
      const edge = D.width * s * 0.65, shift = t * D.wind * s - cam * D.p;
      const c0 = Math.floor((-edge - shift) / cell) - 1, c1 = Math.floor((view.w + edge - shift) / cell);
      for (let k = first; k <= last; k++) {
        const y = view.h - (k * row - scroll);
        // Each row's density belongs to the row itself, so nothing fades in on screen.
        const amount = amountAt((k * row - view.h * 0.5) / pxm);
        for (let c = c0; c <= c1; c++) {
          const id = k * 16 + d * 9973 + Math.imul(c, 104729);
          const a = clamp((amount * D.fill - hash(id, 4)) * 4) * D.alpha;
          if (a < 0.01) continue;
          const size = D.width * s * (0.62 + hash(id, 5) * 0.62);
          const x = (c + hash(id, 6) * 0.9) * cell + shift;
          if (x < -size / 2 || x > view.w + size / 2) continue;
          const img = tinted[D.near][d === 3 ? 4 + (id & 1) : Math.floor(hash(id, 7) * clouds.length)];
          ctx.globalAlpha = a;
          blit(ctx, img, x, y + (hash(id, 8) - 0.5) * row * 0.7, size, size * CH / CW);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // The sea of cloud below you: overlapping rows that stand on the bottom edge.
  // p: sideways parallax against the play field
  const ROWS = [
    { y: 0.70, size: 250, step: 100, wind: 1.2, p: 0.05, near: 0, a: 0.8 },
    { y: 0.77, size: 330, step: 130, wind: 2.2, p: 0.09, near: 0, a: 0.9 },
    { y: 0.85, size: 430, step: 170, wind: 3.6, p: 0.15, near: 1, a: 0.92 },
    { y: 0.95, size: 540, step: 215, wind: 5.2, p: 0.22, near: 1, a: 0.95 },
    { y: 1.06, size: 680, step: 270, wind: 7.5, p: 0.32, near: 1, a: 0.97 },
  ];
  function drawBank(ctx, view, alt, cam, t) {
    const stand = curve(BANK, alt);
    if (stand <= 0) return;
    const s = view.scale;
    for (let r = 0; r < ROWS.length; r++) {
      const R = ROWS[r], step = R.step * s, size = R.size * s;
      const y0 = R.y * view.h + (1 - stand) * (view.h * 0.42 + r * 50 * s);
      if (y0 - size * 0.4 > view.h) continue;
      const shift = t * R.wind * s - cam * R.p, first = Math.floor((-size - shift) / step), last = Math.ceil((view.w + size - shift) / step);
      if (r === 1) {                         // mist fills in beneath the first row
        const fog = ctx.createLinearGradient(0, y0 - 20 * s, 0, y0 + 130 * s), c = mix(palette.cloud, palette.mid, 0.5);
        fog.addColorStop(0, css(c, 0));
        fog.addColorStop(1, css(c, 0.95));
        ctx.globalAlpha = 1;
        ctx.fillStyle = fog;
        ctx.fillRect(0, y0 - 20 * s, view.w, view.h - y0 + 20 * s);
      }
      ctx.globalAlpha = R.a;
      for (let k = first; k <= last; k++) {
        const id = k + r * 7919, z = size * (0.75 + hash(id, 21) * 0.6);
        const swell = (noise(k * 0.27 + r * 9, r) - 0.5) * size * 0.42;
        blit(ctx, tinted[R.near][Math.floor(hash(id, 22) * 4)], k * step + shift + (hash(id, 23) - 0.5) * step,
          y0 - swell + Math.sin(t * 0.25 + id) * 2 * s, z, z * CH / CW);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- dusk meadow ----------

  let meadow = null;
  const HILLS = [
    // height (share of the ground), roughness, px sunk per metre, colours at crest and foot
    { top: 0.8, amp: 0.19, freq: 0.0062, sink: 4.2, crest: '#a9607a', foot: '#e39a7e' },
    { top: 0.70, amp: 0.22, freq: 0.0046, sink: 5.6, crest: '#713f6c', foot: '#b56c77' },
    { top: 0.47, amp: 0.17, freq: 0.0038, sink: 8,   crest: '#472a53', foot: '#7c486a' },
    { top: 0.24, amp: 0.12, freq: 0.0030, sink: 12,  crest: '#33204a', foot: '#1a1130' },
  ];

  function crestY(H, i, x, s, gh) {
    const n = fbm(x / s * H.freq + i * 40 + 3.3, i * 5, i === 0 ? 4 : 2);
    const ridge = i ? n : 0.5 + (fbm(x / s * 0.0125 + 7.7, 5.4, 5) - 0.5) * 1.5;   // far range is craggy
    return gh * (1 - H.top) + (0.5 - ridge) * 2 * H.amp * gh + gh * 0.12;
  }

  // The meadow is a strip of ground that repeats forever. Past the seam each crest
  // eases back into its own beginning.
  const stripWidth = (view) => Math.round(Math.max(view.w * 1.25, 900 * view.scale));
  function groundY(i, x, s, gh, strip) {
    x = wrap(x, strip);
    const y = crestY(HILLS[i], i, x, s, gh), k = smooth(strip - 260 * s, strip, x);
    return k ? lerp(y, crestY(HILLS[i], i, x - strip, s, gh), k) : y;
  }

  function tree(g, x, y, h, seed) {
    g.beginPath();
    if (seed < 0.55) {                       // slim poplar / cypress
      g.ellipse(x, y - h * 0.52, h * 0.15, h * 0.52, 0, 0, TAU);
    } else {                                 // round oak
      g.rect(x - h * 0.03, y - h * 0.4, h * 0.06, h * 0.45);
      for (let i = 0; i < 5; i++) {
        const a = hash(Math.floor(seed * 999), i) - 0.5, q = h * (0.2 + hash(i, Math.floor(seed * 99)) * 0.08);
        g.moveTo(x + a * h * 0.55 + q, y - h * (0.5 + 0.08 * i));
        g.arc(x + a * h * 0.55, y - h * (0.5 + 0.08 * i), q, 0, TAU);
      }
    }
    g.fill();
  }

  function buildMeadow(view) {
    const s = view.scale, gh = Math.min(view.h * 0.42, 400 * s);
    const strip = stripWidth(view), lap = 2;   // lap: px baked past the seam, so copies overlap
    const ratio = Math.min(2, window.devicePixelRatio || 1, 3200 / strip);
    // Paints something at x, and again across the seam if it overhangs an edge.
    const around = (x, paint) => {
      paint(x);
      if (x < 60 * s) paint(x + strip);
      if (x > strip - 60 * s) paint(x - strip);
    };
    meadow = { w: view.w, h: view.h, s, gh, strip, hills: [], blades: [], lights: [] };
    HILLS.forEach((H, i) => {
      const c = canvas((strip + lap) * ratio, gh * ratio), g = c.getContext('2d');
      const ground = (x) => groundY(i, x, s, gh, strip);
      g.scale(c.width / (strip + lap), c.height / gh);
      const grad = g.createLinearGradient(0, gh * (1 - H.top), 0, gh);
      grad.addColorStop(0, H.crest);
      grad.addColorStop(1, H.foot);
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-5, gh + 5);
      for (let x = -5; x <= strip + 5; x += 3) g.lineTo(x, ground(x));
      g.lineTo(strip + 8, gh + 5);
      g.fill();

      if (i === 1 || i === 2) {              // copses, and a few lit windows
        g.fillStyle = mixHex(H.crest, '#1d1232', i === 1 ? 0.12 : 0.22);
        for (let k = 0; (k + 1) * 11 * s < strip; k++) {
          const x = (k + hash(k, i * 7)) * 11 * s;
          if (noise(x / s * 0.016 + i * 13, 4) < 0.56) continue;
          around(x, (at) => tree(g, at, ground(x) + 3 * s, (i === 1 ? 13 : 25) * s * (0.6 + hash(k, 31) * 0.7), hash(k, 32)));
        }
        for (let k = 0; (k + 1) * 42 * s < strip; k++) {
          const x = (k + hash(k, 61 + i)) * 42 * s;
          if (noise(x / s * 0.008 + 30 * i, 9) > 0.52) meadow.lights.push([x, ground(x) + (12 + hash(k, 62) * 22) * s, i, hash(k, 63)]);
        }
      }
      if (i === 1 || i === 2) {              // grassy dabs that follow the slope
        g.lineWidth = 1.1 * s;
        for (let k = 0; k < strip * (i === 1 ? 0.35 : 0.7) / s; k++) {
          const x = hash(k, 91 + i) * strip, deep = Math.pow(hash(k, 92 + i), 1.6), y = ground(x) + (2 + deep * 90) * s;
          const b = (2 + deep * 4 + hash(k, 94) * 2) * s * (i === 1 ? 0.7 : 1);
          g.strokeStyle = hash(k, 93) > 0.45 ? `rgba(244,166,138,${0.2 * (1 - deep * 0.7)})` : `rgba(40,20,56,${0.22 * (1 - deep * 0.5)})`;
          around(x, (at) => {
            g.beginPath();
            g.moveTo(at, y);
            g.lineTo(at + b * 0.35, y - b);
            g.stroke();
          });
        }
      }
      if (i === 3) {                         // baked short grass, flowers
        g.strokeStyle = H.crest;
        g.lineWidth = 1.3 * s;
        g.beginPath();
        for (let x = 0; x < strip; x += 1.5 * s) {
          const y = ground(x), b = (5 + hash(x * 7, 5) * 12) * s, lean = (noise(x / s * 0.03, 2) - 0.4) * 12 * s;
          around(x, (at) => {
            g.moveTo(at, y + 2);
            g.quadraticCurveTo(at, y - b * 0.6, at + lean, y - b);
          });
        }
        g.stroke();
        for (let k = 0; k < strip * 1.1 / s; k++) {   // layered tufts down the near slope, then flowers
          const x = hash(k, 97) * strip, deep = hash(k, 98), y = ground(x) + (8 + deep * 95) * s, b = (8 + deep * 14) * s;
          const lean = (noise(x / s * 0.03, 2) - 0.4) * 14 * s;
          g.strokeStyle = deep < 0.5 ? `rgba(122,68,104,${0.34 - deep * 0.3})` : `rgba(74,44,92,${0.3})`;
          around(x, (at) => {
            g.beginPath();
            g.moveTo(at, y);
            g.quadraticCurveTo(at, y - b * 0.6, at + lean, y - b);
            g.stroke();
            if (k % 9) return;
            g.fillStyle = ['rgba(255,196,150,.8)', 'rgba(236,140,160,.75)', 'rgba(255,226,190,.7)'][k % 3];
            g.beginPath();
            g.arc(at + lean, y - b, (1 + hash(k, 99) * 1.1) * s, 0, TAU);
            g.fill();
          });
        }
      }
      meadow.hills.push(c);
    });
    // Tall blades that sway every frame.
    for (let k = 0; (k + 1) * 9 * s < strip; k++) {
      const x = (k + hash(k, 71)) * 9 * s, tuft = noise(x / s * 0.02, 7);
      meadow.blades.push([x, groundY(3, x, s, gh, strip) + 3, (12 + tuft * 38 * hash(k, 72)) * s, hash(k, 73)]);
    }
  }
  const mixHex = (a, b, k) => css(mix(hex(a), hex(b), k));

  function drawMeadow(ctx, view, alt, cam, t) {
    if (alt > 110) return;
    if (!meadow || meadow.w !== view.w || meadow.h !== view.h || meadow.s !== view.scale) buildMeadow(view);
    const { gh, s, strip } = meadow, k = gh / 300;
    // Hills slide sideways at the same share of the camera's move as they sink.
    const slideOf = (i) => cam * HILLS[i].sink * k / U.config.pxPerMetre;
    const onScreen = (x, slide) => wrap(x - slide + 60 * s, strip) - 60 * s;
    for (let i = 0; i < HILLS.length; i++) {
      const y = view.h - gh + alt * HILLS[i].sink * k, slide = slideOf(i);
      if (y < view.h) for (let x = -wrap(slide, strip); x < view.w; x += strip) ctx.drawImage(meadow.hills[i], x, y, strip + 2, gh);
      for (const [lx, ly, hill, seed] of meadow.lights) {
        if (hill !== i || y + ly > view.h) continue;
        ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 1.3 + seed * 30);
        blit(ctx, warmDot, onScreen(lx, slide), y + ly, 11 * s, 11 * s);
      }
      if (i === 0 || i === 1) drawFarLanterns(ctx, view, slide, t, y, i);
      ctx.globalAlpha = 1;
    }
    const y0 = view.h - gh + alt * HILLS[3].sink * k;
    if (y0 + gh * 0.5 > view.h) return;
    ctx.strokeStyle = HILLS[3].crest;
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    const near = slideOf(3);
    for (const [home, y, b, seed] of meadow.blades) {
      const x = onScreen(home, near);
      if (x > view.w + 60 * s) continue;
      const sway = (noise(home / s * 0.01 - t * 0.5, 3) - 0.35) * b * 0.9 + Math.sin(t * 1.6 + seed * 9) * b * 0.05;
      ctx.moveTo(x, y0 + y);
      ctx.quadraticCurveTo(x, y0 + y - b * 0.6, x + sway, y0 + y - b);
    }
    ctx.stroke();
  }

  // Other people's lanterns, tiny above the hills.
  function drawFarLanterns(ctx, view, slide, t, y, hill) {
    const s = view.scale, span = view.w + 60 * s, n = Math.max(5, Math.round(view.w / (100 * s)));
    for (let j = 0; j < n; j++) {
      const q = hash(j, 101 + hill), u = wrap(t * (0.006 + q * 0.004) + hash(j, 103 + hill), 1);
      const x = wrap((j + hash(j, 102 + hill)) / n * span - slide, span) - 30 * s + Math.sin(t * 0.2 + j * 3) * 5 * s;
      const size = (hill ? 15 : 9) * s * (0.8 + q * 0.5), ly = y + meadow.gh * (0.42 - u * 0.75);
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
      blit(ctx, warmDot, x, ly, size * 1.5, size * 1.5);
      ctx.fillStyle = '#ffd79a';
      ctx.fillRect(x - size * 0.09, ly - size * 0.13, size * 0.18, size * 0.24);
    }
  }

  // ---------- aurora ----------

  let veil = null, ray = null;
  const CURTAINS = [
    { y: 0.36, h: 0.34, speed: 0.05,  seed: 3,  a: 0.5 },
    { y: 0.50, h: 0.42, speed: -0.04, seed: 11, a: 0.75 },
    { y: 0.63, h: 0.36, speed: 0.07,  seed: 27, a: 0.42 },
  ];
  function drawAurora(ctx, view, alt, cam, t) {
    const a = smooth(6960, 7040, alt) * (1 - smooth(8900, 9700, alt));
    if (a <= 0.005) return;
    const W = Math.min(300, Math.round(view.w / 2.2)), H = Math.min(260, Math.round(view.h / 4));
    if (!veil || veil.width !== W || veil.height !== H) veil = canvas(W, H);
    if (!ray) {
      ray = canvas(1, 128);
      const r = ray.getContext('2d'), q = r.createLinearGradient(0, 0, 0, 128);
      q.addColorStop(0, 'rgba(120,70,220,0)');
      q.addColorStop(0.3, 'rgba(150,80,225,.16)');
      q.addColorStop(0.58, 'rgba(60,190,200,.38)');
      q.addColorStop(0.84, 'rgba(90,255,180,.85)');
      q.addColorStop(0.93, 'rgba(190,255,205,.8)');
      q.addColorStop(1, 'rgba(90,255,170,0)');
      r.fillStyle = q;
      r.fillRect(0, 0, 1, 128);
    }
    // Draw at low resolution; the upscale gives the softness for free.
    const g = veil.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const reach = W / H > 0.8 ? 4.2 : 2;    // more folds on wide screens
    for (const C of CURTAINS) {
      const n = Math.round(W * 1.25), tt = t * C.speed, slide = cam * 0.06 / view.w * reach;
      for (let i = 0; i < n; i++) {
        const u = i / n, f = u * reach + slide;
        const x = (u * 1.3 - 0.15 + 0.2 / reach * Math.sin(f * 3.1 + C.seed + tt * 5) * noise(f * 1.3 + C.seed, tt + 2)) * W;
        const base = (C.y + (noise(f * 0.9 + C.seed, tt * 1.4) - 0.5) * 0.3 + (u - 0.5) * 0.1) * H;
        const rays = 0.5 + 0.5 * noise(f * 26 + C.seed * 3, t * 0.35) + 0.25 * noise(f * 70, t * 0.6);
        const patch = smooth(0.2, 0.7, noise(f * 1.1 - tt * 2.4, C.seed));
        const tall = C.h * H * (0.5 + rays * 0.55);
        g.globalAlpha = Math.min(1, C.a * patch * rays * 0.72);
        g.drawImage(ray, 0, 0, 1, 128, x, base - tall, 1.7, tall);
      }
    }
    g.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a;
    ctx.drawImage(veil, 0, 0, view.w, view.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------- frame ----------

  function draw(ctx, view, game, t) {
    if (!(view.w > 0 && view.h > 0)) return;
    if (!clouds) bakeAll();
    const alt = Math.max(0, game.alt || 0), cam = game.cam || 0;
    updateBack(view, alt);
    updateTints(alt, palette);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(back, 0, 0, view.w, view.h);
    drawMilky(ctx, view, alt);
    drawStars(ctx, view, alt, cam, t, palette.stars);
    drawMoon(ctx, view, alt, game.ending ? 1 - game.ending.settle : 1);   // makes room for the constellation
    drawAurora(ctx, view, alt, cam, t);
    drawBank(ctx, view, alt, cam, t);
    drawClouds(ctx, view, alt, cam, t);
    drawMeadow(ctx, view, alt, cam, t);
  }

  U.sky = { draw, art: { clamp, lerp, smooth, hash, noise, fbm, canvas, pixels, glow, blit } };
})(window.Updraft = window.Updraft || {});
