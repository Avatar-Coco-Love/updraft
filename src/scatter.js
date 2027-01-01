// Updraft: light torn from the lantern when the storm wall catches it. It flies up and hangs
// above for a while, so a lantern that breaks free can climb back through it and grab it again.
(function (U) {
  'use strict';
  const C = U.config, S = C.chase.scatter;
  const { lerp, smooth } = U.sky.art;
  const FLY = 0.8, CATCH = 0.38;       // seconds to reach its place, and from touched to caught

  let list = [];                       // { value, side, up, x: world px, alt, x0, alt0, fly, age, pull, seed }

  const clear = () => { list = []; };
  const held = (game) => game.chase.phase === 'caught';     // nothing can be grabbed from inside the storm

  // Takes a share of the carried light. Each piece is worth some of it.
  function spill(game) {
    const lost = Math.min(S.most, Math.ceil(game.light * S.share));
    if (!lost) return;
    game.light -= lost;
    const n = Math.min(S.pieces, lost), drift = U.state.speedAt(game.flame, 0);
    for (let i = 0; i < n; i++) {
      list.push({
        value: Math.floor((i + 1) * lost / n) - Math.floor(i * lost / n),
        side: (i % 2 ? 1 : -1) * Math.random() * S.wide, up: drift * lerp(S.low, S.high, (i + Math.random()) / n),
        x: null, alt: game.alt, x0: 0, alt0: game.alt, fly: 0, age: 0, pull: 0, seed: i * 7 + 3,
      });
    }
  }

  function update(dt, view, game) {
    if (game.out || game.ending) { clear(); return; }
    const size = view.playW / 390, here = game.x - view.cx + game.cam;      // the lantern, in world px
    const reach = lerp(C.pull.drift.reach, C.pull.hold.reach, game.boost) * size;
    const draw = lerp(C.pull.drift.strength, C.pull.hold.strength, game.boost) * U.state.speedAt(game.flame, 0) * C.pxPerMetre;
    list = list.filter((m) => {
      if (m.x === null) m.x = m.x0 = here;
      if (m.fly < 1) {
        m.fly = Math.min(1, m.fly + dt / FLY);
        const k = 1 - Math.pow(1 - m.fly, 3);
        m.x = m.x0 + m.side * size * k;
        m.alt = m.alt0 + m.up * k;
      }
      if (held(game)) return true;
      if (m.pull) {
        m.pull += dt / CATCH;
        if (m.pull < 1) return true;
        game.light += m.value;
        U.particles.burst(game.x, view.lanternY, m.value);
        return false;
      }
      m.age += dt;
      const dx = here - m.x, dy = (m.alt - game.alt) * C.pxPerMetre, d = Math.hypot(dx, dy);
      if (d < C.moteCatchRadius * size) m.pull = 0.001;
      else if (d < reach) {
        const move = draw * (1 - d / reach) * dt / d;
        m.x += dx * move;
        m.alt -= dy * move / C.pxPerMetre;
      }
      return m.age < S.seconds;
    });
  }

  function draw(ctx, view, game, t) {
    for (const m of list) {
      if (m.x === null) continue;
      const k = smooth(0, 1, m.pull), left = S.seconds - m.age;
      const x = lerp(view.cx + m.x - game.cam + Math.sin(t * 1.3 + m.seed) * 5 * view.scale, game.x, k);
      const y = lerp(view.lanternY - (m.alt - game.alt) * C.pxPerMetre + Math.sin(t * 1.9 + m.seed) * 6 * view.scale, view.lanternY, k);
      if (y < -60 || y > view.h + 60) continue;
      // It gutters before it goes out.
      const size = smooth(0, 5, left) * (left < 5 ? 0.85 + 0.15 * Math.sin(t * 9 + m.seed) : 1);
      U.lantern.drawMote(ctx, x, y, 8.5 * view.scale * (1 - 0.45 * k) * size, t * 1.6, m.seed);
    }
  }

  U.scatter = { spill, update, draw, clear, any: () => list.length > 0 };
})(window.Updraft = window.Updraft || {});
