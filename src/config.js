// Updraft: shared tuning and data. Every file adds one object to window.Updraft.
//
// Shared shapes, passed to every module:
//   game = { alt, light, flame, time, motes,   // saved (metres, count, level, seconds, count)
//            holding, boost, speed, x, tilt,   // live: bool, 0..1 eased hold, m/s, screen px, radians
//            sway,                          // live: sway phase, radians
//            trailer }                         // bool
//   view = { w, h,       // canvas size in CSS px
//            cx, playW,  // centre and width of the play column in CSS px
//            lanternY,   // the lantern's fixed screen y
//            scale }     // size multiplier for art (1 on a typical phone)
// World to screen: y = view.lanternY - (worldAlt - game.alt) * config.pxPerMetre
(function (U) {
  'use strict';

  U.config = {
    saveKey: 'updraft.save.v1',
    pxPerMetre: 30,
    topAlt: 10000,

    idleSpeed: 0.95,       // m/s at flame level 0
    holdMultiplier: 3,     // speed multiplier at full boost
    flameStep: 0.10,       // +10% of base speed per flame level
    flameBaseCost: 6,
    flameCostGrowth: 1.21,

    moteSpacing: 9,        // average metres between motes
    moteCatchRadius: 62,   // CSS px on a 390px-wide play column
    moteSpread: 0.35,      // motes sit within this fraction of playW either side of centre

    swayPeriod: 5.5,       // seconds for one full side-to-side sway
    swayWidth: 0.36,       // sway reach either side of centre, as a fraction of playW
    boostIn: 0.35,         // seconds to ease into a held boost
    boostOut: 0.6,         // seconds to ease back to drifting

    // start: altitude where the layer begins. Sky colours are at the layer's
    // middle and blend toward its neighbours. moteValue: light per mote.
    layers: [
      { name: 'Dusk Meadow', start: 0,    moteValue: 1,
        sky: ['#2b2350', '#8a4a78', '#f0935e'], cloud: '#f2a58a', cloudAmount: 0.35, stars: 0.15 },
      { name: 'Cloud Sea',   start: 1000, moteValue: 2,
        sky: ['#33457f', '#8f7fb5', '#f3c3ae'], cloud: '#ffe3d6', cloudAmount: 1.0,  stars: 0.1 },
      { name: 'Rain Belt',   start: 2800, moteValue: 3,
        sky: ['#1b2a44', '#33506b', '#61808f'], cloud: '#7f95a6', cloudAmount: 0.8,  stars: 0 },
      { name: 'Storm Crown', start: 4800, moteValue: 5,
        sky: ['#0e0f26', '#2a2350', '#58406f'], cloud: '#54486f', cloudAmount: 0.9,  stars: 0.05 },
      { name: 'Aurora',      start: 7000, moteValue: 8,
        sky: ['#050b24', '#0c2b4a', '#1c6a70'], cloud: '#2c6f7c', cloudAmount: 0.2,  stars: 0.8 },
      { name: 'Stars',       start: 9200, moteValue: 12,
        sky: ['#02030f', '#070a24', '#171a44'], cloud: '#2a2c5c', cloudAmount: 0.05, stars: 1 },
    ],
  };

  U.layerIndexAt = function (alt) {
    const layers = U.config.layers;
    let i = 0;
    while (i < layers.length - 1 && alt >= layers[i + 1].start) i++;
    return i;
  };
})(window.Updraft = window.Updraft || {});
