// Updraft: light motes. The sky is an endless grid of altitude slots and sideways
// columns with one mote in each cell, placed by a seeded hash, so nothing has to be
// stored except which were caught.
(function (U) {
  'use strict';
  const C = U.config;

  const PULL_TIME = 0.38;      // seconds from touching the catch radius to caught
  const caught = new Set();    // cells already collected on this climb
  const pulling = new Map();   // cell -> pull progress 0..1
  let started = false;

  // Repeatable pseudo-random 0..1 for a slot; `salt` gives independent values.
  function hash(slot, salt) {
    let n = Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  }

  const lastSlot = Math.floor(C.topAlt / C.moteSpacing) - 1;
  // One number per cell. Columns run both ways from 0, where the lantern starts.
  const SLOTS = lastSlot + 1, MIDDLE = 1e6;
  const cellAt = (slot, col) => (col + MIDDLE) * SLOTS + slot;
  const slotOf = (cell) => cell % SLOTS;
  const colOf = (cell) => Math.floor(cell / SLOTS) - MIDDLE;
  const rnd = (cell, salt) => hash(slotOf(cell), salt + colOf(cell) * 8);
  const altOf = (cell) => (slotOf(cell) + 1 + (rnd(cell, 1) - 0.5) * 0.7) * C.moteSpacing;
  const valueOf = (cell) => C.layers[U.layerIndexAt(altOf(cell))].moteValue;

  // Calls fn for every cell that may hold a mote inside this part of the screen and sky.
  function eachCell(view, game, lowAlt, highAlt, left, right, fn) {
    const width = view.playW * C.moteColumn, toCol = (x) => Math.floor((x - view.cx + game.cam) / width + 0.5);
    const s1 = Math.min(lastSlot, slotAt(highAlt)), c0 = toCol(left), c1 = toCol(right);
    for (let s = Math.max(0, slotAt(lowAlt) - 1); s <= s1; s++) for (let c = c0; c <= c1; c++) fn(cellAt(s, c));
  }

  // Where a mote is on screen, including its bob and any pull to the lantern.
  const pos = { x: 0, y: 0 };
  function place(cell, view, game, t) {
    const phase = rnd(cell, 3) * 6.283;
    const x = view.cx - game.cam + (colOf(cell) + rnd(cell, 2) - 0.5) * view.playW * C.moteColumn
      + Math.sin(t * 0.7 + phase) * 5 * view.scale;
    const y = view.lanternY - (altOf(cell) - game.alt) * C.pxPerMetre
      + Math.sin(t * 1.1 + phase * 2) * 6 * view.scale;
    const p = pulling.get(cell) || 0;
    const k = p * p * (3 - 2 * p);
    pos.x = x + (game.x - x) * k;
    pos.y = y + (view.lanternY - y) * k;
    return pos;
  }

  const slotAt = (alt) => Math.floor(alt / C.moteSpacing);
  // The radius follows the column's width, so every screen is equally fair.
  const catchRadius = (view) => C.moteCatchRadius * view.playW / 390;

  // After sinking, the motes above shine again.
  function reset() {
    caught.clear();
    pulling.clear();
  }

  function update(dt, view, game, t) {
    if (game.out) return;
    const reach = catchRadius(view);
    const reachAlt = reach / C.pxPerMetre + 0.5;
    const left = game.x - reach - 10, right = game.x + reach + 10;   // 10: room for the bob

    if (!started) {
      // After a reload, motes level with the lantern may already have been caught.
      started = true;
      if (game.alt > 0) {
        eachCell(view, game, game.alt - reachAlt, game.alt + reachAlt, left, right, (c) => {
          if (altOf(c) < game.alt + reachAlt) caught.add(c);
        });
      }
    }

    eachCell(view, game, game.alt - reachAlt, game.alt + reachAlt, left, right, (c) => {
      if (caught.has(c) || pulling.has(c)) return;
      const p = place(c, view, game, t);
      if (Math.hypot(p.x - game.x, p.y - view.lanternY) < reach) pulling.set(c, 0);
    });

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

  U.motes = { update, draw, reset };
})(window.Updraft = window.Updraft || {});
