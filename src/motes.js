// Updraft: light motes. The sky is split into altitude slots with one mote each,
// placed by a seeded hash, so nothing has to be stored except which were caught.
(function (U) {
  'use strict';
  const C = U.config;

  const PULL_TIME = 0.38;      // seconds from touching the catch radius to caught
  const caught = new Set();    // slots already collected on this climb
  const pulling = new Map();   // slot -> pull progress 0..1
  let started = false;

  // Repeatable pseudo-random 0..1 for a slot; `salt` gives independent values.
  function hash(slot, salt) {
    let n = Math.imul(slot + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
  }

  const lastSlot = Math.floor(C.topAlt / C.moteSpacing) - 1;
  const altOf = (slot) => (slot + 1 + (hash(slot, 1) - 0.5) * 0.7) * C.moteSpacing;
  const valueOf = (slot) => C.layers[U.layerIndexAt(altOf(slot))].moteValue;

  // Where a mote is on screen, including its bob and any pull to the lantern.
  const pos = { x: 0, y: 0 };
  function place(slot, view, game, t) {
    const phase = hash(slot, 3) * 6.283;
    const x = view.cx + (hash(slot, 2) * 2 - 1) * view.playW * C.moteSpread
      + Math.sin(t * 0.7 + phase) * 5 * view.scale;
    const y = view.lanternY - (altOf(slot) - game.alt) * C.pxPerMetre
      + Math.sin(t * 1.1 + phase * 2) * 6 * view.scale;
    const p = pulling.get(slot) || 0;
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

    if (!started) {
      // After a reload, motes level with the lantern may already have been caught.
      started = true;
      if (game.alt > 0) {
        for (let s = Math.max(0, slotAt(game.alt) - 2); altOf(s) < game.alt + reachAlt; s++) caught.add(s);
      }
    }

    const to = Math.min(lastSlot, slotAt(game.alt + reachAlt));
    for (let s = Math.max(0, slotAt(game.alt - reachAlt) - 1); s <= to; s++) {
      if (caught.has(s) || pulling.has(s)) continue;
      const p = place(s, view, game, t);
      if (Math.hypot(p.x - game.x, p.y - view.lanternY) < reach) pulling.set(s, 0);
    }

    pulling.forEach((progress, s) => {
      const next = progress + dt / PULL_TIME;
      if (next < 1) { pulling.set(s, next); return; }
      pulling.delete(s);
      caught.add(s);
      const value = valueOf(s);
      game.light += value;
      game.motes++;
      U.particles.burst(game.x, view.lanternY, value);
    });
  }

  function draw(ctx, view, game, t) {
    const from = Math.max(0, slotAt(game.alt - (view.h - view.lanternY + 60) / C.pxPerMetre) - 1);
    const to = Math.min(lastSlot, slotAt(game.alt + (view.lanternY + 60) / C.pxPerMetre) + 1);
    for (let s = from; s <= to; s++) {
      if (caught.has(s)) continue;
      const p = place(s, view, game, t);
      const shrink = 1 - 0.45 * (pulling.get(s) || 0);
      const r = (6.5 + Math.min(3, valueOf(s) * 0.25)) * view.scale * shrink;
      U.lantern.drawMote(ctx, p.x, p.y, r, t, s);
    }
  }

  U.motes = { update, draw, reset };
})(window.Updraft = window.Updraft || {});
