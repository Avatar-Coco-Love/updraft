// Updraft: the DOM HUD. Text is only written when it actually changes.
(function (U) {
  'use strict';

  const FLAME_ICON =
    '<svg class="flame-icon" viewBox="0 0 24 32" aria-hidden="true">' +
    '<path class="outer" d="M12 1c1 6 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 2 1 3 3 3 5 2-3 3-8 2-13z"/>' +
    '<path class="inner" d="M12 16c1 3 4 4 4 8a4 4 0 0 1-8 0c0-3 3-5 4-8z"/></svg>';

  // Each tip shows the first couple of times it applies, then trusts the player.
  const TIPS = {
    out:  { text: 'The flame is out. Sinking\u2026', left: Infinity },
    gust: { text: 'Wind is coming. Let go and ride it out', left: 2 },
    bolt: { text: 'Lightning is building. Let go!', left: 2 },
    rest: { text: 'Let go to rest and gather light', left: 2 },
    hold: { text: 'Hold to rise', left: 1 },
  };
  let root, button, bar, els, tip = '';
  const shown = {};

  function write(key, value, apply) {
    if (shown[key] === value) return;
    shown[key] = value;
    apply(value);
  }
  const text = (key, value) => write(key, value, (v) => { els[key].textContent = v; });

  // onBuy: called once per press of the flame button.
  function init(game, onBuy) {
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
      '</button>';
    els = {};
    root.querySelectorAll('[data-k]').forEach((el) => { els[el.dataset.k] = el; });
    button = root.querySelector('button');
    bar = root.querySelector('.fuel');
    if (game.alt > 40) TIPS.hold.left = 0;
    bindButton(onBuy);
    update(game);
  }

  // Pointers buy on release over the button, not on `click`, because browsers send
  // no click for a second finger, and players tap this while another finger holds.
  // `click` still covers Enter, Space and screen readers.
  function bindButton(onBuy) {
    let pressed = null, pointerBuyAt = -1e9;
    button.addEventListener('pointerdown', (e) => {
      if (e.button === 0) pressed = e.pointerId;
    });
    button.addEventListener('pointerup', (e) => {
      if (e.pointerId !== pressed) return;
      pressed = null;
      const r = button.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      pointerBuyAt = performance.now();
      onBuy();
    });
    button.addEventListener('pointercancel', () => { pressed = null; });
    button.addEventListener('mousedown', (e) => e.preventDefault());   // never take focus from a pointer
    button.addEventListener('click', (e) => {
      if (e.detail > 0) button.blur();
      if (performance.now() - pointerBuyAt > 500) onBuy();
    });
    button.addEventListener('keydown', (e) => {
      if (e.repeat && e.code === 'Enter') e.preventDefault();   // one press, one purchase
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
  }

  // Which tip fits this moment, most urgent first.
  function wantedTip(game) {
    const W = game.weather;
    if (game.out) return 'out';
    if (W.stage === 'warn') return W.kind;
    if (game.holding && game.fuel < U.config.fuelLow) return 'rest';
    if (!game.holding && game.alt < 40) return 'hold';
    return '';
  }

  function updateTip(game) {
    const want = wantedTip(game);
    if (want === tip) return;
    if (tip) TIPS[tip].left--;
    if (want === 'out') TIPS.gust.left = TIPS.bolt.left = TIPS.rest.left = 1;   // a reminder
    tip = want;
    const on = !!tip && TIPS[tip].left > 0;
    if (on) text('hint', TIPS[tip].text);   // otherwise keep the words while they fade
    els.hint.classList.toggle('on', on);
  }

  function bought() {
    button.classList.remove('bought');
    void button.offsetWidth;   // restart the flash
    button.classList.add('bought');
  }

  // Height in CSS px that the fuel bar and button take up, for placing the lantern.
  const clearance = (h) => (bar ? h - bar.offsetTop : 0);

  U.hud = { init, update, bought: () => { if (button) bought(); }, clearance };
})(window.Updraft = window.Updraft || {});
