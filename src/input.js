// Updraft: one-touch input. "Holding" is true while any finger, the left mouse
// button, a pen, or Space is down anywhere outside a UI button.
(function (U) {
  'use strict';

  const pointers = new Set();
  let space = false;

  const onButton = (e) => !!(e.target && e.target.closest && e.target.closest('button'));
  const releaseAll = () => { pointers.clear(); space = false; };
  const releasePointer = (e) => pointers.delete(e.pointerId);

  function blurButton() {
    const el = document.activeElement;
    if (el && el.tagName === 'BUTTON') el.blur();
  }

  // onFlame: called when the F key asks for a flame upgrade.
  function init(onFlame) {
    addEventListener('pointerdown', (e) => {
      if (onButton(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      pointers.add(e.pointerId);
      blurButton();   // so Space means "hold" again
      try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    });
    addEventListener('pointerup', releasePointer);
    addEventListener('pointercancel', releasePointer);
    addEventListener('lostpointercapture', releasePointer);
    // Catches a mouse button that was released where we could not see it.
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) releasePointer(e);
    });

    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        if (onButton(e)) return;   // the focused button handles its own Space
        e.preventDefault();
        if (!e.repeat) space = true;
      } else if (e.key.toLowerCase() === 'f' && !e.repeat) {
        onFlame();
      }
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });

    addEventListener('blur', releaseAll);
    addEventListener('pagehide', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

    // Keep the browser's own gestures out of the way: scrolling, pull-to-refresh,
    // pinch and double-tap zoom, long-press menus and text selection.
    const block = (e) => { if (e.cancelable) e.preventDefault(); };
    const blockOffButton = (e) => { if (!onButton(e)) block(e); };
    const active = { passive: false };
    document.addEventListener('touchstart', blockOffButton, active);
    document.addEventListener('touchend', blockOffButton, active);
    document.addEventListener('touchmove', block, active);
    for (const type of ['gesturestart', 'contextmenu', 'selectstart', 'dragstart', 'dblclick']) {
      document.addEventListener(type, block, active);
    }
  }

  U.input = { init, holding: () => space || pointers.size > 0 };
})(window.Updraft = window.Updraft || {});
