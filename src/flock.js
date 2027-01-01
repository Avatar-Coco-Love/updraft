// Updraft: lost lanterns, and the flock. Lost lanterns hang along the path, held by a long
// thread or tangled with a kite. Staying close warms one until it comes loose, quickly while
// drifting and slowly while holding. It then trails behind the lantern and earns light.
(function (U) {
  'use strict';
  const C = U.config, L = C.lost, F = C.flock, A = U.sky.art;
  const { clamp, lerp, smooth, hash } = A;

  const places = new Map();    // lost lantern -> { x: world px, warm: 0..1, near: 0..1 }, while on screen
  const members = [];          // the flock: { x: world px, y: px below the lantern, lean, due: seconds to its next light }
  const loose = [];            // what held the lanterns just freed, falling away: { i, x, alt, age }
  let seen = false, joined = 0;   // a lost lantern is ahead; seconds left of the "joined" tip

  const sizeOf = (view) => view.playW / 390;
  const screenX = (x, view, game) => view.cx + x - game.cam;
  const screenY = (alt, view, game) => view.lanternY - (alt - game.alt) * C.pxPerMetre;

  // Where member j flies, in px from the lantern: a loose V, widening as it goes down.
  const slot = { x: 0, y: 0 };
  function slotOf(j, view, game, t) {
    const s = view.scale, side = j % 2 ? -1 : 1, row = Math.floor(j / 2) % 3, ring = Math.floor(j / 6);
    slot.x = side * (48 + row * 24 + ring * 30 + hash(j, 41) * 10) * s + Math.sin(t * 0.6 + j * 2.1) * 6 * s;
    slot.y = (48 + row * 27 + (j % 2) * 13 + game.boost * 12 + game.rush * (26 + row * 20) + Math.sin(t * 0.9 + j * 1.7) * 5) * s;
    return slot;
  }

  function free(i, p, y, view, game) {
    game.freed.push(i);
    game.flock = game.freed.length;
    places.delete(i);
    loose.push({ i, x: p.x, alt: L.alts[i], age: 0 });
    members.push({ x: p.x, y: y - view.lanternY, lean: 0, due: F.first });
    joined = 6;
    U.particles.burst(screenX(p.x, view, game), y, 4);
  }

  function updateLost(dt, view, game) {
    const s = view.scale, reach = L.reach * sizeOf(view);
    seen = false;
    L.alts.forEach((alt, i) => {
      if (game.freed.includes(i)) return;
      const y = screenY(alt, view, game);
      if (game.ending || y < -130 * s || y > view.h + 160 * s) { places.delete(i); return; }
      let p = places.get(i);
      if (!p) {                                    // settles beside the path while still above the screen
        const x = U.state.pathAhead(game, view, alt - game.alt) + (i % 2 ? -1 : 1) * L.side * sizeOf(view);
        places.set(i, p = { x, warm: 0, near: 0 });
      }
      const close = !game.out && Math.hypot(screenX(p.x, view, game) - game.x, y - view.lanternY) < reach;
      p.near += ((close ? 1 : 0) - p.near) * (1 - Math.exp(-dt * 6));
      if (close) p.warm += dt / lerp(L.drift, L.hold, game.boost);
      if (p.warm >= 1) free(i, p, y, view, game);
      else if (y > 50 * s && y < view.lanternY + reach) seen = true;
    });
    for (let i = loose.length - 1; i >= 0; i--) if ((loose[i].age += dt) > 2.5) loose.splice(i, 1);
  }

  function updateFlock(dt, view, game, t) {
    members.length = Math.min(members.length, game.flock);
    const home = game.x - view.cx + game.cam;      // the lantern, in world px
    while (members.length < game.flock) {          // already in the flock when the game opened
      const j = members.length, at = slotOf(j, view, game, t);
      members.push({ x: home + at.x, y: at.y, lean: 0, due: F.every * (0.3 + 0.7 * hash(j, 42)) });
    }
    members.forEach((m, j) => {
      const at = slotOf(j, view, game, t), follow = 1 - Math.exp(-dt * (2.2 - 0.9 * hash(j, 43)));
      const move = (home + at.x - m.x) * follow;
      m.x += move;
      m.y += (at.y - m.y) * follow;
      if (dt > 0) m.lean += (Math.max(-0.35, Math.min(0.35, move / dt / 220)) - m.lean) * (1 - Math.exp(-dt * 4));
      if (game.ending || (m.due -= dt) > 0) return;
      m.due += F.every;
      const value = C.layers[U.layerIndexAt(game.alt)].moteValue;
      game.light += value;
      U.particles.gift(screenX(m.x, view, game), view.lanternY + m.y);
    });
  }

  function update(dt, view, game, t) {
    joined = Math.max(0, joined - dt);
    updateLost(dt, view, game);
    updateFlock(dt, view, game, t);
  }

  // ---------- drawing ----------

  // A long thread down to the meadow, fading into the haze. `fall` 0..1 once it has snapped.
  function drawThread(ctx, x, y, s, t, fall) {
    const top = y + 15 * s + fall * fall * 260 * s, long = 300 * s;
    const fade = ctx.createLinearGradient(0, top, 0, top + long);
    fade.addColorStop(0, 'rgba(58,28,64,.9)');
    fade.addColorStop(1, 'rgba(58,28,64,0)');
    ctx.strokeStyle = fade;
    ctx.lineWidth = 1.6 * s;
    ctx.globalAlpha = 1 - fall;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.bezierCurveTo(x + (Math.sin(t) * 4 + fall * 40) * s, top + long * 0.3, x - 12 * s, top + long * 0.6, x - 26 * s, top + long);
    ctx.stroke();
  }

  // A runaway kite, its string wound around the lantern. Once free it sails up and away.
  function drawKite(ctx, x, y, s, t, fall) {
    const kx = x + (40 + fall * 130) * s, ky = y - (50 + fall * 150 + Math.sin(t * 1.3) * 3) * s;
    ctx.globalAlpha = 1 - fall;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(58,28,64,.85)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.quadraticCurveTo(kx - 8 * s, ky + 34 * s, kx - (40 - fall * 20) * s, ky + 50 * s);
    if (!fall) for (let i = 0; i < 2; i++) ctx.ellipse(x, y + (i * 8 - 3) * s, 14 * s, 4 * s, 0.25 - i * 0.5, Math.PI, 0, true);
    ctx.stroke();

    ctx.save();
    ctx.translate(kx, ky);
    ctx.rotate(0.5 + Math.sin(t * 1.7) * 0.08);
    ctx.scale(s, s);
    const sail = [[0, -27, 17, -6, '#e8705c'], [17, -6, 0, 24, '#b9476a'], [0, 24, -17, -6, '#4f9c9a'], [-17, -6, 0, -27, '#f4c27a']];
    for (const [x1, y1, x2, y2, color] of sail) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a2748';                   // its tail, with two bows
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    const wave = (v) => Math.sin(t * 3 - v * 5) * 7 * v;
    for (let i = 1; i <= 8; i++) ctx.lineTo(wave(i / 8), 24 + i * 5);
    ctx.stroke();
    ctx.fillStyle = '#e8705c';
    for (const v of [0.45, 0.9]) {
      const bx = wave(v), by = 24 + v * 40;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by - 3); ctx.lineTo(bx + 5, by + 3); ctx.lineTo(bx + 5, by - 3); ctx.lineTo(bx - 5, by + 3);
      ctx.fill();
    }
    ctx.restore();
  }

  const drawHold = (ctx, i, x, y, s, t, fall) => (i % 2 ? drawKite : drawThread)(ctx, x, y, s, t, fall);

  // Light reaching across from the lantern while it warms a lost one.
  function drawWarming(ctx, x, y, p, view, game, t) {
    const s = view.scale, n = 9;
    for (let i = 0; i < n; i++) {
      const k = (i / n + t * 0.55) % 1, bow = Math.sin(k * Math.PI) * 26 * s;
      const r = (2.4 + Math.sin(k * Math.PI) * 2.2) * s;
      U.particles.glint(ctx, lerp(game.x, x, k), lerp(view.lanternY, y, k) - bow, r * 2.6, p.near * Math.sin(k * Math.PI));
    }
  }

  function draw(ctx, view, game, t) {
    const s = view.scale;
    for (const l of loose) drawHold(ctx, l.i, screenX(l.x, view, game), screenY(l.alt, view, game), s, t, clamp(l.age / 2.5));
    places.forEach((p, i) => {
      const x = screenX(p.x, view, game) + Math.sin(t * 0.9 + i) * 4 * s, y = screenY(L.alts[i], view, game) + Math.sin(t * 1.2 + i) * 3 * s;
      if (x < -120 * s || x > view.w + 120 * s) return;
      drawHold(ctx, i, x, y, s, t, 0);
      if (p.near > 0.02) drawWarming(ctx, x, y, p, view, game, t);
      const tug = Math.sin(t * 9) * 0.07 * p.near * p.warm;      // straining to come loose
      U.lantern.drawSmall(ctx, view, x, y, L.size, Math.sin(t * 0.9 + i) * 0.1 + tug, 0.14 + 0.86 * smooth(0, 1, p.warm), t, i);
    });

    const size = game.ending ? game.ending.lantern : 1;          // the flock turns into light with it
    if (size > 0.01) {
      for (let j = Math.min(members.length, F.most) - 1; j >= 0; j--) {
        const m = members[j];
        U.lantern.drawSmall(ctx, view, screenX(m.x, view, game), view.lanternY + m.y, F.size * size, m.lean, 1, t, j);
      }
    }
    ctx.globalAlpha = 1;
  }

  // For when the lantern is moved elsewhere.
  function restart() {
    places.clear();
    members.length = loose.length = 0;
    seen = false;
    joined = 0;
  }

  // The tip that fits what is happening here, if any.
  const tip = () => (joined ? 'joined' : seen ? 'lost' : '');

  U.flock = { update, draw, restart, tip };
})(window.Updraft = window.Updraft || {});
