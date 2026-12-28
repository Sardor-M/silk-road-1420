import './explore.css';
import { createClock } from './clock.js';
import { createCompanion } from './companion.js';
import { camelThings } from './camel.js';
import { createEyes } from './eyes.js';
import { createFloors } from './floors.js';
import { createFoot } from './foot.js';
import { createMark } from './mark.js';
import { createNotebook } from './notebook.js';
import { createRide } from './ride.js';
import { createThings } from './things.js';
import { createTools } from './tools.js';
import { createVisitor } from './visitor/index.js';
import { patiently } from '../core/download.js';
import { onLanguage } from '../ui/text.js';
import { store } from '../ui/dom.js';
import go from './kinds/go.js';
import hold from './kinds/hold.js';
import sit from './kinds/sit.js';
import talk from './kinds/talk.js';
import use from './kinds/use.js';

const KINDS = { hold, talk, use, sit, go };
const PLACES = import.meta.glob('../places/*/things.js');

/**
 * Getting off the camel, walking, and touching the world. mode is one of
 *   ride   the camel carries you
 *   busy   something is under way that decides what you see: climbing down, holding a bowl, talking
 *   foot   you walk
 *   carpet, tour   you sit on the flying carpet and steer it, or it shows you around; see src/carpet
 */
export async function create(ctx) {
  const own = PLACES[`../places/${ctx.place.id}/things.js`];
  const [visitor, ownThings] = await Promise.all([createVisitor(ctx), own && patiently(own)]);
  const stage = new ctx.THREE.Group(),
    { hands } = visitor;
  stage.name = 'explore';
  stage.add(visitor.object);
  const floors = createFloors(ctx),
    foot = createFoot(ctx, floors),
    eyes = createEyes(ctx, foot),
    clock = createClock();
  const things = createThings(ctx),
    inbox = { pressed: false };
  const notes = { leave: 0, shown: 0, from: null, thing: null, middle: { x: 0.5, y: 0.5 } };
  const kit = createTools({ ctx, stage, foot, eyes, clock, hands, things, inbox, notes }),
    { tools } = kit;
  const mark = createMark(ctx, { onTouch: touch });
  const notebook = createNotebook(ctx, { onChange: () => ctx.events.emit('reading', notebook.open) });
  const { state } = foot,
    strolling = [];
  let behind = store.get('behind', true);
  let mode = 'ride',
    companion = null,
    ride = null,
    focus = null,
    crowdClock = 0;

  const api = {
    object: stage,
    add: things.add,
    tools,
    /** How the camel moves while nobody steers it, null while you ride. */
    get drive() {
      return companion && (mode !== 'ride' || companion.state.lie > 0) ? companion.drive : null;
    },
    get mode() {
      return mode;
    },
    get focus() {
      return focus;
    },
    get companion() {
      return companion;
    },
    things: things.list,
    /** True while the camera is on its way into the saddle. */
    get boarding() {
      return eyes.gliding && !ctx.player.onFoot;
    },
    get reading() {
      return notebook.open;
    },
    closeNotebook: notebook.close,
    /** Somebody else shows the visitor for a while: a traditional game. */
    away: false,
    /** True while such a game shows your own two hands, which it then moves with visitor.hands. */
    handsOut: false,
    visitor,
    get steady() {
      return eyes.steady;
    },
    set steady(on) {
      eyes.steady = on;
    },
    /** Whether you see yourself from behind when you walk. */
    get behind() {
      return behind;
    },
    set behind(on) {
      behind = on;
      store.set('behind', on);
    },
    /** You walk and see yourself from behind. */
    get seenBehind() {
      return state.behind && state.shown;
    },
    touch,
    dismount,
    mount,
    call,
    perform,
    clock,
    glide: eyes.glide,
    placeOf: (thing) => things.resolve(thing.at),
    /** Sits you on the flying carpet at once. player: how the carpet moves. next: 'carpet' or 'tour'. */
    fly(player, next) {
      mark.hide();
      focus = null;
      ride.onCarpet(player, next);
      companion.lieDown();
      if (mode !== 'busy') setMode(next);
    },
    /** Stands you on the ground beside it. */
    alight(spot, heading, seconds) {
      eyes.glide(seconds);
      hands.rest();
      ride.onFoot(spot, heading);
    },
    /** Puts you on foot at once, wherever the camel is. y only where that is not the ground. */
    stand({ x, z, y = null, heading = 0, pitch = 0 }) {
      ride.onFoot({ x, z, y }, heading);
      state.pitch = pitch;
      setMode('foot');
    },
    look: foot.look,
    /** Looks at a thing by its id. */
    face(id) {
      const thing = [...things.list].find((t) => t.id === id);
      if (!thing) return false;
      const at = things.resolve(thing.at),
        eye = ctx.camera.position,
        dx = at.x - eye.x,
        dz = at.z - eye.z;
      state.yaw = Math.atan2(dx, dz);
      state.pitch = Math.atan2(at.y - eye.y, Math.hypot(dx, dz));
      return true;
    },
  };
  ctx.explore = api;

  function setMode(next) {
    mode = next;
    if (mode !== 'busy') kit.clear();
    ctx.events.emit('hint', mode);
    inbox.pressed = false;
  }

  /** Runs one scene after another, never two, and always gives the controls back. */
  async function perform(scene, after) {
    if (mode === 'busy') return;
    const before = mode;
    setMode('busy');
    mark.hide();
    focus = null;
    let next = before;
    try {
      next = (await scene()) === false ? before : after;
    } catch (error) {
      console.error('[explore]', error);
    }
    setMode(next);
  }

  function dismount() {
    return mode === 'ride' ? perform(() => ride.dismount(), 'foot') : undefined;
  }
  function mount() {
    return mode === 'foot' ? perform(() => ride.mount(), 'ride') : undefined;
  }

  function call(soon = false) {
    if (mode !== 'foot') return;
    tools.sound('whistle', { at: ctx.camera.position });
    hands.to('right', 'whistle', 0.25);
    void clock.wait(0.9).then(() => {
      if (mode === 'foot') hands.rest();
    });
    companion.call(state.position, soon);
  }

  function touch() {
    if (mode === 'busy') {
      inbox.pressed = true;
      return undefined;
    }
    if (mode === 'ride') return dismount();
    if (mode === 'carpet' || mode === 'tour') return ctx.carpet.leave();
    if (!focus) return undefined;
    if (focus !== notes.thing && notes.leave > 0) notes.leave = Math.min(notes.leave, 0.2);
    const thing = (notes.thing = focus);
    if (thing.kind === 'mount') return mount();
    return perform(async () => {
      await KINDS[thing.kind](thing, tools);
      thing.done?.(ctx);
      hands.rest();
      if (thing.keep === false) return;
      const drawing = await kit.takeSketch();
      notebook.add(thing, drawing);
      ctx.events.emit('touched', { id: thing.id });
    }, 'foot');
  }

  /** A caption goes when you walk off or turn to something else. */
  function letGoOfCaption(dt) {
    const { x, z } = state.position;
    notes.from ??= { x, z };
    notes.shown += dt;
    const elsewhere = Math.hypot(x - notes.from.x, z - notes.from.z) > 2.5 || (focus && focus !== notes.thing);
    if (elsewhere && notes.shown > 1.2) notes.leave = Math.min(notes.leave, 0.3);
  }

  function startOver() {
    ctx.carpet?.putAway();
    ctx.rider.reset();
    ride.takeSeat();
    companion.state.lie = 0;
    companion.getUp();
    setMode('ride');
  }

  ctx.events.on('action', (action) => {
    if (action === 'notebook' && (notebook.open || !ctx.paused)) notebook.toggle();
    if (ctx.paused || !ride) return;
    if (action === 'touch' && !ctx.game?.use()) touch();
    if (action === 'view' && mode === 'foot') api.behind = !behind;
    if (action === 'jump' && mode === 'foot') foot.jump();
    if (action === 'call') call();
    if (action === 'reset' && mode !== 'busy') startOver();
  });
  ctx.events.on('tap', (tap) => {
    if (ctx.paused || mode === 'ride' || mode === 'carpet' || mode === 'tour') return;
    if (mode === 'busy') inbox.pressed = true;
    else if (ctx.game?.busy) return;
    else if (ctx.input.locked() || (focus && mark.meant(tap, focus))) touch();
    else if (!tap.touch) ctx.input.lock();
  });
  onLanguage(() => {
    mark.translate();
    notebook.translate();
  });

  async function begin() {
    companion = createCompanion(ctx, ctx.rider);
    ride = createRide(ctx, { foot, eyes, clock, hands, companion, tools });
    foot.solid.push(companion.solid);
    if (ctx.params.hud) document.getElementById('ui').prepend(mark.element, notebook.element);
    camelThings(ctx, api).forEach(things.add);
    const start = ctx.place.foot?.start;
    if (start) {
      api.stand(start);
      companion.state.lie = 1;
      companion.lieDown();
    }
    if (ownThings) (await ownThings.default(ctx, ctx.local)).forEach(things.add);
  }

  /** People who walk about are soft obstacles. Those who sit or stand still are in the shared collision shapes. */
  function meetCrowd(dt) {
    if ((crowdClock -= dt) <= 0) {
      crowdClock = 0.2;
      const { x, z } = state.position;
      strolling.length = 0;
      for (const p of ctx.modules.people?.people ?? []) {
        // the hero is you, and nobody bumps into themselves
        if (!p.fixed && !p.hero && !p.hidden && Math.abs(p.x - x) < 3 && Math.abs(p.z - z) < 3)
          strolling.push({ type: 'circle', r: 0.24, x: p.x, z: p.z, p });
      }
    }
    for (const it of strolling) {
      it.x = it.p.x;
      it.z = it.p.z;
    }
  }
  foot.solid.push(strolling);

  function stroll(dt) {
    const look = ctx.input.takeLook(),
      { walk, hurry } = ctx.input.state,
      free = mode === 'foot';
    if (!kit.turns(look) && (free || tools.allowed.look)) foot.look(look);
    if (free || tools.allowed.walk) foot.move(dt, walk, hurry);
  }

  function showVisitor(dt) {
    const holds = ctx.modules.camel?.holds;
    if (api.away && api.handsOut) visitor.ride(dt, null, null);
    else if (api.away || (state.shown && state.behind)) visitor.hide();
    else if (state.shown) visitor.walk(dt, state);
    else if (ctx.carpet?.seat) visitor.fly(dt, ctx.carpet.seat);
    else if (holds) visitor.ride(dt, holds, api.boarding ? null : ctx.rider.state.heading);
    else visitor.hide();
  }

  Object.assign(api, {
    /** After the camel has moved and before the camera is placed. */
    move(dt) {
      if (!ride) begin().catch((error) => console.error('[explore]', error));
      clock.update(ctx.paused ? 0 : dt);
      companion.update(ctx.paused ? 0 : dt, ctx.player.onFoot ? state.position : null);
      if (!ctx.player.onFoot) return;
      if (ctx.paused) {
        if (mode === 'foot') foot.look(ctx.input.takeLook());
        return;
      }
      floors.gather(state.position);
      meetCrowd(dt);
      stroll(dt);
    },
    /** The camera, after the riding camera had its turn. */
    see(dt) {
      state.behind = behind && !!ctx.modules.game && mode === 'foot';
      eyes.update(dt, !!ctx.player.onFoot);
    },
    update(dt) {
      showVisitor(dt);
      if (ctx.paused) {
        ctx.input.unlock();
        return;
      }
      kit.update(dt);
      if (notes.leave > 0 && (notes.leave -= dt) <= 0) ctx.events.emit('caption', null);
      if (mode !== 'foot') return;
      const seen = things.look(state.behind ? eyes.head : null);
      // whoever has work for you is asked first
      focus = ctx.game?.prompt ? null : seen.focus;
      mark.update({ near: seen.near, focus });
      if (notes.leave > 0) letGoOfCaption(dt);
    },
  });
  return api;
}
