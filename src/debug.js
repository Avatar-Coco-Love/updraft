// Updraft: testing tools, only there with ?debug=1. A small icon opens and closes a menu whose
// buttons jump to the start of any layer, and give light for trying out upgrades.
(function (U) {
  'use strict';

  // goTo(alt): called with the altitude to jump to. addLight(): called for more light.
  function init(goTo, addLight) {
    const hud = document.getElementById('hud');
    const panel = document.createElement('div');
    panel.className = 'debug';
    panel.id = 'debug-menu';
    const add = (name, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      U.hud.onPress(b, fn);
      panel.appendChild(b);
    };
    U.config.layers.forEach((layer) => add(layer.name, () => goTo(layer.start)));
    add('+100 light', addLight);

    const icon = document.createElement('button');
    icon.type = 'button';
    icon.className = 'corner debug-icon';
    icon.setAttribute('aria-label', 'Debug menu');
    icon.setAttribute('aria-controls', panel.id);
    icon.setAttribute('aria-expanded', 'false');
    icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M21 7.5a5.5 5.5 0 0 1-7.200 5.200l-6.900 6.900a2 2 0 0 1-2.800-2.800l6.900-6.900A5.5 5.5 0 0 1 17 3.100l-3 3 .6 3 3 .6 3-3c.3.3.4.5.4.8z"/></svg>';
    U.hud.onPress(icon, () => icon.setAttribute('aria-expanded', String(panel.classList.toggle('open'))));
    hud.append(icon, panel);
  }

  U.debug = { init };
})(window.Updraft = window.Updraft || {});
