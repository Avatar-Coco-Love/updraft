// Updraft: shared tuning and data. Every file adds one object to window.Updraft.
//
// Shared shapes, passed to every module:
//   game = { alt, light, flame, time, motes,   // saved (metres, count, level, seconds, count)
//            fins,                          // saved: Paper Fins level, 0 to fins.levels.length
//            freed,                         // saved: which lost lanterns have been freed, as places in lost.alts
//            flock,                         // live: how many lanterns follow, always freed.length
//            magnet,                        // live: seconds left of the Spark Magnet
//            tailwind, rush,                // live: seconds left of the Tailwind, and its eased 0..1 strength
//            steer,                         // live: -1..1, how far the player is steering
//            jolt,                          // live: 1..0 after flying into birds
//            struck,                        // live: 1..0 after lightning hit it while holding
//            wet, soaked, heavy,            // live: 0..1 how wet the paper is, whether it is Soaked,
//                                           //   and that eased 0..1
//            warm,                          // live: seconds left of an ember pocket's warmth
//            rode,                          // saved: { gust, bolt }, how many of each the player let go for,
//                                           //   and met: how many bolts have come down, let go for or not
//            fuel,                          // saved: 0..1 strength of the burning flame
//            holding, boost, speed, x, tilt,   // live: bool, 0..1 eased hold, m/s up, screen px, radians
//            sway,                          // live: sway phase, radians
//            wander, slide, cam,            // live: where the wind has carried the lantern sideways
//                                           //   (world px), its sideways px/s, and the camera's world px
//            out, sink,                     // live: bool flame is out, 0..1 progress of the sink
//            weather,                       // live: see below
//            chase,                         // live: { phase,  '' | 'warn' | 'run' | 'caught'
//                                           //   gap,    how far below the storm wall is: 0 touching, 1 the screen's foot
//                                           //   power,  0..1 how far the climax has built
//                                           //   near,   eased 0..1 while a chase is on
//                                           //   grip,   1..0 how firmly it holds a caught lantern
//                                           //   hit, out }  seconds since it caught the lantern, and since breaking out
//            ending,                        // live: null, or once the Stars are reached:
//                                           //   { time,     seconds since then
//                                           //     lantern,  1..0 size left as it turns into light
//                                           //     settle }  0..1 how far it has come to rest
//            trailer }                         // bool
//   weather = { rain,       // 0..1 how hard it is raining
//               wind,       // 0..1 downward gust strength; a faint stir while warning, full on the hit
//               kind,       // '' | 'gust' | 'bolt': the one event in progress
//               stage, k,   // 'warn' | 'hit', and 0..1 progress through that stage
//               force,      // 0..1 how stormy a gust looks; only the meadow's first is below 1
//               side,       // -1 or 1: the way a gust blows, or which side a bolt comes down
//               seed }      // integer, new for each event
//   view = { w, h,       // canvas size in CSS px
//            cx, playW,  // centre and width of the play column in CSS px
//            restY,      // the lantern's usual screen y
//            lanternY,   // where it is now: higher for a moment as a Tailwind begins
//            scale }     // size multiplier for art (1 on a typical phone)
// World to screen: y = view.lanternY - (worldAlt - game.alt) * config.pxPerMetre
//                  x = view.cx + worldX - game.cam, times a parallax below 1 for anything far away
(function (U) {
  'use strict';

  U.config = {
    saveKey: 'updraft.save.v1',
    pxPerMetre: 30,
    topAlt: 8500,

    idleSpeed: 0.95,       // m/s at flame level 0
    holdMultiplier: 3,     // speed multiplier at full boost
    flameStep: 0.10,       // +10% of base speed per flame level
    flameBaseCost: 6,
    flameCostGrowth: 1.24,

    // Light motes come in rows. Each row has one mote in the lantern's path, and others
    // off to the sides for when a gust carries it there. Sizes are CSS px on a
    // 390px-wide play column, and grow with it.
    moteSpacing: 9,        // average metres between rows
    moteCatchRadius: 62,   // closer than this, a mote is caught
    motePath: 40,          // the path mote sits within this far of the lantern's expected path
    moteColumn: 190,       // distance between the off-path motes, repeating forever sideways
    moteSide: 0.8,         // share of the off-path places that hold a mote
    // The lantern's gentle pull on nearby motes. Letting go makes it stronger.
    // strength is a share of the drifting rise speed, so it works alike at every flame level.
    pull: {
      drift: { reach: 150, strength: 1.3 },
      hold:  { reach: 120, strength: 1.6 },
      magnet: { reach: 340, strength: 4 },   // with the Spark Magnet, held or drifting
    },

    // Lost lanterns. Being within reach warms one until it comes loose. Sizes are CSS px
    // on a 390px-wide play column. Saves refer to places in alts, so only add to its end.
    lost: {
      alts: [120, 300, 640, 860],
      side: 30,            // how far beside the expected path they hang
      reach: 160,
      drift: 1.6,          // seconds to free one while drifting
      hold: 4.5,           // seconds while holding, which is usually too slow
      size: 0.5,           // of the player's lantern
    },
    // Each freed lantern earns one mote's worth of light at a steady pace.
    flock: {
      every: 25,           // seconds between its motes
      first: 5,            // seconds to its first, so the player sees what it does
      size: 0.4,
      most: 18,            // most that are drawn
    },
    // Firefly swarms, which give the Spark Magnet. Sizes as above.
    fireflies: {
      alts: [80, 180, 245, 365, 490, 570, 710, 790, 935],   // clear of the first gust
      seconds: 15,         // how long the magnet lasts
      reach: 230,          // they drift toward the lantern from here
      touch: 75,
    },

    // A few seconds of fast rising that burns no flame.
    tailwind: {
      seconds: 4,
      speed: 2.5,          // times the speed of a full hold
      easeIn: 0.16,        // seconds
      easeOut: 0.7,
      surge: 78,           // px the lantern leaps up the screen
      zoom: 0.07,          // how far the camera punches in
    },
    // Updraft rings, which give the Tailwind: [altitude, px beside the path]. Those a short way
    // apart chain into one long rush. Sizes are CSS px on a 390px-wide play column.
    rings: {
      reach: 84,           // passing within this of the middle counts
      list: [[1060, 0], [1200, 50], [1330, -60], [1372, -20], [1530, 90], [1690, -50], [1732, -15], [1880, -100],
        [2030, 40], [2072, 10], [2114, 0], [2280, 105], [2430, -50], [2472, -20], [2610, 45], [2652, 15], [2694, 0]],
    },
    // Bird flocks that cross the path.
    birds: {
      alts: [1145, 1275, 1460, 1610, 1820, 1965, 2215, 2365, 2555],
      count: 7,
      speed: 48,           // px/s for each m/s of the lantern's drifting speed
      reach: 36,           // closer than this to a bird is a hit
      cost: 0.18,          // fuel lost if held
      shove: 130,          // px/s sideways
    },
    // Warm ember pockets, in the Rain Belt: [altitude, px beside the path]. Sizes as above.
    embers: {
      list: [[2850, 0], [2930, 25], [3020, -60], [3105, 20], [3195, 85], [3285, -20], [3370, -90], [3455, 15],
        [3550, 70], [3640, -25], [3725, 95], [3815, -40], [3900, 10], [3990, -95], [4080, 30], [4165, 80],
        [4255, -15], [4345, -80], [4430, 25], [4520, 95], [4605, -20], [4690, 10], [4760, -35]],
      touch: 64,           // closer than this warms the lantern
      reach: 140,          // from here they drift toward it
      windborne: 0.8,      // share of a gust's sideways wind that carries them too
      warm: 1.2,           // seconds the flame takes to catch and the paper to dry
    },
    // Soaked. How long it takes is `soak` in the layer's weather.
    soaked: {
      from: 0.35,          // rain lighter than this wets nothing, and lets the lantern dry
      dry: 9,              // seconds to dry out from Soaked in a dry spell
      slow: 0.35,          // share of rise speed lost
    },
    // The storm that chases from below, in the Storm Crown. Each chase begins once the lantern passes
    // `at`. pace is the wall's speed in times the lantern's drifting speed: a hold is holdMultiplier,
    // and holding and resting in turn averages about 1.9 in the rain. bolts = seconds between strikes,
    // 0 for none. The last has no end but the top of the layer, and comes again if it catches the lantern.
    // No gust blows during a chase: one says "let go" and the other says "climb".
    chase: {
      list: [
        { at: 4890, pace: 1.6,  seconds: 16, bolts: 0 },
        { at: 5170, pace: 1.85, seconds: 18, bolts: 9 },
        { at: 5450, pace: 2.0,  seconds: 20, bolts: 8 },
        { at: 5720, pace: 2.05, seconds: 21, bolts: 7 },
        { at: 5980, pace: 2.1,  seconds: 22, bolts: 6.5 },
        { at: 6230, pace: 2.15, seconds: 22, bolts: 6 },
        { at: 6480, pace: 2.18, seconds: 22, bolts: 5.5 },
        { at: 6790, pace: 2.2,  bolts: 5 },
      ],
      warn: 3,             // seconds it takes to rise into view
      reach: 7.5,          // seconds it would take to close the whole gap, at the lantern's drifting speed
      lead: 0.9,           // the farthest ahead the lantern can get, so the wall stays in sight
      boltGap: 0.35,       // no strike starts with the wall closer than this: letting go must stay possible
      firstBolt: 4,        // seconds into a chase before its first strike
      rest: 9,             // fewest seconds between chases, with no gusts or strikes
      // In its grip the flame drains, held or not, and the lantern is dragged down. Holding breaks free.
      caught: {
        cost: 0.1,         // fuel lost at once, which never puts the flame out
        drain: 0.11,       // fuel lost per second after that
        grace: 2.6,        // seconds before the drain can put the flame out
        free: 1.9,         // seconds of holding to break free with a good flame
        weak: 0.7,         // share of that strength left in a dying flame
        tighten: 4,        // seconds of drifting for a loosened grip to close again
        drag: 3.5,         // times the drifting speed
      },
      // Light torn loose when caught. It hangs above, to be grabbed on the way back up.
      scatter: {
        share: 0.25,       // of the light carried
        most: 80,          // but never more than this
        pieces: 9,
        wide: 105,         // px either side, on a 390px-wide play column
        low: 1, high: 6,   // how far above, in seconds of drifting
        seconds: 20,       // how long it lasts once free
      },
      lift: 64,            // px the lantern moves up the screen, to show the wall
      release: 5,          // seconds of Tailwind for breaking out at the top
      ceiling: { from: 6976, to: 7000 },              // the black cloud across the top of the layer
    },
    // Paper Fins: steering while holding. One entry per level.
    fins: {
      from: 1000,          // the altitude that unlocks them
      levels: [{ cost: 40, speed: 70 }, { cost: 110, speed: 105 }, { cost: 240, speed: 140 }],   // px/s on a 390px column
      drag: 64,            // px the finger slides for full steering
    },

    // How the lantern moves sideways. All of its feel is tuned here.
    // Sizes are CSS px on a 390px-wide play column, and grow with it.
    sway: {
      width: 74,           // px either side of centre in still air; 0 = perfectly still
      period: 8.2,         // seconds for one full side-to-side sway
      tilt: 0.07,          // radians it leans as it sways
      inGust: 0.35,        // share of the sway left in the strongest gust, so it stays on screen
    },
    wind: {
      breeze: 9,           // px/s the calm air carries it; wanders left and right over minutes
      gust: 18,            // px/s sideways for each m/s of a gust's push (see layers)
      catchUp: 0.45,       // seconds for the lantern to take up the wind's speed
      lean: 0.22,          // radians it leans in the strongest gust
      camera: 0.55,        // seconds the camera trails behind; higher = gusts throw it further off centre
    },

    boostIn: 0.35,         // seconds to ease into a held boost
    boostOut: 0.6,         // seconds to ease back to drifting

    // Fuel: holding burns it, drifting brings it back. A low flame lifts poorly,
    // so short holds with rests beat holding on. Holding alone never puts it out.
    fuelBurn: 1 / 13,      // per second while held
    fuelRest: 1 / 8,       // per second while drifting
    fuelEmbers: 0.1,       // holding cannot burn below this; only weather can
    fuelLow: 0.35,         // below this, a hold lifts less and less
    rainBurn: 0.5,         // heavy rain: +50% burn while held
    rainRest: 0.45,        // heavy rain: -45% recovery while drifting
    rainDim: 1 / 20,       // per second: how fast rain beats a strong flame down to what it allows

    // Weather. Every danger is announced, and only hurts as much as you are holding.
    gustWarn: 3.0,         // seconds of warning
    gustHit: 5.0,          // seconds of wind, which comes in swells
    boltWarn: 2.2,
    boltHit: 0.9,          // the strike lands at the start of this; the rest is afterglow
    driftPush: 0.25,       // share of a gust's push felt while drifting
    driftCost: 0.12,       // share of a hit's fuel cost felt while drifting
    // A strike that hits a holding lantern. Its fuel cost is `bolt` in the layer's weather. It puts out
    // a flame below fuelLow, when the bar is red, and leaves a stronger one at least its embers.
    strike: {
      seconds: 1.2,        // it reels for this long
      stun: 0.6,           // share of that in which holding does nothing
      knock: 6.5,          // downward kick, in times the drifting speed; it dies away as it reels
      dip: 44,             // px it is thrown down the screen
    },
    // Until the player has let go for this many, the hint shows every time. Until then a gust cannot
    // put the flame out; nor can the first `bolt` strikes, let go for or not.
    // The Dusk Meadow's first gust is the gust lesson.
    lessons: { gust: 1, bolt: 2 },
    calmAfterRelight: 7,   // seconds without events after the flame relights
    sinkTime: [3, 6],      // seconds to sink: shortest, longest

    // The ending starts by itself at the foot of the Stars. Times are seconds from there.
    ending: {
      alt: 8150,           // where the last glide comes to rest
      glide: 8,            // the glide is over
      gather: 6.5,         // the lantern starts to gather into a point of light
      scatter: 8.3,        // the light scatters into stars
      screen: 13,          // the end screen appears
    },

    // start: altitude where the layer begins. Sky colours are at the layer's
    // middle and blend toward its neighbours. moteValue: light per mote.
    // weather: every = seconds between events, bolts = share that are lightning,
    // push = gust m/s downward, gust/bolt = fuel lost if held throughout,
    // dim = share of the flame that the heaviest rain takes, until an ember pocket refills it,
    // soak = seconds of the heaviest rain until the lantern is Soaked,
    // chase = the storm wall rises here (its strikes are in `chase`; `every` and `bolts` are for between chases),
    // rain = heaviest shower, deadly = whether it can put the flame out.
    layers: [
      { name: 'Dusk Meadow', start: 0,    moteValue: 1,
        sky: ['#2b2350', '#8a4a78', '#f0935e'], cloud: '#f2a58a', cloudAmount: 0.35, stars: 0.15,
        // The first gust of a climb. It waits for a hold from `from` up, so there is something to
        // let go of, and comes anyway by `by`. push and gust as above.
        firstGust: { from: 400, by: 470, push: 2.2, gust: 0.1, force: 0.5, deadly: false } },
      { name: 'Cloud Sea',   start: 1000, moteValue: 2,
        sky: ['#33457f', '#8f7fb5', '#f3c3ae'], cloud: '#ffe3d6', cloudAmount: 1.0,  stars: 0.1,
        weather: { every: 26, bolts: 0, push: 5, gust: 0.3, bolt: 0, rain: 0, deadly: false } },
      { name: 'Rain Belt',   start: 2800, moteValue: 3,
        sky: ['#1b2a44', '#33506b', '#61808f'], cloud: '#7f95a6', cloudAmount: 0.8,  stars: 0,
        weather: { every: 19, bolts: 0, push: 9, gust: 0.4, bolt: 0, rain: 1, dim: 0.45, soak: 13, deadly: true } },
      { name: 'Storm Crown', start: 4800, moteValue: 5,
        sky: ['#0e0f26', '#2a2350', '#58406f'], cloud: '#54486f', cloudAmount: 0.9,  stars: 0.05,
        weather: { every: 15, bolts: 0.25, push: 13, gust: 0.4, bolt: 0.5, rain: 0.7, chase: true, deadly: true } },
      { name: 'Aurora',      start: 7000, moteValue: 8,
        sky: ['#050b24', '#0c2b4a', '#1c6a70'], cloud: '#2c6f7c', cloudAmount: 0.2,  stars: 0.8 },
      { name: 'Stars',       start: 7700, moteValue: 12,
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
