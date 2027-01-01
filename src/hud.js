// Updraft: the DOM HUD. Text is only written when it actually changes.
(function (U) {
  'use strict';

  const FLAME_ICON =
    '<svg class="flame-icon" viewBox="0 0 24 32" aria-hidden="true">' +
    '<path class="outer" d="M12 1c1 6 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 2 1 3 3 3 5 2-3 3-8 2-13z"/>' +
    '<path class="inner" d="M12 16c1 3 4 4 4 8a4 4 0 0 1-8 0c0-3 3-5 4-8z"/></svg>';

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
  };
  const FIRST_TIPS = {};                // how often each meadow tip shows on a new climb
  for (const key of ['hold', 'lost', 'joined', 'flies', 'magnet']) FIRST_TIPS[key] = TIPS[key].left;
  let remind = false, danger = false;   // show the next storm tip anyway; one is showing now
  let root, button, bar, end, again, els, tip = '', layer = -1;
  const shown = {};

  function write(key, value, apply) {
    if (shown[key] === value) return;
    shown[key] = value;
    apply(value);
  }
  const text = (key, value) => write(key, value, (v) => { els[key].textContent = v; });

  // onBuy: called once per press of the flame button. onAgain: the same for Play Again.
  function init(game, onBuy, onAgain) {
    root = document.getElementById('hud');
    root.innerHTML =
      '<div class="stats">' +
        '<div class="stat"><div class="big"><span class="sr">Altitude </span><span data-k="alt"></span> <small>m</small></div>' +
          '<div class="layer" data-k="layer" aria-live="polite"></div></div>' +
        '<div class="stat right"><div class="big"><i class="mote"></i><span class="sr">Light </span><span data-k="light"></span></div></div>' +
      '</div>' +
      '<div class="hint" data-k="hint" aria-live="polite"></div>' +
      '<div class="fuel" aria-hidden="true"><i data-k="fuel"></i></div>' +
      '<button type="button" class="flame">' + FLAME_ICON +
        '<span class="what"><b data-k="level"></b><span data-k="effect"></span></span>' +
        '<span class="cost"><i class="mote"></i><span data-k="cost"></span></span>' +
      '</button>' +
      '<div class="banner" data-k="banner" aria-hidden="true"></div>' +
      '<section class="end" role="dialog" aria-labelledby="end-title">' +
        '<h1 id="end-title">You reached the stars</h1>' +
        '<dl><div><dt>Total time</dt><dd data-k="total"></dd></div>' +
        '<div><dt>Lanterns gathered</dt><dd data-k="lanterns"></dd></div></dl>' +
        '<button type="button" class="again">Play Again</button>' +
      '</section>';
    els = {};
    root.querySelectorAll('[data-k]').forEach((el) => { els[el.dataset.k] = el; });
    button = root.querySelector('.flame');
    end = root.querySelector('.end');
    again = root.querySelector('.again');
    bar = root.querySelector('.fuel');
    if (game.alt > 40) TIPS.hold.left = 0;
    onPress(button, onBuy);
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

    write('fuel', Math.round(game.fuel * 200), (v) => { els.fuel.style.transform = 'scaleX(' + v / 200 + ')'; });
    write('low', game.out || game.fuel < U.config.fuelLow, (low) => bar.classList.toggle('low', low));
    updateTip(game);
    updateBanner(game);
    updateEnd(game);
  }

  // Which tip fits this moment, most urgent first.
  function wantedTip(game) {
    const W = game.weather;
    if (game.ending) return '';
    if (game.out) return 'out';
    if (danger) return !game.holding ? 'safe' : W.force < 1 ? 'breeze' : W.kind;
    if (game.holding && game.fuel < U.config.fuelLow) return 'rest';
    if (!game.holding && game.alt < 40) return 'hold';
    return U.flock.tip() || U.fireflies.tip(game);
  }

  function updateTip(game) {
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
    for (const key in FIRST_TIPS) TIPS[key].left = FIRST_TIPS[key];
  }

  function bought() {
    button.classList.remove('bought');
    void button.offsetWidth;   // restart the flash
    button.classList.add('bought');
  }

  // Height in CSS px that the fuel bar and button take up, for placing the lantern.
  const clearance = (h) => (bar ? h - bar.offsetTop : 0);

  U.hud = { init, update, onPress, restart: () => { if (root) restart(); }, bought: () => { if (button) bought(); }, clearance };
})(window.Updraft = window.Updraft || {});
