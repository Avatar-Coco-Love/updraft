// Updraft: the DOM HUD. Text is only written when it actually changes.
(function (U) {
  'use strict';

  const FLAME_ICON =
    '<svg class="flame-icon" viewBox="0 0 24 32" aria-hidden="true">' +
    '<path class="outer" d="M12 1c1 6 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 2 1 3 3 3 5 2-3 3-8 2-13z"/>' +
    '<path class="inner" d="M12 16c1 3 4 4 4 8a4 4 0 0 1-8 0c0-3 3-5 4-8z"/></svg>';

  const FINS_ICON =
    '<svg class="fins-icon" viewBox="0 0 32 28" aria-hidden="true">' +
    '<path class="outer" d="M14 3C7 5 2 13 1 24c4-4 8-5 13-5zM18 3c7 2 12 10 13 21-4-4-8-5-13-5z"/></svg>';

  // Each tip shows the first couple of times it applies, then trusts the player. Storm tips
  // instead stay until the player has let go for a few, and once more after the flame goes out.
  const TIPS = {
    out:  { text: 'The flame is out. Sinking\u2026', left: Infinity },
    gust: { text: 'Storm wind! Let go!', storm: true, left: Infinity },
    breeze: { text: 'A breeze! Let go!', storm: true, left: Infinity },
    bolt: { text: 'Lightning! Let go!', storm: true, left: Infinity },
    safe: { text: 'Good. Drift until it passes', storm: true, left: Infinity },
    rest: { text: 'Let go to rest and gather light', left: 2 },
    lost: { text: 'A lost lantern! Let go beside it', left: 3 },
    joined: { text: 'It joins you, and gathers light', left: 1 },
    flies: { text: 'Fireflies! Float through them', left: 2 },
    magnet: { text: 'Fireflies draw light to you', left: 1 },
    hold: { text: 'Hold to rise', left: 1 },
    ring: { text: 'An updraft ring! Rise through it', left: 2 },
    tailwind: { text: 'Tailwind! It burns no flame', left: 1 },
    birds: { text: 'Birds! Let go and let them pass', left: 3 },
    rain: { text: 'Rain dims the flame', left: 1 },
    ember: { text: 'Warm embers! Fly through them', left: 3 },
    soaked: { text: 'Soaked and heavy! Embers dry you', left: 3 },
    chase: { text: 'The storm rises! Climb!', storm: true, left: 3 },
    close: { text: 'It\u2019s right below! Climb!', storm: true, left: Infinity },
    caught: { text: 'Caught! Hold to escape!', storm: true, left: Infinity },
    freed: { text: 'You broke free!', left: 3 },
    spill: { text: 'Free! Grab your light back', left: 3 },
    struck: { text: 'Struck! Let go next time', storm: true, left: Infinity },
    outran: { text: 'You outran it! Rest a moment', left: 2 },
    fins: { text: 'Paper Fins let you steer', left: 2 },
    steer: { text: 'Hold and slide to steer', left: 3 },
  };
  const FIRST_TIPS = {};                // how often each of these tips shows on a new climb
  for (const key of ['hold', 'lost', 'joined', 'flies', 'magnet', 'ring', 'tailwind', 'birds', 'rain', 'ember', 'soaked', 'chase', 'freed', 'spill', 'outran', 'fins', 'steer']) FIRST_TIPS[key] = TIPS[key].left;
  let remind = false, danger = false;   // show the next storm tip anyway; one is showing now
  let lastTime = 0, steered = 0;                      // seconds of steering so far
  let strucks = 0;                      // seconds left of telling the player they were struck
  let root, button, finsButton, row, bar, end, again, els, tip = '', layer = -1;
  const shown = {};

  function write(key, value, apply) {
    if (shown[key] === value) return;
    shown[key] = value;
    apply(value);
  }
  const text = (key, value) => write(key, value, (v) => { els[key].textContent = v; });

  // onFlame, onFins, onAgain: called once per press of that button.
  function init(game, onFlame, onFins, onAgain) {
    root = document.getElementById('hud');
    root.innerHTML =
      '<div class="stats">' +
        '<div class="stat"><div class="big"><span class="sr">Altitude </span><span data-k="alt"></span> <small>m</small></div>' +
          '<div class="layer" data-k="layer" aria-live="polite"></div></div>' +
        '<div class="stat right"><div class="big"><i class="mote"></i><span class="sr">Light </span><span data-k="light"></span></div></div>' +
      '</div>' +
      '<div class="hint" data-k="hint" aria-live="polite"></div>' +
      '<div class="fuel" aria-hidden="true"><i data-k="fuel"></i></div>' +
      '<div class="upgrades"><button type="button" class="upgrade flame">' + FLAME_ICON +
        '<span class="what"><b data-k="level"></b><span data-k="effect"></span></span>' +
        '<span class="cost"><i class="mote"></i><span data-k="cost"></span></span>' +
      '</button>' +
      '<button type="button" class="upgrade fins">' + FINS_ICON +
        '<span class="what"><b data-k="finsLevel"></b></span>' +
        '<span class="cost"><i class="mote"></i><span data-k="finsCost"></span></span>' +
      '</button></div>' +
      '<div class="banner" data-k="banner" aria-hidden="true"></div>' +
      '<section class="end" role="dialog" aria-labelledby="end-title">' +
        '<h1 id="end-title">You reached the stars</h1>' +
        '<dl><div><dt>Total time</dt><dd data-k="total"></dd></div>' +
        '<div><dt>Lanterns gathered</dt><dd data-k="lanterns"></dd></div></dl>' +
        '<button type="button" class="big-button again">Play Again</button>' +
      '</section>';
    els = {};
    root.querySelectorAll('[data-k]').forEach((el) => { els[el.dataset.k] = el; });
    button = root.querySelector('.flame');
    finsButton = root.querySelector('.fins');
    row = root.querySelector('.upgrades');
    end = root.querySelector('.end');
    again = root.querySelector('.again');
    bar = root.querySelector('.fuel');
    if (game.alt > 40) TIPS.hold.left = 0;
    onPress(button, onFlame);
    onPress(finsButton, onFins);
    onPress(again, onAgain);
    update(game);
  }

  // Calls fn once per press. Pointers act on release over the button, not on `click`, because browsers send
  // no click for a second finger, and players tap this while another finger holds.
  // `click` still covers Enter, Space and screen readers.
  function onPress(button, fn) {
    let pressed = null, pointerAt = -1e9;
    button.addEventListener('pointerdown', (e) => {
      if (e.button === 0) pressed = e.pointerId;
    });
    button.addEventListener('pointerup', (e) => {
      if (e.pointerId !== pressed) return;
      pressed = null;
      const r = button.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      pointerAt = performance.now();
      fn();
    });
    button.addEventListener('pointercancel', () => { pressed = null; });
    button.addEventListener('mousedown', (e) => e.preventDefault());   // never take focus from a pointer
    button.addEventListener('click', (e) => {
      if (e.detail > 0) button.blur();
      if (performance.now() - pointerAt > 500) fn();
    });
    button.addEventListener('keydown', (e) => {
      if (e.repeat) e.preventDefault();   // one press, one action; and Space may still be held from rising
    });
  }

  function update(game) {
    if (!root) return;
    const S = U.state;
    text('alt', Math.floor(game.alt).toLocaleString('en-US'));
    text('layer', U.config.layers[U.layerIndexAt(game.alt)].name);
    text('light', game.light.toLocaleString('en-US'));

    const cost = S.flameCost(game.flame);
    write('flame', game.flame, () => {
      text('level', 'Flame ' + (game.flame + 1));
      text('effect', 'Rise ' + S.speedAt(game.flame, 0).toFixed(2) + ' \u2192 ' + S.speedAt(game.flame + 1, 0).toFixed(2) + ' m/s');
      text('cost', cost.toLocaleString('en-US'));
      button.setAttribute('aria-label',
        'Upgrade flame to level ' + (game.flame + 2) + ', faster rising, costs ' + cost + ' light');
    });
    write('ready', game.light >= cost, (ready) => {
      button.classList.toggle('ready', ready);
      button.setAttribute('aria-disabled', String(!ready));
    });

    updateFins(game);

    write('fuel', Math.round(game.fuel * 200), (v) => { els.fuel.style.transform = 'scaleX(' + v / 200 + ')'; });
    write('low', game.out || game.fuel < U.config.fuelLow, (low) => bar.classList.toggle('low', low));
    write('hurt', game.struck > 0.2 || game.chase.phase === 'caught', (on) => bar.classList.toggle('hurt', on));
    updateTip(game);
    updateBanner(game);
    updateEnd(game);
  }

  // The Paper Fins button, which joins the flame's once they unlock.
  function updateFins(game) {
    const S = U.state;
    write('two', S.finsUnlocked(game), (on) => row.classList.toggle('two', on));
    write('fins', game.fins, () => {
      const next = S.nextFins(game);
      text('finsLevel', game.fins ? 'Fins ' + game.fins : 'Paper Fins');
      text('finsCost', next ? next.cost.toLocaleString('en-US') : 'Full');
      finsButton.classList.toggle('full', !next);
      finsButton.setAttribute('aria-label', next
        ? 'Upgrade Paper Fins to level ' + (game.fins + 1) + ', stronger steering, costs ' + next.cost + ' light' : 'Paper Fins are at their highest level');
    });
    write('finsReady', S.canBuyFins(game), (ready) => {
      finsButton.classList.toggle('ready', ready);
      finsButton.setAttribute('aria-disabled', String(!ready));
    });
  }

  // Which tip fits this moment, most urgent first.
  function wantedTip(game) {
    const W = game.weather;
    if (game.ending) return '';
    if (game.out) return 'out';
    if (game.chase.phase === 'caught') return 'caught';
    if (strucks > 0) return 'struck';
    if (danger) return !U.storm.exposed(game) ? 'safe' : W.force < 1 ? 'breeze' : W.kind;
    const chase = U.chase.tip(game);
    if (chase && TIPS[chase].left > 0) return chase;
    if (U.storm.exposed(game) && game.fuel < U.config.fuelLow && TIPS.rest.left > 0) return 'rest';
    if (!game.holding && game.alt < 40) return 'hold';
    const here = U.flock.tip() || U.fireflies.tip(game) || U.birds.tip() || U.rings.tip(game) || U.embers.tip(game);
    if (here && TIPS[here].left > 0) return here;
    if (game.fins && steered < 1) return 'steer';
    return !game.fins && U.state.canBuyFins(game) ? 'fins' : here;
  }

  function updateTip(game) {
    if (Math.abs(game.steer) > 0.3) steered += Math.min(0.1, game.time - lastTime);
    strucks = game.struck > 0.9 ? 2 : Math.max(0, strucks - Math.max(0, game.time - lastTime));
    lastTime = game.time;
    const W = game.weather, before = danger;
    danger = !game.out && !!W.kind && (danger || (W.stage === 'warn' && (remind || U.storm.learning(game, W.kind))));
    if (before && !danger) remind = false;
    const want = wantedTip(game);
    if (want === tip) return;
    if (tip) TIPS[tip].left--;
    if (want === 'out') { remind = true; TIPS.rest.left = 1; }
    tip = want;
    const on = !!tip && TIPS[tip].left > 0;
    if (on) {                               // otherwise keep the words while they fade
      text('hint', TIPS[tip].text);
      els.hint.classList.toggle('storm', !!TIPS[tip].storm);
    }
    els.hint.classList.toggle('on', on);
  }

  // The layer's name, shown large for a moment on entering it.
  function updateBanner(game) {
    const now = U.layerIndexAt(game.alt);
    if (now === layer) return;
    layer = now;
    text('banner', U.config.layers[layer].name);
    els.banner.classList.remove('on');
    void els.banner.offsetWidth;   // restart the animation
    els.banner.classList.add('on');
  }

  const two = (n) => String(n).padStart(2, '0');
  function clockText(seconds) {
    const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + two(m) : m) + ':' + two(s % 60);
  }

  function updateEnd(game) {
    write('ending', !!game.ending, (on) => root.classList.toggle('ending', on));
    write('end', U.ending.showScreen(game), (on) => {
      if (on) {
        text('total', clockText(game.time));
        text('lanterns', (1 + game.flock).toLocaleString('en-US'));   // yours, and all that joined it
      }
      end.classList.toggle('on', on);
      if (on) again.focus({ preventScroll: true }); else again.blur();
    });
  }

  // The lantern was moved elsewhere: name its layer again, and teach a new climb.
  function restart() {
    layer = -1;
    steered = strucks = 0;
    for (const key in FIRST_TIPS) TIPS[key].left = FIRST_TIPS[key];
  }

  function bought(name) {
    const el = name === 'fins' ? finsButton : button;
    el.classList.remove('bought');
    void el.offsetWidth;   // restart the flash
    el.classList.add('bought');
  }

  // Height in CSS px that the fuel bar and button take up, for placing the lantern.
  const clearance = (h) => (bar ? h - bar.offsetTop : 0);

  U.hud = { init, update, onPress, restart: () => { if (root) restart(); }, bought: (name) => { if (button) bought(name); }, clearance };
})(window.Updraft = window.Updraft || {});
