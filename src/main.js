// Updraft: canvas sizing, the frame loop, and wiring the modules together.
(function (U) {
  'use strict';
  const C = U.config;
  const AUTOSAVE_SECONDS = 5;

  const params = new URLSearchParams(location.search);
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d', { alpha: false });
  const view = { w: 0, h: 0, cx: 0, playW: 0, restY: 0, lanternY: 0, scale: 1 };

  // ?start=5000 and ?debug=1 are for testing: a throwaway run that never touches the save.
  const startAlt = parseFloat(params.get('start'));
  const debug = params.get('debug') === '1';
  const throwaway = debug || Number.isFinite(startAlt);
  const game = throwaway ? U.state.create({ alt: startAlt }) : U.state.load();
  if (throwaway) arrive(game.alt);
  game.trailer = params.get('trailer') === '1';

  const save = () => { if (!throwaway) U.state.save(game); };

  const buyer = (name, buy) => () => {
    if (game.ending || U.pause.on() || !buy(game)) return;
    U.hud.bought(name);
    save();
  };
  const buyFlame = buyer('flame', U.state.buyFlame), buyFins = buyer('fins', U.state.buyFins);

  // Everything outside `game` that remembers where the lantern was.
  function moved() {
    U.storm.reset(game);
    U.motes.restart();
    U.scatter.clear();
    U.flock.restart();
    U.fireflies.restart();
    U.rings.restart();
    U.birds.restart();
    U.embers.restart();
    U.hud.restart();
  }

  // Testing only: what the climb up to here would have taught, and nothing from above it.
  function arrive(alt) {
    game.freed = game.freed.filter((i) => C.lost.alts[i] < alt);
    game.flock = game.freed.length;
    game.magnet = 0;
    game.rode = { gust: alt >= C.layers[1].start ? C.lessons.gust : 0, bolt: 0, met: 0 };
  }

  // Debug only: jump to an altitude, keeping light and upgrades.
  function goTo(alt) {
    U.ending.cancel();
    game.ending = null;
    game.alt = alt;
    game.fuel = 1;
    arrive(alt);
    moved();
  }

  // A brand-new climb, in place of this one.
  function newClimb() {
    const trailer = game.trailer;
    Object.assign(game, U.state.create(null), { trailer });
    moved();
    save();
  }
  const playAgain = () => U.ending.leave(newClimb);   // from the end screen

  let dpr = 0, resized = true;
  function resize() {
    resized = false;
    dpr = window.devicePixelRatio;
    const ratio = Math.min(2, dpr || 1);
    const w = view.w = Math.max(1, canvas.clientWidth);
    const h = view.h = Math.max(1, canvas.clientHeight);
    const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);

    view.cx = w / 2;
    view.playW = Math.min(w, 520);
    view.scale = Math.min(1.25, Math.max(0.62, Math.min(view.playW / 390, h / 700)));
    // The lantern is about 90px tall at scale 1; keep it clear of the button.
    view.lanternY = view.restY = Math.min(h * 0.62, h - U.hud.clearance(h) - 45 * view.scale - 14);
  }
  const markResized = () => { resized = true; };
  addEventListener('resize', markResized);
  addEventListener('orientationchange', markResized);
  if (window.ResizeObserver) new ResizeObserver(markResized).observe(canvas);

  let last = 0, t = 0, sinceSave = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const stale = resized || dpr !== window.devicePixelRatio;
    const dt = U.pause.on() ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (U.pause.on() && !stale) return;            // the last picture stays up; a resize wipes it
    t += dt;
    if (stale) resize();

    game.holding = U.input.holding();
    U.state.step(game, view, dt);
    view.lanternY = view.restY - U.tailwind.surge(game, view) - U.chase.lift(game, view) + U.storm.dip(game, view);
    U.motes.update(dt, view, game, t);
    U.scatter.update(dt, view, game);
    U.flock.update(dt, view, game, t);
    U.fireflies.update(dt, view, game);
    U.rings.update(dt, view, game);
    U.birds.update(dt, view, game, t);
    U.embers.update(dt, view, game);

    const shake = U.wall.shake(game, view, t);
    // Never below 1, and a little above it while shaking, so the edges stay covered.
    const near = Math.min(game.x, view.w - game.x, view.lanternY, view.h - view.lanternY);
    const zoom = U.tailwind.zoom(game) * (1 + Math.max(Math.abs(shake[0]), Math.abs(shake[1])) / Math.max(40, near));
    ctx.save();
    ctx.translate(shake[0], shake[1]);
    ctx.translate(game.x * (1 - zoom), view.lanternY * (1 - zoom));
    ctx.scale(zoom, zoom);
    U.sky.draw(ctx, view, game, t, dt);
    U.weather.drawBack(ctx, view, game, t, dt);
    U.breakout.drawBack(ctx, view, game, t);
    U.wall.drawBack(ctx, view, game, t);
    U.tailwind.drawBack(ctx, view, game, t);
    U.rings.drawBack(ctx, view, game, t);
    U.embers.draw(ctx, view, game, t);
    U.motes.draw(ctx, view, game, t);
    U.flock.draw(ctx, view, game, t);
    U.fireflies.draw(ctx, view, game, t);
    U.particles.update(dt, view, game, t);
    U.particles.draw(ctx, view, game, t);
    U.lantern.draw(ctx, view, game, t);
    U.soaked.draw(ctx, view, game, t);
    U.rings.drawFront(ctx, view, game, t);
    U.birds.draw(ctx, view, game, t);
    U.wall.drawFront(ctx, view, game);
    U.scatter.draw(ctx, view, game, t);              // over the storm, so the light torn loose is seen
    U.breakout.drawFront(ctx, view, game, t);
    U.tailwind.drawFront(ctx, view, game, t);
    U.weather.drawFront(ctx, view, game, t, dt);
    U.ending.draw(ctx, view, game, t, dt);
    ctx.restore();
    U.hud.update(game);

    sinceSave += dt;
    if (sinceSave >= AUTOSAVE_SECONDS) { sinceSave = 0; save(); }
  }

  document.documentElement.classList.toggle('trailer', game.trailer);
  if (!game.trailer) {
    U.hud.init(game, buyFlame, buyFins, playAgain);
    U.pause.init(() => !game.ending, newClimb, save);   // the ending plays itself, so there is nothing to pause
    if (debug) U.debug.init(goTo, () => { game.light += 100; });
  }
  U.input.init(buyFlame, buyFins);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  addEventListener('pagehide', save);

  U.game = game;   // handy in the browser console
  U.view = view;
  requestAnimationFrame((now) => { last = now; frame(now); });
})(window.Updraft = window.Updraft || {});
