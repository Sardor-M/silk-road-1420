import { currentOpening } from './opening/index.js';
import { createRoute } from './route/index.js';
import { createHud } from './hud.js';
import { createMenu } from './menu.js';
import { createPhoto } from './photo.js';
import { applyLink } from './link.js';
import { calm } from './dom.js';
import { ROAD } from '../places/index.js';
import { volume } from '../audio/volume.js';
import { currentAtlas } from '../atlas/current.js';
import { atlasWorks, changePage, coverWithClouds } from '../atlas/cover.js';
import { byCarpet, takeCarpet } from '../atlas/landing.js';
import { addWords, ROAD_TITLE, getLanguage, onLanguage } from './text.js';

/** How much of the loading each module stands for, roughly. A place's own world counts 40. */
const WEIGHTS = { tiles: 12, landscape: 14, madrasa: 24, bazaar: 20, camel: 10, people: 12, finds: 5, explore: 4, audio: 3 };

export async function create(ctx) {
  if (ctx.place.id !== 'samarkand') addWords(ROAD_TITLE);
  addWords(ctx.place.words);
  const root = document.getElementById('ui');
  document.documentElement.lang = getLanguage();
  // fixed cameras and test rides go straight in
  const quick = !!ctx.params.cam || ctx.params.bot;
  let riding = false,
    hidden = false,
    map = null;

  function settle() {
    const covered = menu.open || photo.open || !!map || !!ctx.explore?.reading || !!ctx.game?.open;
    ctx.paused = !riding || covered;
    root.classList.toggle('quiet', hidden || covered || !riding);
  }
  const hud = createHud(ctx);
  const menu = createMenu(ctx, {
    onRoad: () => openMap(),
    onClose: settle,
    onPhoto: () => {
      photo.show();
      settle();
    },
  });
  const photo = createPhoto(ctx, { onClose: settle });
  // the page opens on the map from the sky, on the painted one where that cannot be drawn, or on the caravan that is already walking
  const opening = currentOpening(),
    atlas = currentAtlas(),
    above = atlas ?? opening;
  const intro = quick ? null : (above ?? createRoute({ to: ctx.place.id, onRide: descend }));
  opening?.attach({ onRide: descend, onRoad: () => openMap() });
  atlas?.attach({
    ctx,
    wake: () => {
      ctx.asleep = false;
    },
    onRide: start,
  });
  root.prepend(hud.element, menu.element, photo.element);
  if (intro && intro !== above) root.append(intro.element);
  intro?.begin?.();
  if (matchMedia('(pointer: coarse)').matches) root.classList.add('uses-touch');
  addEventListener('pointerdown', (e) => root.classList.toggle('uses-touch', e.pointerType === 'touch'), { passive: true });
  // Space, Enter and the arrows belong to the focused control, not to the camel
  root.addEventListener('keydown', (e) => {
    if (/^(Arrow|Space|Enter)/.test(e.code)) e.stopPropagation();
  });

  /** From high above the place down into the saddle, or on over it with the carpet. */
  function descend() {
    if (!ctx.arrival || (byCarpet(ctx) && takeCarpet(ctx))) {
      start();
      return;
    }
    ctx.arrival.begin().then(start);
    if (calm.matches) ctx.arrival.skip();
  }
  function start() {
    riding = true;
    ctx.events.emit('ride');
    document.activeElement?.blur?.();
    hud.start();
    settle();
  }

  /** Escape closes what is open, and opens the menu when nothing is. */
  function stepBack() {
    if (ctx.explore?.reading) ctx.explore.closeNotebook();
    else if (ctx.game?.open) ctx.game.close();
    else if (ctx.game?.busy) ctx.game.refuse();
    else if (map) closeMap();
    else if (photo.open) photo.close();
    else if (menu.open) menu.close();
    else menu.show();
  }

  ctx.events.on('action', (action) => {
    if (!riding) return;
    if (action === 'menu') stepBack();
    if (action === 'photo' && !map && !ctx.explore?.reading && !ctx.game?.open) {
      if (photo.open) photo.close();
      else {
        menu.close();
        photo.show();
      }
    }
    if (action === 'hud') hidden = !hidden;
    if (action === 'sound') volume.set(volume.level, !volume.muted);
    settle();
  });
  ctx.events.on('reading', settle);
  ctx.events.on('find', ({ id, count, total }) => hud.push({ kind: 'find', id, n: count, total }));
  /** Every place is a page of its own. */
  const travel = (to, from = null, { by = ctx.params.by, tour = false } = {}) => changePage({ place: to, from, by, tour: tour ? 1 : null });
  function showMap(options) {
    const map = createRoute(options);
    map.element.classList.add('arriving');
    root.append(map.element);
    map.begin();
    return map;
  }
  ctx.events.on('leave', ({ from, to }) => {
    if (quick) return travel(to);
    riding = false;
    settle();
    ctx.events.emit('clouds');
    if (atlasWorks()) {
      void coverWithClouds(from).then(() => travel(to, from));
      return;
    }
    showMap({ from, to });
    setTimeout(() => travel(to, from), 750);
  });
  const closeMap = () => {
    map?.remove();
    map = null;
    settle();
  };
  function openMap() {
    if (atlasWorks()) {
      riding = false;
      settle();
      ctx.events.emit('clouds');
      void coverWithClouds(ctx.place.id).then(() => changePage({ map: ctx.place.id, by: null, tour: null }));
      return;
    }
    map = showMap({
      here: ctx.place.id,
      onClose: closeMap,
      onChoose: (id, how) => (id === ctx.place.id ? closeMap() : travel(id, null, how)),
      onTour: () => travel(ROAD[0], null, { tour: true }),
    });
    settle();
  }
  onLanguage(() => {
    intro?.translate();
    map?.translate();
    hud.translate();
    menu.translate();
    photo.translate();
  });

  // progress: finished modules count in full, files on the way fill part of the rest
  const weight = (name) => WEIGHTS[name] ?? 40;
  const modules = [...Object.keys(ctx.place.modules), 'camel', 'people', 'explore', 'carpet', 'audio'];
  const all = modules.reduce((sum, name) => sum + weight(name), 0);
  let finished = 0,
    files = 0;
  const report = () => intro?.setProgress(finished / all + (1 - finished / all) * files * 0.35);
  ctx.events.on('loaded', (name) => {
    if (name !== 'ui') finished += weight(name);
    report();
  });
  ctx.events.on('progress', ({ done, total }) => {
    files = total ? done / total : 0;
    report();
  });
  ctx.events.on('ready', () => {
    applyLink(ctx);
    ctx.asleep = !!atlas;
    intro?.setReady();
    if (quick) start();
  });
  settle();

  return {
    update(dt) {
      hud.update(ctx.paused ? 0 : dt, ctx.player);
      photo.beforeRender();
    },
  };
}
