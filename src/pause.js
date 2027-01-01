// Updraft: pausing. A corner button, or Esc or P, opens a small screen with Resume and Restart.
// It also opens by itself when the tab is hidden or the phone switches apps.
(function (U) {
  'use strict';

  let root = null, screen, resume, again;
  let on = false, sure = false;        // paused; Restart has been pressed once
  let allowed = () => false, changed = () => {};

  const SURE = 'Lose this climb? Tap again';

  function ask(value) {
    sure = value;
    again.textContent = sure ? SURE : 'Restart';
    again.classList.toggle('sure', sure);
  }

  function set(value) {
    if (!root || value === on || (value && !allowed())) return;
    on = value;
    ask(false);
    root.classList.toggle('paused', on);
    // Nothing behind the screen can be pressed or reached with Tab.
    for (const el of root.children) if (el !== screen) el.inert = on;
    U.input.release();                 // a finger that was down must press again to rise
    if (on) resume.focus({ preventScroll: true }); else resume.blur();
    changed(on);
  }

  // canPause(): whether the game may be paused now. onRestart(): start a brand-new climb.
  // onChange(paused): called after each change.
  function init(canPause, onRestart, onChange) {
    allowed = canPause;
    changed = onChange;
    root = document.getElementById('hud');

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'corner pause';
    button.setAttribute('aria-label', 'Pause');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
    root.appendChild(button);

    screen = document.createElement('section');
    screen.className = 'pause-screen';
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    screen.setAttribute('aria-labelledby', 'pause-title');
    screen.innerHTML = '<h1 id="pause-title">Paused</h1>' +
      '<button type="button" class="big-button resume">Resume</button>' +
      '<button type="button" class="big-button quiet restart">Restart</button>';
    root.appendChild(screen);
    resume = screen.querySelector('.resume');
    again = screen.querySelector('.restart');

    U.hud.onPress(button, () => set(true));
    U.hud.onPress(resume, () => set(false));
    U.hud.onPress(again, () => {       // it erases the climb, so it takes two presses
      if (!sure) { ask(true); return; }
      set(false);
      onRestart();
    });

    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') set(!on);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) set(true); });
    addEventListener('pagehide', () => set(true));
  }

  U.pause = { init, on: () => on };
})(window.Updraft = window.Updraft || {});
