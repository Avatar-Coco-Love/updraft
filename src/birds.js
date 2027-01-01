// Updraft: bird flocks in the Cloud Sea. Each crosses the sky at its own height, timed to meet
// a lantern that keeps holding. Let go, and they have passed by the time it gets there.
// Flying into one costs a little flame and a stumble, as much as you are holding.
(function (U) {
  'use strict';
  const C = U.config, B = C.birds, A = U.sky.art;
  const { clamp, hash } = A;

  const flocks = new Map();    // place in B.alts -> { x: world px of the leader, dir, speed, away, hit, set }
  const done = new Set();      // flocks already met on this climb
  const feathers = [];         // { x: world px, alt, vx, age, seed }
  let seen = false;

  const screenX = (x, view, game) => view.cx + x - game.cam;
  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  // Where bird j flies, in px at scale 1 from the leader: a ragged V, seen from the side.
  // `away` is seconds since the flock broke up.
  const spot = { x: 0, y: 0 };
  function spotOf(j, f, t) {
    const row = Math.ceil(j / 2), side = j % 2 ? -1 : 1, burst = f.away * (90 + hash(j, 1) * 120);
    spot.x = -f.dir * (row * 27 + (side > 0 ? 9 : 0)) + (hash(j, 2) - 0.5) * 2 * burst;
    spot.y = side * row * 12 + Math.sin(t * 1.4 + j * 1.9) * 4 - burst * (0.25 + hash(j, 3) * 0.6);
    return spot;
  }

  function enter(view, game) {
    const speed = B.speed * U.state.speedAt(game.flame, 0) * view.playW / 390;   // keeps pace with a stronger flame
    return { x: 0, dir: Math.random() < 0.5 ? -1 : 1, speed, away: 0, hit: false, set: false };
  }

  // Until it comes into view, a flock times itself so that its tail would meet a lantern that
  // holds from now on. Then it keeps straight on, and letting go lets it pass.
  function aim(f, alt, view, game) {
    const size = view.playW / 390, meet = Math.max(0, alt - game.alt) / U.state.speedAt(game.flame, 0.95);
    const sway = Math.sin(game.sway + meet * 2 * Math.PI / C.sway.period) * C.sway.width * size;
    f.x = U.state.pathAhead(game, view, alt - game.alt) + sway - f.dir * (f.speed * meet - 75 * view.scale);
    f.set = Math.abs(screenX(f.x, view, game) - view.cx) < view.w / 2 + 12 * view.scale || screenY(alt, view, game) > 130 * view.scale;
  }

  function strike(f, alt, game, view) {
    f.hit = true;
    const hurt = U.storm.exposure(game);
    game.fuel = Math.max(Math.min(game.fuel, C.fuelEmbers), game.fuel - B.cost * hurt);
    game.boost *= 1 - 0.8 * hurt;                                      // a stumble
    game.slide += f.dir * B.shove * (0.4 + 0.6 * hurt) * view.playW / 390;
    game.jolt = 1;
    for (let i = 0; i < 9; i++) {
      feathers.push({ x: game.x - view.cx + game.cam, alt: game.alt, vx: (Math.random() - 0.5) * 190 + f.dir * 40, age: 0, seed: Math.random() * 9 });
    }
  }

  function update(dt, view, game, t) {
    const s = view.scale;
    seen = false;
    B.alts.forEach((alt, i) => {
      if (done.has(i)) return;
      const y = screenY(alt, view, game);
      let f = flocks.get(i);
      if (!f) {                                      // only ever enters from above the screen
        if (game.ending || y > -20 * s || y < -110 * s) return;
        flocks.set(i, f = enter(view, game));
      }
      if (!f.set) aim(f, alt, view, game);
      else f.x += f.dir * f.speed * dt * (1 + f.away * 2);
      if (f.hit || f.away) f.away += dt;
      const x = screenX(f.x, view, game);
      if (game.ending || y > view.h + 110 * s || f.away > 4 || (x - view.cx) * f.dir > view.w / 2 + 240 * s) {
        flocks.delete(i);
        done.add(i);
        return;
      }
      if (f.away || game.out) return;
      if (U.tailwind.on(game) && Math.hypot(x - game.x, y - view.lanternY) < 230 * s) { f.away = dt; return; }   // they scatter from a rush
      for (let j = 0; j < B.count && !f.hit; j++) {
        const p = spotOf(j, f, t);
        if (Math.hypot((x + p.x * s - game.x) / (B.reach * s), (y + p.y * s - view.lanternY) / (B.reach * 1.2 * s)) < 1) strike(f, alt, game, view);
      }
      const inView = x > -10 * s && x < view.w + 10 * s, past = (x - game.x) * f.dir;   // past: until the last has gone by
      if (!f.hit && inView && y > 20 * s && y < view.lanternY + 20 * s && past < 170 * s) seen = true;
    });
    for (let i = feathers.length - 1; i >= 0; i--) {
      const q = feathers[i];
      q.age += dt;
      q.vx *= Math.exp(-dt * 1.8);
      q.x += (q.vx + Math.sin(q.age * 4 + q.seed) * 26) * s * dt;
      q.alt -= dt * 0.9;
      if (q.age > 2.6) feathers.splice(i, 1);
    }
  }

  // One bird, seen from the side and a little below. flap -1..1.
  function bird(ctx, x, y, s, dir, flap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * dir, s);
    const lift = -flap * 15;
    const wing = (root, tip, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(root + 5, 0);
      ctx.quadraticCurveTo(root + 3 + tip * 0.3, lift * 0.75 - 3, root + tip, lift);
      ctx.quadraticCurveTo(root - 5 + tip * 0.3, lift * 0.45, root - 6, 1);
      ctx.fill();
    };
    wing(2, 11, '#4a5688');                          // far wing
    ctx.fillStyle = '#28315c';
    ctx.beginPath();                                 // body, neck and tail
    ctx.moveTo(18, -2.5);
    ctx.quadraticCurveTo(10, -5, 2, -3.4);
    ctx.quadraticCurveTo(-8, -2.5, -16, -1.5);
    ctx.lineTo(-15, 1.5);
    ctx.quadraticCurveTo(-4, 4.5, 6, 2.6);
    ctx.quadraticCurveTo(12, 1, 18, -2.5);
    ctx.fill();
    wing(0, -14, '#28315c');
    ctx.strokeStyle = 'rgba(255,226,196,.8)';        // lit edge, so they also read on dusky sky
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.quadraticCurveTo(-1.2, lift * 0.75 - 3, -14, lift);
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, view, game, t) {
    const s = view.scale;
    flocks.forEach((f, i) => {
      const x = screenX(f.x, view, game), y = screenY(B.alts[i], view, game);
      ctx.globalAlpha = clamp(1 - (f.away - 1.2) / 1.5);
      for (let j = 0; j < B.count; j++) {
        const p = spotOf(j, f, t), beat = t * (f.away ? 17 : 8.5) + hash(j, 4) * 5;
        bird(ctx, x + p.x * s, y + p.y * s, s * (1.1 + hash(j, 5) * 0.2), f.dir, Math.sin(beat) * 0.85 + 0.25);
      }
    });
    for (const q of feathers) {
      ctx.globalAlpha = clamp((2.6 - q.age) / 1.2);
      ctx.fillStyle = q.seed > 4.5 ? '#eef1ff' : '#5a669a';
      ctx.beginPath();
      ctx.ellipse(screenX(q.x, view, game), screenY(q.alt, view, game), 7 * s, 2.2 * s, Math.sin(q.age * 4 + q.seed) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // For when the lantern is moved elsewhere.
  function restart() {
    flocks.clear();
    done.clear();
    feathers.length = 0;
    seen = false;
  }

  // The tip that fits what is happening here, if any.
  const tip = () => (seen ? 'birds' : '');

  U.birds = { update, draw, restart, tip };
})(window.Updraft = window.Updraft || {});
