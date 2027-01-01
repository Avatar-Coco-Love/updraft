// Updraft: small moving lights. Mote sparkles, flame embers and updraft streaks.
// One fixed pool of objects, so nothing is allocated while playing.
(function (U) {
  'use strict';

  const A = U.sky.art;
  const MAX = 260;
  const EMBER = 1, SPARK = 2, FLOW = 3, FLASH = 4, STREAK = 5;
  const pool = [];
  for (let i = 0; i < MAX; i++) pool.push({ kind: 0, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 1, seed: 0, ox: 0, oy: 0 });

  const ember = A.glow(32, [255, 138, 52], 2);
  const spark = A.glow(32, [255, 214, 130], 2);
  const core = A.glow(16, [255, 250, 226], 1.4);
  const halo = A.glow(128, [255, 196, 104], 2);

  // Long wavy strokes of moving air, tapered at both ends.
  const streaks = [0, 1, 2].map((k) => A.pixels(20, 200, (x, y, out) => {
    const v = y / 199, mid = 10 + Math.sin(v * 5 + k * 2.1) * 5;
    out[0] = 255; out[1] = 214; out[2] = 166;
    const d = Math.abs(x - mid) / (1 + Math.sin(v * Math.PI) * 1.3);
    out[3] = Math.exp(-d * d) * Math.pow(Math.sin(v * Math.PI), 1.5);
  }));

  let next = 0, emberDebt = 0, streakDebt = 0;
  let lanternX = 0, lanternY = 0, scale = 1, lastCam = null;

  function spawn(kind, x, y, vx, vy, life, size) {
    // Prefer a free slot near the cursor; otherwise reuse the oldest-ish one.
    for (let i = 0; i < 24 && pool[next].kind; i++) next = (next + 1) % MAX;
    const p = pool[next];
    next = (next + 1) % MAX;
    p.kind = kind; p.x = p.ox = x; p.y = p.oy = y; p.vx = vx; p.vy = vy;
    p.age = 0; p.life = life; p.size = size; p.seed = Math.random();
    return p;
  }

  const rnd = (a, b) => a + Math.random() * (b - a);

  function burst(x, y, value) {
    const rich = Math.min(8, Math.round(Math.log2(Math.max(1, value || 1)) * 2));
    spawn(FLASH, x, y, 0, 0, 0.45, 120 * scale);
    for (let i = 0; i < 12 + rich; i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(30, 150) * scale;
      spawn(SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v - 20 * scale, rnd(0.45, 1.05), rnd(5, 12) * scale);
    }
    for (let i = 0; i < 6 + (rich >> 1); i++) {
      // vx/vy hold the sideways bow of the path toward the lantern.
      const p = spawn(FLOW, x, y, rnd(-70, 70) * scale, rnd(-60, 40) * scale, rnd(0.45, 0.85), rnd(10, 17) * scale);
      p.age = -i * 0.025;
    }
  }

  // Lightning hits the lantern: fire and sparks thrown out of it.
  function shock(x, y) {
    spawn(FLASH, x, y, 0, 0, 0.6, 330 * scale);
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(120, 520) * scale;
      spawn(i % 3 ? SPARK : EMBER, x, y, Math.cos(a) * v * (i % 3 ? 1 : 0.4), Math.sin(a) * v * (i % 3 ? 1 : 0.4), rnd(0.5, 1.3), rnd(7, 16) * scale);
    }
  }

  // A little light flying to the lantern, from one of its flock.
  function gift(x, y) {
    spawn(FLASH, x, y, 0, 0, 0.5, 60 * scale);
    for (let i = 0; i < 5; i++) {
      const p = spawn(FLOW, x, y, rnd(-26, 26) * scale, rnd(-30, 10) * scale, rnd(0.7, 0.9), rnd(10, 16) * scale);
      p.age = -i * 0.05;
    }
  }

  // One soft point of light, for other files to draw with.
  function glint(ctx, x, y, size, alpha) {
    ctx.globalAlpha = alpha;
    A.blit(ctx, spark, x, y, size * 1.5, size * 1.5);
    A.blit(ctx, core, x, y, size * 0.6, size * 0.6);
  }

  function update(dt, view, game) {
    dt = Math.min(dt, 0.1);
    // Particles live in screen px, so the camera's move slides them all the other way.
    const pan = lastCam === null ? 0 : lastCam - game.cam;
    lastCam = game.cam;
    lanternX = game.x; lanternY = view.lanternY; scale = view.scale;
    const s = scale, boost = game.boost || 0;
    // How fast the world slides down, or up when sinking.
    const fall = Math.max(-500, (game.speed || 0) * U.config.pxPerMetre);

    emberDebt += game.out || (game.ending && game.ending.lantern < 0.5) ? 0 : dt * (5 + boost * 20) * (0.3 + 0.7 * game.fuel);
    while (emberDebt > 1) {
      emberDebt--;
      spawn(EMBER, lanternX + rnd(-7, 7) * s - Math.sin(game.tilt || 0) * 46 * s, lanternY + rnd(42, 50) * s,
        rnd(-13, 13) * s, (rnd(14, 46) + boost * 50) * s + Math.min(fall, 400) * 0.35, rnd(0.8, 2.1), rnd(3.5, 8) * s);
    }
    streakDebt += dt * U.storm.lift(game) * (9 + view.w / 110);
    while (streakDebt > 1) {
      streakDebt--;
      // Gather around the lantern but leave the middle clear.
      const near = Math.random() < 0.55;
      const x = near ? lanternX + (Math.random() < 0.5 ? -1 : 1) * rnd(40, 150) * s : rnd(0, view.w);
      spawn(STREAK, x, rnd(-0.15, 0.7) * view.h, 0, rnd(420, 760) * s + Math.min(fall, 500), rnd(0.5, 0.95), rnd(90, 210) * s);
    }

    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.kind) continue;
      p.age += dt;
      p.x += pan; p.ox += pan;
      if (p.age >= p.life || p.y > view.h + 220 * s) { p.kind = 0; continue; }
      if (p.kind === FLOW) {
        const k = A.clamp(p.age / p.life), e = k * k, bow = Math.sin(k * Math.PI);
        p.x = A.lerp(p.ox, lanternX, e) + p.vx * bow;
        p.y = A.lerp(p.oy, lanternY + 18 * s, e) + p.vy * bow;
      } else {
        if (p.kind === SPARK) {
          const drag = Math.exp(-dt * 3);
          p.vx *= drag;
          p.vy = p.vy * drag + 34 * s * dt;
        } else if (p.kind === EMBER) {
          p.vx += Math.sin(p.age * 5 + p.seed * 20) * 34 * s * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  function draw(ctx, view, game, t) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.kind || p.age < 0) continue;
      const k = p.age / p.life, out = 1 - k;
      if (p.kind === STREAK) {
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.26 * (game.boost || 0);
        ctx.drawImage(streaks[i % 3], p.x - 7 * view.scale, p.y, 14 * view.scale, p.size);
      } else if (p.kind === FLASH) {
        const z = p.size * (0.5 + k * 0.8);
        ctx.globalAlpha = out * out * 0.8;
        A.blit(ctx, halo, p.x, p.y, z, z);
      } else {
        const flick = 0.75 + 0.25 * Math.sin(t * 17 + p.seed * 50), flow = p.kind === FLOW;
        const a = (flow ? Math.min(1, k * 6) : out) * flick, z = p.size * (flow ? 1.2 - k * 0.5 : 0.5 + out * 0.5);
        ctx.globalAlpha = a;
        A.blit(ctx, p.kind === EMBER ? ember : spark, p.x, p.y, z * 1.5, z * 1.5);
        A.blit(ctx, core, p.x, p.y, z * 0.5, z * 0.5);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  U.particles = { update, draw, burst, shock, gift, glint };
})(window.Updraft = window.Updraft || {});
