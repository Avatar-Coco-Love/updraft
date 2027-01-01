// Updraft: light motes. The sky is an endless grid of altitude slots (rows) and sideways
// columns. Column 0 is the lantern's path, and always holds a mote; the others are off
// to the sides, and some are empty. A row settles around the path as it comes into view,
// so motes are always in reach wherever the wind has carried the lantern.
(function (U) {
  'use strict';
  const C = U.config;

  const PULL_TIME = 0.38;      // seconds from touching the catch radius to caught
  const caught = new Set();    // cells already collected on this climb
  const pulling = new Map();   // cell -> pull progress 0..1, once it is being caught
  const nudged = new Map();    // cell -> { x, y } px the lantern's gentle pull has moved it
  const rows = new Map();      // slot -> world px of its column 0, while near the screen
  let started = false;

  // Repeatable pseudo-random 0..1 for a slot; `salt` gives independent values.
  function hash(slot, salt) {
    let n = Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  }

  // None in the Stars: the ending plays there.
  const lastSlot = Math.floor(C.layers[C.layers.length - 1].start / C.moteSpacing) - 1;
  // One number per cell. Columns run both ways from 0.
  const SLOTS = lastSlot + 1, MIDDLE = 1e6;
  const cellAt = (slot, col) => (col + MIDDLE) * SLOTS + slot;
  const slotOf = (cell) => cell % SLOTS;
  const colOf = (cell) => Math.floor(cell / SLOTS) - MIDDLE;
  const rnd = (cell, salt) => hash(slotOf(cell), salt + colOf(cell) * 8);
  const altOf = (cell) => (slotOf(cell) + 1 + (rnd(cell, 1) - 0.5) * 0.7) * C.moteSpacing;
  const valueOf = (cell) => C.layers[U.layerIndexAt(altOf(cell))].moteValue;

  const isMote = (cell) => colOf(cell) === 0 || rnd(cell, 4) < C.moteSide;

  // Where a row's column 0 is. Settled while the row is still above the screen.
  function rowX(slot, view, game) {
    let x = rows.get(slot);
    if (x === undefined) rows.set(slot, x = U.state.pathAhead(game, view, (slot + 1) * C.moteSpacing - game.alt));
    return x;
  }

  // Calls fn for every mote that may be inside this part of the screen and sky.
  function eachCell(view, game, lowAlt, highAlt, left, right, fn) {
    const width = C.moteColumn * sizeOf(view), s1 = Math.min(lastSlot, slotAt(highAlt));
    for (let s = Math.max(0, slotAt(lowAlt) - 1); s <= s1; s++) {
      const middle = view.cx - game.cam + rowX(s, view, game);
      const c1 = Math.floor((right - middle) / width + 0.5);
      for (let c = Math.floor((left - middle) / width + 0.5); c <= c1; c++) {
        const cell = cellAt(s, c);
        if (isMote(cell)) fn(cell);
      }
    }
  }

  // Where a mote is on screen, including its bob and the lantern's pull.
  const pos = { x: 0, y: 0 };
  function place(cell, view, game, t) {
    const phase = rnd(cell, 3) * 6.283;
    const col = colOf(cell), jitter = (rnd(cell, 2) - 0.5) * (col ? C.moteColumn * 0.6 : C.motePath * 2);
    const n = nudged.get(cell);
    const x = view.cx - game.cam + rowX(slotOf(cell), view, game) + (col * C.moteColumn + jitter) * sizeOf(view)
      + Math.sin(t * 0.7 + phase) * 5 * view.scale + (n ? n.x : 0);
    const y = view.lanternY - (altOf(cell) - game.alt) * C.pxPerMetre
      + Math.sin(t * 1.1 + phase * 2) * 6 * view.scale + (n ? n.y : 0);
    const p = pulling.get(cell) || 0;
    const k = p * p * (3 - 2 * p);
    pos.x = x + (game.x - x) * k;
    pos.y = y + (view.lanternY - y) * k;
    return pos;
  }

  const slotAt = (alt) => Math.floor(alt / C.moteSpacing);
  // Sideways sizes follow the column's width, so every screen is equally fair.
  const sizeOf = (view) => view.playW / 390;

  // After sinking, the motes above shine again.
  function reset() {
    caught.clear();
    pulling.clear();
  }

  // For when the lantern is moved elsewhere: everything settles around it afresh.
  function restart() {
    reset();
    nudged.clear();
    rows.clear();
    started = false;
  }

  // Draws nearby motes closer, more the nearer they are, until they can be caught.
  function attract(dt, view, game, t) {
    const D = C.pull.drift, H = C.pull.hold, mix = (a, b) => a + (b - a) * game.boost;
    const M = C.pull.magnet, magnet = U.fireflies.pull(game), draw = (a, b) => a + (b - a) * magnet;
    const reach = draw(mix(D.reach, H.reach), M.reach) * sizeOf(view), reachAlt = reach / C.pxPerMetre + 1;
    const speed = draw(mix(D.strength, H.strength), M.strength) * U.state.speedAt(game.flame, 0) * C.pxPerMetre;
    const side = reach + C.moteColumn * sizeOf(view);   // a mote may have been drawn out of its column
    eachCell(view, game, game.alt - reachAlt, game.alt + reachAlt, game.x - side, game.x + side, (c) => {
      if (caught.has(c) || pulling.has(c)) return;
      const p = place(c, view, game, t);
      const dx = game.x - p.x, dy = view.lanternY - p.y, d = Math.hypot(dx, dy);
      if (d >= reach) return;
      if (d < C.moteCatchRadius * sizeOf(view)) { pulling.set(c, 0); return; }
      let n = nudged.get(c);
      if (!n) nudged.set(c, n = { x: 0, y: 0 });
      const move = speed * (1 - d / reach) * dt / d;
      n.x += dx * move;
      n.y += dy * move;
    });
  }

  // Rows far off screen are forgotten, and settle around the path again if they return.
  function forget(view, game) {
    const low = slotAt(game.alt - view.h / C.pxPerMetre) - 3, high = slotAt(game.alt + view.h / C.pxPerMetre) + 3;
    const gone = (slot) => slot < low || slot > high;
    rows.forEach((x, slot) => { if (gone(slot)) rows.delete(slot); });
    nudged.forEach((n, c) => { if (gone(slotOf(c))) nudged.delete(c); });
  }

  function update(dt, view, game, t) {
    forget(view, game);
    if (game.out) return;

    if (!started) {
      // After a reload, motes level with the lantern may already have been caught.
      started = true;
      if (game.alt > 0) {
        const near = C.pull.drift.reach * sizeOf(view), top = game.alt + near / C.pxPerMetre;
        eachCell(view, game, game.alt - view.h / C.pxPerMetre, top, game.x - near, game.x + near, (c) => {
          if (altOf(c) < top) caught.add(c);
        });
      }
    }

    attract(dt, view, game, t);

    pulling.forEach((progress, c) => {
      const next = progress + dt / PULL_TIME;
      if (next < 1) { pulling.set(c, next); return; }
      pulling.delete(c);
      caught.add(c);
      const value = valueOf(c);
      game.light += value;
      game.motes++;
      U.particles.burst(game.x, view.lanternY, value);
    });
  }

  function draw(ctx, view, game, t) {
    const low = game.alt - (view.h - view.lanternY + 60) / C.pxPerMetre, high = game.alt + (view.lanternY + 60) / C.pxPerMetre;
    eachCell(view, game, low, high, -60, view.w + 60, (c) => {
      if (caught.has(c)) return;
      const p = place(c, view, game, t);
      if (p.x < -60 || p.x > view.w + 60) return;
      const shrink = 1 - 0.45 * (pulling.get(c) || 0);
      const r = (6.5 + Math.min(3, valueOf(c) * 0.25)) * view.scale * shrink;
      U.lantern.drawMote(ctx, p.x, p.y, r, t, slotOf(c) + colOf(c) * 31);
    });
  }

  U.motes = { update, draw, reset, restart };
})(window.Updraft = window.Updraft || {});
