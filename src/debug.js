// Updraft: testing tools, only shown with ?debug=1. Buttons jump to the start of any layer.
(function (U) {
  'use strict';

  // goTo(alt): called with the altitude to jump to.
  function init(goTo) {
    const panel = document.createElement('div');
    panel.className = 'debug';
    U.config.layers.forEach((layer) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = layer.name;
      U.hud.onPress(b, () => goTo(layer.start));
      panel.appendChild(b);
    });
    document.getElementById('hud').appendChild(panel);
  }

  U.debug = { init };
})(window.Updraft = window.Updraft || {});
