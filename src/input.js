// Updraft: one-touch input. "Holding" is true while any finger, the left mouse
// button, a pen, or Space is down anywhere outside a UI button. Sliding that finger sideways,
// or the arrow keys or A and D, steers.
(function (U) {
  'use strict';

  const pointers = new Map();          // id -> { x, from }: where it is, and where steering is centred
  const keys = { left: false, right: false };
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  let space = false;

  const onButton = (e) => !!(e.target && e.target.closest && e.target.closest('button'));
  const releaseAll = () => { pointers.clear(); space = keys.left = keys.right = false; };
  const releasePointer = (e) => pointers.delete(e.pointerId);

  function blurButton() {
    const el = document.activeElement;
    if (el && el.tagName === 'BUTTON') el.blur();
  }

  // -1..1. The centre follows a finger that slides past full, so turning back answers at once.
  function slid(e) {
    const p = pointers.get(e.pointerId), D = U.config.fins.drag;
    if (!p) return;
    p.x = e.clientX;
    p.from = Math.min(p.x + D, Math.max(p.x - D, p.from));
  }
  function steer() {
    const key = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (key) return key;
    let most = 0;
    pointers.forEach((p) => {
      const v = (p.x - p.from) / U.config.fins.drag, past = Math.max(0, Math.abs(v) - 0.12) / 0.88;   // a still thumb wobbles
      if (past > Math.abs(most)) most = Math.sign(v) * past;
    });
    return most;
  }

  // onFlame, onFins: called when the F or G key asks for that upgrade.
  function init(onFlame, onFins) {
    addEventListener('pointerdown', (e) => {
      if (onButton(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      pointers.set(e.pointerId, { x: e.clientX, from: e.clientX });
      blurButton();   // so Space means "hold" again
      try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    });
    addEventListener('pointerup', releasePointer);
    addEventListener('pointercancel', releasePointer);
    addEventListener('lostpointercapture', releasePointer);
    // Catches a mouse button that was released where we could not see it.
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) releasePointer(e);
      slid(e);
    });

    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        if (onButton(e)) return;   // the focused button handles its own Space
        e.preventDefault();
        if (!e.repeat) space = true;
      } else if (KEY[e.code]) {
        e.preventDefault();
        keys[KEY[e.code]] = true;
      } else if (e.key.toLowerCase() === 'f' && !e.repeat) {
        onFlame();
      } else if (e.key.toLowerCase() === 'g' && !e.repeat) {
        onFins();
      }
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space') space = false;
      if (KEY[e.code]) keys[KEY[e.code]] = false;
    });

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

  U.input = { init, steer, release: releaseAll, holding: () => space || pointers.size > 0 };
})(window.Updraft = window.Updraft || {});
