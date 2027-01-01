// Updraft: storm art. Rain, gusts, lightning, and the mist that hides a fall.
// Only reads game.weather. Every effect eases its own strength, so an event that
// ends early fades out instead of popping.
(function (U) {
  'use strict';

  const A = U.sky.art, TAU = Math.PI * 2;
  const { clamp, lerp, smooth, hash, fbm } = A;
  const wrap = (v, n) => ((v % n) + n) % n;
  const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt));
  const calm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  // ---------- sprites, baked once ----------

  // A raindrop's path, slanted by SLANT, bright at its lower end.
  const SLANT = 0.2;
  const drop = (w, h, soft) => A.pixels(w, h, (x, y, out) => {
    const v = y / h, d = (x + 0.5 - w / 2 + (v - 0.5) * h * SLANT) / soft;
    out[0] = 200; out[1] = 222; out[2] = 240;
    out[3] = Math.exp(-d * d) * Math.pow(v, 1.3) * smooth(1, 0.93, v);
  });
  const farDrop = drop(24, 80, 1), nearDrop = drop(52, 180, 3.4);

  // Shelf of storm cloud, hanging in heavy billows. Tiles sideways. Each billow's
  // foot is paler, so the shape also reads on dark skies.
  const SW = 400, SH = 200;
  const shelf = (() => {
    const lobes = [];
    for (let i = 0; i < 30; i++) {
      const r = 20 + hash(i, 1) * 32, row = i % 3;
      lobes.push([(i + hash(i, 2)) / 30 * SW, 34 + row * 27 + hash(i, 3) * 20 - r * 0.3, r]);
    }
    return A.pixels(SW, SH, (x, y, out) => {
      const k = x / SW, tile = (f, o, n) => lerp(fbm(x * f + o, y * f, n), fbm((x - SW) * f + o, y * f, n), k);
      const n = tile(0.05, 3, 4) - 0.5, m = tile(0.018, 50, 2) - 0.5;
      const px = x + n * 26, py = y + n * 34 + m * 30;
      let edge = 1 - smooth(20, 52, py), light = 0;
      for (const [lx, ly, r] of lobes) {           // later lobes hang in front
        const dx = wrap(px - lx + SW / 2, SW) - SW / 2, dy = py - ly, d = Math.hypot(dx, dy) / r;
        if (d >= 1) continue;
        const cover = smooth(1, 0.72, d);
        light = lerp(light, clamp(0.1 + dy / r * 0.75 + n * 0.5), cover);
        edge = Math.max(edge, smooth(1, 0.66, d));
      }
      out[0] = lerp(30, 138, light); out[1] = lerp(37, 156, light); out[2] = lerp(62, 190, light);
      out[3] = edge * 0.97;
    });
  })();

  // Curling wind lines: brush strokes that sweep down and roll up at the foot.
  // All lean the same way as the rain.
  const WW = 230, WH = 400;
  const winds = [0, 1, 2].map((n) => {
    const c = A.canvas(WW, WH), g = c.getContext('2d');
    const strokes = [0, 1, 2].map((j) => {
      const pts = [], r = [34, 19, 11][j] * (0.8 + hash(n, j) * 0.35);
      const foot = [318, 236, 366][j] - hash(n, j + 9) * 36, x0 = [-8, 34, -62][j], turn = TAU * [1.45, 1.2, 0.85][j];
      const top = [6, 50, 150][j], sweep = [74, 52, 44][j] * (0.8 + hash(n, j + 20) * 0.5);
      for (let i = 0; i <= 40; i++) {              // leans in, then bellies out into the curl
        const v = i / 40;
        pts.push([x0 + sweep * (1 - v) * (1 - v) + Math.sin(v * TAU * 0.9) * 9 * (1 - v), lerp(top, foot, v)]);
      }
      for (let i = 1; i <= 44; i++) {
        const a = i / 44 * turn, q = r * (1 - 0.72 * i / 44);
        pts.push([x0 + r - Math.cos(a) * q - (r - q) * 0.25, foot + Math.sin(a) * q * 0.9]);
      }
      return pts;
    });
    const ribbon = (pts, width) => {
      const left = [], right = [], last = pts.length - 1;
      for (let i = 0; i <= last; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(last, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const q = width * Math.pow(Math.sin(Math.PI * Math.pow(i / last, 1.2)), 0.8) / 2 / len;
        const nx = (a[1] - b[1]) * q, ny = (b[0] - a[0]) * q, x = WW / 2 - 12 + pts[i][0];
        left.push([x + nx, pts[i][1] + ny]); right.push([x - nx, pts[i][1] - ny]);
      }
      g.beginPath();
      for (const p of left.concat(right.reverse())) g.lineTo(p[0], p[1]);
      g.fill();
    };
    // A slate shadow under each stroke lets the pale line show on a peach sky.
    for (const [width, color] of [[13, 'rgba(40,56,92,0.14)'], [8.5, 'rgba(40,56,92,0.32)'], [4.4, 'rgba(232,244,255,0.95)']]) {
      g.fillStyle = color;
      strokes.forEach((p, j) => ribbon(p, width * (j ? 0.66 : 1)));
    }
    return c;
  });

  // Thunderhead, unlit and lit from inside.
  const thunder = (lit) => A.pixels(256, 176, (x, y, out) => {
    const n = fbm(x * 0.028, y * 0.034, 5), fine = fbm(x * 0.07 + 30, y * 0.07, 3);
    const d = Math.hypot((x - 128) / 128, (y - 74) / 96), body = 1 - smooth(0.55, 0.95, d + (n - 0.5) * 0.8);
    if (lit) {
      const heart = Math.exp(-d * d * 5), vein = smooth(0.3, 0.68, n * 0.65 + fine * 0.35);
      out[0] = lerp(150, 246, heart); out[1] = lerp(120, 238, heart); out[2] = 255;
      out[3] = body * Math.exp(-d * d * 2.6) * (0.22 + 0.78 * vein);
    } else {
      out[0] = 24 + n * 46; out[1] = 20 + n * 40; out[2] = 48 + n * 62;
      out[3] = body * 0.95;
    }
  });
  const cloudDark = thunder(false), cloudLit = thunder(true);
  const violet = A.glow(128, [176, 150, 255], 1.6);

  // Mist for the fall: thick all round, thinner over the lantern at its centre.
  const veilHole = A.pixels(128, 128, (x, y, out) => {
    out[0] = 30; out[1] = 37; out[2] = 62;
    out[3] = lerp(0.5, 0.95, smooth(0.02, 0.24, Math.hypot(x - 63.5, y - 63.5) / 64));
  });
  const wisp = A.pixels(160, 200, (x, y, out) => {
    const n = fbm(x * 0.04 + 7, y * 0.014, 4), d = Math.hypot((x - 80) / 80, (y - 100) / 100);
    out[0] = 88; out[1] = 102; out[2] = 138;
    out[3] = smooth(0.3, 0.75, n) * Math.pow(clamp(1 - d), 0.8);
  });

  // ---------- private, eased state ----------

  let rain = 0, rainRun = 0;                       // strength, seconds of falling
  let press = 0, shelfIn = 0, gather = 0, blow = 0, blowRun = 0, force = 1;  // storm's darkness, how far the
                                                   // shelf has come down, warning lines, racing lines
  let blowSide = -1, lastCam = null;               // the way the lines blow; camera last frame
  let head = 0, headIn = 0, lit = 0, leader = 0, boltX = 0, boltSide = 1, boltSeed = null;
  let struck = null, age = 9;                      // seed of the last strike, seconds since
  let direct = false, hitX = 0, hitY = 0;          // it hit the lantern, and where
  let charging = false, lastX = null, driftX = 0;  // bolt warning last frame; lantern's sideways px/s
  let cue = 0, cueHeld = 0, cueSize = 1;           // the warning ring: strength, 0..1 in danger, 1..0 closing in
  let veil = 0, fallRun = 0;
  let bolt = null;

  // ---------- rain ----------

  function drawRain(ctx, view, cam, img, count, speed, size, alpha, salt) {
    const s = view.scale, slide = view.h * SLANT;
    for (let i = 0; i < count; i++) {
      const z = 0.6 + hash(i, salt) * 0.6, h = img.height * size * z * s, w = img.width * size * z * s;
      const span = view.h + h, run = hash(i, salt + 1) * span + rainRun * speed * (0.6 + z * 0.5) * s;
      const y = run % span - h, wide = view.w + slide + w;
      const x = wrap(hash(i, salt + 2 + Math.floor(run / span) * 7) * wide - cam * z, wide) - y * SLANT;
      ctx.globalAlpha = alpha * (0.35 + z * 0.55);
      ctx.drawImage(img, x - w, y, w, h);
    }
  }

  // ---------- gusts ----------

  // The shelf comes down from the top, but never goes back up: clouds sliding up the screen
  // look just like the lantern falling. It thins out where it is, sinking a little as it does,
  // the way everything passes a rising lantern.
  function drawShelf(ctx, view, cam, t) {
    const s = view.scale, passed = 1 + 0.25 * (1 - clamp(press / Math.max(shelfIn, 0.01)));
    for (let j = 0; j < 2; j++) {
      const w = Math.round(SW * (j ? 1.15 : 1.6) * s), h = Math.min(view.h * 0.5, SH * 1.35 * s) * (j ? 1 : 1.25);
      const y = -h * (1 - shelfIn * (j ? 0.92 : 1)) - h * 0.06, tall = (y + h) * passed - y;   // stretched, so its top stays hidden
      ctx.globalAlpha = (shelfIn > press + 0.01 ? smooth(0, 1, press / shelfIn) : 1) * clamp(shelfIn * 2.5) * (j ? 1 : 0.7);
      const x0 = -Math.round(wrap(t * (j ? 46 : -24) * s + j * 90 + cam * (j ? 0.5 : 0.35), w) * 2) / 2;   // whole pixels, so tiles meet cleanly
      for (let x = x0; x < view.w; x += w) ctx.drawImage(shelf, x, y, w, tall);
    }
  }

  // The lines are painted blowing left; a gust to the right is drawn mirrored.
  function facing(ctx, view, paint) {
    ctx.save();
    if (blowSide > 0) { ctx.translate(view.w, 0); ctx.scale(-1, 1); }
    paint();
    ctx.restore();
  }

  // Warning: lines feel their way down out of the shelf and curl at the end.
  function drawGather(ctx, view, t) {
    const s = view.scale, n = Math.max(4, Math.round(view.w / (105 * s)));
    for (let i = 0; i < n; i++) {
      const grow = clamp(gather * 1.5 - hash(i, 61) * 0.5);
      if (grow <= 0.02) continue;
      const z = (0.62 + hash(i, 62) * 0.35) * s, show = grow * (2 - grow);
      const x = (i + 0.5 + (hash(i, 63) - 0.5) * 0.5) / n * view.w + Math.sin(t * 1.3 + i * 2) * 7 * s;
      ctx.globalAlpha = Math.min(1, gather * 2) * 0.9 * force;
      ctx.drawImage(winds[i % 3], 0, 0, WW, WH * show, x - WW * z / 2, view.h * 0.06 + (hash(i, 64) * 70 + blowRun * 900) * s,
        WW * z, WH * show * z);
    }
  }

  function drawBlow(ctx, view, front) {
    const s = view.scale, n = Math.round((front ? 2 : 10) + view.w / (front ? 500 : 90));
    for (let i = front ? 100 : 0, end = i + n; i < end; i++) {
      const z = (0.55 + hash(i, 71) * 0.6) * (front ? 1.5 : 1) * s, h = WH * z * 1.15, span = view.h + h;
      const run = (hash(i, 72) + blowRun * (1.25 + hash(i, 73) * 0.7) * (front ? 1.3 : 1)) * span, lap = Math.floor(run / span);
      if (!lap) continue;                          // everything enters from the top
      const y = run % span - h, wide = view.w + WW * z;
      const x = wrap(hash(i, 74 + lap) * wide - y * 0.55, wide) - WW * z;    // sweeps across as it comes down
      ctx.globalAlpha = blow * (front ? 0.35 : 0.6 + hash(i, 75) * 0.4);
      ctx.drawImage(winds[i % 3], x, y, WW * z, h);
    }
  }

  // ---------- lightning ----------

  // Points are [wander, 0..1 down the path, kink]: sideways px at scale 1, positive = away
  // from the lantern. Wander is squeezed where there is little room; kinks never are.
  function makeBolt(seed) {
    const N = 64, off = new Array(N + 1).fill(0), main = [], branches = [];
    for (let step = N, amp = 46, k = 0; step > 1; step /= 2, amp *= 0.66) {
      for (let i = step / 2; i < N; i += step) off[i] = (off[i - step / 2] + off[i + step / 2]) / 2 + (hash(seed, k++) - 0.5) * 2 * amp;
    }
    for (let i = 0; i <= N; i++) main.push([off[i], clamp(i / N + (hash(seed, 150 + i) - 0.5) * 0.014), (hash(seed, 300 + i) - 0.5) * 13]);
    for (let b = 0; b < 6; b++) {
      const from = 5 + Math.floor((b + hash(seed, 90 + b) * 0.8) * 8.6), p = main[from], pts = [p];
      const out = hash(seed, 100 + b) < 0.72, len = out ? 7 + Math.floor(hash(seed, 110 + b) * 9) : 4;
      for (let i = 1, x = p[0], y = p[1]; i <= len; i++) {
        x += (out ? 1 : -1) * (hash(seed, 120 + b * 20 + i) * 24 - 5);
        y += 0.003 + hash(seed, 700 + b * 20 + i) * 0.023;
        pts.push([x, y, p[2]]);
      }
      branches.push(pts);
    }
    return { main, branches };
  }

  function trace(ctx, view, pts, upTo) {
    const s = view.scale, y0 = 62 * s, h = view.h * 1.03 - y0, n = (pts.length - 1) * upTo;
    const room = clamp((boltSide > 0 ? view.w - boltX : boltX) / (90 * s));
    const across = (p) => boltX + (p[0] * (p[0] > 0 ? room : 0.2 + 0.2 * room) + p[2]) * boltSide * s;
    for (let i = 0; i <= n; i++) {
      const y = y0 + pts[i][1] * h, trunk = pts === bolt.main;
      let x = across(pts[i]);
      if (direct) {                                // bent onto the lantern, where it ends
        const root = trunk ? pts[i] : pts[0], at = y0 + root[1] * h;     // a branch moves with its root
        if (at > hitY) {
          if (trunk) ctx.lineTo(hitX, hitY);
          return;
        }
        x += (hitX - across(root)) * smooth(0.15, 1, (at - y0) / (hitY - y0));
      }
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
  }

  function strokeBolt(ctx, view, width, color, alpha, branches) {
    ctx.lineWidth = width * view.scale * (branches ? 0.5 : 1);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    if (branches) for (let b = 0; b < bolt.branches.length; b++) trace(ctx, view, bolt.branches[b], 1);
    else trace(ctx, view, bolt.main, 1);
    ctx.stroke();
  }

  function drawBolt(ctx, view) {
    const s = view.scale, w = 330 * s, h = 210 * s, y = h * 0.28;
    if (head > 0.01) {
      ctx.globalAlpha = head;
      A.blit(ctx, cloudDark, boltX, y - (1 - headIn) * 50 * s, w, h);
    }
    const on = age < 1.2, glow = on ? 1 - smooth(0.1, 1.1, age) : 0;
    ctx.globalCompositeOperation = 'lighter';
    const light = Math.max(lit, glow);
    if (light > 0.01) {
      ctx.globalAlpha = light * 0.45;
      A.blit(ctx, violet, boltX, y, w * 1.25, h * 1.5);
      ctx.globalAlpha = light;
      A.blit(ctx, cloudLit, boltX, y - (1 - headIn) * 50 * s, w, h);
    }
    if (bolt && (on || leader > 0.01)) {
      ctx.save();
      ctx.lineJoin = ctx.lineCap = 'round';
      if (on) {
        ctx.globalAlpha = glow * 0.42;
        A.blit(ctx, violet, boltX, view.h * 0.5, 300 * s, view.h * 1.25);
        const core = 1 - smooth(0.06, 0.6, age);
        ctx.globalAlpha = core;
        A.blit(ctx, violet, boltX, 58 * s, 150 * s, 90 * s);
        for (let b = 0; b < 2; b++) {
          for (let j = 0; j < 5; j++) strokeBolt(ctx, view, 30 - j * 6, '#7f63ff', glow * (0.05 + j * 0.02), b);
          strokeBolt(ctx, view, 4.5, '#b9a8ff', glow * 0.6, b);
          strokeBolt(ctx, view, 1 + core * 1.6, '#ffffff', core, b);
        }
      } else {
        ctx.globalAlpha = leader * 0.7;
        ctx.strokeStyle = '#cfc2ff';
        ctx.lineWidth = 1.3 * s;
        ctx.beginPath();
        trace(ctx, view, bolt.main, leader * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
    // One smooth flash per strike: quick rise, slow fall, never repeated.
    const most = (direct ? 0.8 : 0.3) * (calm.matches ? 0.2 : 1);
    const flash = on ? smooth(0, 0.07, age) * Math.exp(-Math.max(0, age - 0.07) * (direct ? 4.5 : 6)) * most : 0;
    if (flash > 0.004) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = '#d9d0ff';
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  // ---------- per frame ----------

  function update(view, game, dt) {
    const W = game.weather, warn = W.stage === 'warn', gust = W.kind === 'gust', strike = W.kind === 'bolt';
    rain = ease(rain, W.rain, 4, dt);
    rainRun = rain > 0.01 ? rainRun + dt : 0;

    if (gust) { blowSide = W.side < 0 ? -1 : 1; force = W.force; }
    // The sky only starts to clear once the wind has dropped, and takes a few seconds over it.
    const over = gust && !warn && W.k > 0.9;
    press = ease(press, gust && !over ? W.force * (warn ? 0.2 + 0.72 * smooth(0, 1, W.k) : 1) : 0, gust && !over ? 9 : 1.3, dt);
    shelfIn = press < 0.01 ? 0 : Math.max(shelfIn, press);
    gather = gust && warn ? ease(gather, W.k, 12, dt) : ease(gather, 0, 9, dt);
    const hit = gust && !warn;
    blow = ease(blow, hit ? clamp(W.wind) * W.force : 0, hit ? 14 : 5, dt);
    blowRun = hit || blow > 0.01 ? blowRun + dt : 0;

    if (dt > 0) {
      if (lastX !== null) driftX = ease(driftX, (game.x - lastX) / dt, 10, dt);
      lastX = game.x;
    }
    if (lastCam !== null) boltX -= game.cam - lastCam;   // a bolt stays where it struck
    lastCam = game.cam;
    if (strike && W.seed !== boltSeed) {
      boltSeed = W.seed; boltSide = W.side < 0 ? -1 : 1;
      bolt = makeBolt(W.seed);
      leader = 0; age = 9; direct = false;
      boltX = aim(view, game);
    }
    if (strike && warn) {
      boltX = ease(boltX, aim(view, game), 1.5 + W.k * 7, dt);      // follow the lantern, then commit
      const pulse = calm.matches ? 0.7 : 0.62 - 0.38 * Math.cos(W.k * TAU * 2);   // two slow pulses
      lit = ease(lit, (0.25 + 0.75 * W.k) * pulse, 14, dt);
      leader = ease(leader, smooth(0.5, 1, W.k), 14, dt);
    } else {
      lit = ease(lit, 0, 5, dt);
      leader = ease(leader, 0, 8, dt);
    }
    head = ease(head, (strike && warn) || age < 0.45 ? 1 : 0, strike ? 5 : 3, dt);
    headIn = head < 0.01 ? 0 : Math.max(headIn, head);   // like the shelf, it fades without rising
    // A strike that puts the flame out ends its event at once, so 'hit' is never seen.
    const fatal = charging && game.out;
    charging = strike && warn;
    if (((strike && !warn) || fatal) && struck !== boltSeed) {
      struck = boltSeed;
      age = 0;
      direct = game.struck > 0.9;
      hitX = game.x; hitY = view.lanternY - 30 * view.scale;
      if (direct) U.particles.shock(game.x, view.lanternY);
    } else age += dt;

    // Gone as soon as the danger is: a bolt's ring must not outlast its strike.
    const near = (gust && W.k < (warn ? 2 : 0.85)) || (strike && warn);
    if (near && cue < 0.02) cueHeld = U.storm.exposed(game) ? 1 : 0;
    cue = ease(cue, near ? 1 : 0, 7, dt);
    if (near) cueSize = warn ? 1 - W.k : 0;
    cueHeld = ease(cueHeld, U.storm.exposed(game) ? 1 : 0, 12, dt);

    const sink = clamp(game.sink || 0);
    veil = ease(veil, game.out ? smooth(0, 0.28, sink) * (1 - smooth(0.7, 0.97, sink)) : 0, 9, dt);
    fallRun = veil > 0.005 ? fallRun + dt * (calm.matches ? 0.35 : 1) : 0;
  }

  function aim(view, game) {
    const s = view.scale, x = game.x + driftX * 0.3 + boltSide * 104 * s;   // lead the sway a little
    return Math.min(view.w - 32 * s, Math.max(32 * s, x));
  }

  // A ring that closes on the lantern as danger nears: coral and heavy while the player
  // is holding, thin and pale once they have let go.
  function drawCue(ctx, view, game, t) {
    const s = view.scale, r = (66 + 95 * cueSize + Math.sin(t * 9) * 2.5 * cueHeld) * s;
    const color = 'rgb(' + [[190, 255], [222, 120], [255, 82]].map(([a, b]) => Math.round(lerp(a, b, cueHeld))) + ')';
    ctx.beginPath();
    ctx.arc(game.x, view.lanternY, r, 0, TAU);
    for (const [width, style, alpha] of [[5, '#1b1230', 0.35], [2, color, 1]]) {
      ctx.lineWidth = (width + 3.5 * cueHeld) * s;
      ctx.strokeStyle = style;
      ctx.globalAlpha = cue * alpha * lerp(0.6, 1, cueHeld);
      ctx.stroke();
    }
  }

  // Sparks crawling over a lantern that lightning has just hit.
  function drawCrackle(ctx, view, game, t) {
    const s = view.scale, tick = calm.matches ? 0 : Math.floor(t * 14), a = smooth(0.15, 0.8, game.struck);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.8;
    A.blit(ctx, violet, game.x, view.lanternY, 260 * s, 280 * s);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const from = hash(i, tick) * TAU, r = (36 + hash(i, tick + 1) * 16) * s;
      for (let j = 0; j <= 6; j++) {
        const q = from + j * 0.2, d = r + (hash(i * 9 + j, tick + 2) - 0.5) * 24 * s;
        const x = game.x + Math.cos(q) * d, y = view.lanternY + Math.sin(q) * d * 1.25;
        if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
    }
    for (const [w, color, k] of [[5, '#8d74ff', 0.45], [1.6, '#ffffff', 1]]) {
      ctx.lineWidth = w * s;
      ctx.strokeStyle = color;
      ctx.globalAlpha = a * k;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawBack(ctx, view, game, t, dt) {
    update(view, game, dt);
    if (press > 0.01) {                            // the whole sky darkens under a storm
      ctx.globalAlpha = press * 0.34;
      ctx.fillStyle = '#141a33';
      ctx.fillRect(0, 0, view.w, view.h);
    }
    if (rain > 0.01) drawRain(ctx, view, game.cam, farDrop, Math.round(rain * Math.min(260, 90 + view.w * view.h / 4200)), 1050, 0.8, 0.6 * Math.min(1, rain * 2), 11);
    if (press > 0.01) drawShelf(ctx, view, game.cam, t);
    if (gather > 0.01) facing(ctx, view, () => drawGather(ctx, view, t));
    if (blow > 0.01) facing(ctx, view, () => drawBlow(ctx, view, false));
    if (head > 0.01 || lit > 0.01 || age < 1.2) drawBolt(ctx, view);
    ctx.globalAlpha = 1;
  }

  function drawFront(ctx, view, game, t) {
    if (rain > 0.01) drawRain(ctx, view, game.cam, nearDrop, Math.round(rain * Math.min(22, 8 + view.w / 80)), 1700, 1, 0.3 * Math.min(1, rain * 2), 31);
    if (blow > 0.01) facing(ctx, view, () => drawBlow(ctx, view, true));
    if (game.struck > 0.15) drawCrackle(ctx, view, game, t);
    if (cue > 0.01 && !game.trailer) drawCue(ctx, view, game, t);
    if (veil > 0.005) {
      const r = 2 * Math.hypot(Math.max(game.x, view.w - game.x), Math.max(view.lanternY, view.h - view.lanternY));
      const s = view.scale, n = Math.round(8 + view.w / 180);
      ctx.globalAlpha = veil;
      A.blit(ctx, veilHole, game.x, view.lanternY, r, r);
      for (let i = 0; i < n; i++) {                // torn mist rushing up past the fall
        const w = (200 + hash(i, 81) * 240) * s, h = w * 1.7, span = view.h + h;
        const run = (hash(i, 82) + fallRun * (1.1 + hash(i, 83) * 0.9)) * span;
        ctx.globalAlpha = veil * (0.28 + hash(i, 84) * 0.3);
        ctx.drawImage(wisp, hash(i, 85 + Math.floor(run / span)) * (view.w + w) - w, view.h - run % span, w, h);
      }
    }
    ctx.globalAlpha = 1;
  }

  U.weather = { drawBack, drawFront };
})(window.Updraft = window.Updraft || {});
