import { clamp, smooth, wrapAngle } from '../actors/camel/math.js';
import { sketch } from './sketch.js';
import { capital } from './words.js';

/** What a thing's kind, and its own run(ctx, tools), can do. See docs/EXPLORE.md. */
export function createTools({ ctx, stage, foot, eyes, clock, hands, things, inbox, notes }) {
  const { THREE, camera, events } = ctx,
    { state } = foot;
  const everyFrame = new Set(),
    spot = new THREE.Vector3();
  const lamp = ctx.lamps.add(new THREE.Vector3(0, -50, 0), { color: 0xffd9a8, intensity: 0, range: 1.4, flicker: 0 });
  const allowed = { look: false, walk: false };
  let turning = null,
    drawing = null;

  const point = (thing) => things.resolve(thing.at);
  const vector = ({ x, y, z }) => new THREE.Vector3(x, y, z);

  /** Turns the head toward a point that may move. */
  function turnTo(target, seconds = 0.8) {
    const from = { yaw: state.yaw, pitch: state.pitch };
    return clock.during(seconds, (share) => {
      spot.copy(target).sub(camera.position);
      const k = smooth(0, 1, share),
        yaw = Math.atan2(spot.x, spot.z),
        pitch = Math.atan2(spot.y, Math.hypot(spot.x, spot.z));
      state.yaw = from.yaw + wrapAngle(yaw - from.yaw) * k;
      state.pitch = from.pitch + (clamp(pitch, -1.2, 1) - from.pitch) * k;
    });
  }

  /** Somebody to talk to: a real meeting when the crowd offers it, otherwise the person who stands nearest. */
  function meet(thing) {
    const crowd = ctx.modules.people,
      at = point(thing);
    const meeting = crowd?.meet?.({ x: at.x, z: at.z, id: thing.person });
    if (meeting) return meeting;
    const silent = () => {};
    return { face: vector(at), listen: silent, speak: silent, leave: silent };
  }

  const tools = {
    ctx,
    THREE,
    camera,
    stage,
    foot,
    hands,
    vector,
    wrapAngle,
    turnTo,
    meet,
    point,
    resolve: things.resolve,
    wait: clock.wait,
    during: clock.during,
    until: clock.until,

    /** True once after E, a click or a tap. */
    pressed() {
      const was = inbox.pressed;
      inbox.pressed = false;
      return was;
    },
    walking: () => Math.hypot(ctx.input.state.walk.x, ctx.input.state.walk.z) > 0.3,
    /** What the visitor may do meanwhile. Nothing, until a kind allows it. */
    let({ look = false, walk = false }) {
      allowed.look = look;
      allowed.walk = walk;
    },
    allowed,

    /** Sends a hand to a point in the world. */
    reach: (which, at, options) => hands.reach(which, vector(at), options),
    contact: hands.contact,
    stand(to, level) {
      state.position.set(to.x, to.y, to.z);
      foot.setLevel(level);
    },

    /** Words that stay until caption(null). */
    caption(words) {
      notes.leave = 0;
      events.emit('caption', words && { title: capital(words.title), text: words.text });
    },
    /** Lets the caption stand while the visitor already walks on. */
    leaveCaption(seconds) {
      Object.assign(notes, { leave: seconds, shown: 0, from: null });
    },
    hint: (name) => events.emit('hint', name),
    /** name: a sample of src/audio, or one of the small sounds listed there. */
    sound(name, { at, level, rate } = {}) {
      events.emit('sound at', { name, at: at && vector(at), level, rate });
    },

    /** Runs fn(dt) every frame until the returned function is called. */
    eachFrame(fn) {
      everyFrame.add(fn);
      return () => everyFrame.delete(fn);
    },
    /** Mouse, finger and stick turn something else than the head. */
    turning(fn) {
      turning = fn;
      return () => {
        turning = null;
      };
    },
    /** A soft light at a point, null to put it away. */
    light() {
      return (at, strength = 0) => {
        if (at) lamp.position.copy(at);
        else lamp.position.set(0, -50, 0);
        lamp.intensity = at ? strength / (Math.max(0.25, ctx.lamps.level) * ctx.sky.values.exposure ** 2) : 0;
      };
    },
    /** Draws what is in front of you into the notebook. share: how much of the picture's height. */
    keepSketch(share = 0.5) {
      drawing = sketch(ctx.renderer, notes.middle, share);
    },
    glide: eyes.glide,
  };

  return {
    tools,
    takeSketch() {
      const taken = drawing;
      drawing = null;
      return taken;
    },
    turns(look) {
      if (!turning) return false;
      turning(look.x, look.y);
      return true;
    },
    update(dt) {
      for (const fn of everyFrame) fn(dt);
    },
    clear() {
      everyFrame.clear();
      turning = null;
      lamp.intensity = 0;
      tools.let({});
    },
  };
}
