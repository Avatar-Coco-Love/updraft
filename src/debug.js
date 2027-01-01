// Updraft: testing tools, only shown with ?debug=1. Buttons jump to the start of any layer,
// and give light for trying out upgrades.
(function (U) {
  'use strict';

  // goTo(alt): called with the altitude to jump to. addLight(): called for more light.
  function init(goTo, addLight) {
    const panel = document.createElement('div');
    panel.className = 'debug';
    const add = (name, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      U.hud.onPress(b, fn);
      panel.appendChild(b);
    };
    U.config.layers.forEach((layer) => add(layer.name, () => goTo(layer.start)));
    add('+100 light', addLight);
    document.getElementById('hud').appendChild(panel);
  }

  U.debug = { init };
})(window.Updraft = window.Updraft || {});
