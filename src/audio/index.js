import { say } from '../explore/words.js';
import { createDirector } from './director.js';
import { onFirstTouch, soundEngine } from './engine.js';
import { CARPET, PLACE } from './recipes/index.js';

const EVERY = 0.1; // seconds between looks at the scene; only the head is followed in every frame
const SURVEY = 1.5; // seconds between looks for the nearest lamp, oven, smith and lute player
const BELL_ANSWERS = 0.16; // seconds the camel has to ring the bell itself
const HERE = 0.5; // metres around a sound within which a thing is what made it

/** The sound of a place. Nothing is heard before the visitor has clicked; on the way down from the map it is there already. */
export async function create(ctx) {
  const { events } = ctx,
    engine = soundEngine({ binaural: ctx.quality.detail > 1 });
  const forward = new ctx.THREE.Vector3(),
    head = new ctx.THREE.Vector3();
  let mixer = null,
    director = null,
    riding = false,
    clock = 0,
    survey = 0,
    rang = -1,
    talking = false,
    found = { people: 0 };
  engine.prepare(PLACE);
  events.on('hint', (hint) => {
    if (hint === 'carpet' || hint === 'tour') engine.prepare(CARPET);
  });

  const now = () => mixer.now();
  engine.begun.then((ready) => {
    mixer = ready;
    director = createDirector(mixer, ctx.place, { ask: engine.ask, sources: [...(ctx.local?.sounds ?? []), ...restingCamels()] });
  });
  events.on('ready', () => onFirstTouch(engine.begin));
  events.on('ride', () => {
    riding = true;
    engine.begin();
  });

  ctx.spokenTo = () => !!director?.voices.toYou();

  const aloft = () => (ctx.carpet?.state ?? 'none') !== 'none';

  /** Lighter camels that chew and breathe where they lie. */
  const restingCamels = () =>
    (ctx.place.caravan?.resting ?? []).map(({ x, z, heading }) => ({
      name: 'camelBreath',
      every: [4, 9],
      reach: 7,
      at: { x: x + Math.sin(heading) * 1.5, y: ctx.heightAt(x, z) + 1.2, z: z + Math.cos(heading) * 1.5 },
    }));

  events.on('step', (step) => {
    if (aloft()) return;
    director?.step(now(), { ...(step ?? ctx.player.position), y: step?.y ?? ctx.player.position.y });
  });
  events.on('sound at', (sound) => director?.touch(now(), sound, sound.at && thingAt(sound.at)));
  events.on('voice', ({ text, earnest = false, ...voice }) => {
    if (!director) return;
    const line = { ...voice, text: typeof text === 'string' ? text : say(text) };
    if (earnest) director.voices.speak(now(), line);
    else director.voices.say(line);
  });
  events.on('voice soon', ({ text, ...voice }) => director?.voices.expect({ ...voice, text: say(text) }));
  events.on('voice end', (who) => {
    if (who) director?.voices.hush(now(), who);
    else director?.voices.quiet(now());
  });
  events.on('ending', () => director?.arrive(now()));
  events.on('find', (find) => {
    if (!find?.again) director?.find(now());
  });
  events.on('bell', (bell) => {
    if (!director) return;
    rang = now();
    director.bell(rang, bell);
  });
  function sinkAway() {
    if (!mixer) return;
    for (const name of ['bed', 'effects', 'voices', 'music']) mixer.bus[name].gain.setTargetAtTime(0, now() + 0.2, 0.45);
    director = null;
  }
  // the page is about to be left: the place sinks away under the clouds instead of being cut off
  events.on('clouds', () => {
    mixer?.play('clouds', now(), { level: 0.2, to: 'flight' });
    sinkAway();
  });
  events.on('stopped', sinkAway); // nothing can be drawn any more, and a frozen picture should not go on talking
  // B rings the bell even if the camel does not answer
  events.on('action', (action) => {
    if (action !== 'bell' || !director) return;
    setTimeout(() => now() - rang > 0.3 && director?.bell(now(), { strength: 0.8 }), BELL_ANSWERS * 1000);
  });

  // a conversation is the captions between the hint 'talk' and the next hint; sitting down and getting up move the robe
  let sitting = false;
  events.on('hint', (hint) => {
    if (!director) return;
    if ((hint === 'sit') !== sitting) director.touch(now(), { name: 'cloth', level: 0.5 });
    // whoever gets up in the middle of a tale has heard enough of it
    if (sitting && hint !== 'sit') director.voices.quiet(now());
    sitting = hint === 'sit';
    if (talking && hint !== 'talk') director.voices.quiet(now());
    talking = hint === 'talk';
    if (talking) for (const line of partner()?.lines ?? []) director.voices.expect({ text: say(line) });
  });
  events.on('caption', (words) => {
    if (!talking || !director) return;
    if (!words?.text) {
      director.voices.quiet(now());
      return;
    }
    const person = ctx.modules.people?.people.find((p) => p.company);
    const thing = partner(),
      at = person?.eyes ?? thing?.point;
    director.voices.speak(now(), { text: words.text, person, voice: thing?.voice, at: at && { x: at.x, y: at.y, z: at.z } });
  });

  const partner = () =>
    nearest(
      [...ctx.explore.things].filter((t) => t.kind === 'talk'),
      ctx.camera.position,
      (t) => t.point,
    );
  function nearest(list, to, pointOf = (p) => p, within = Infinity) {
    let best = null,
      least = within;
    for (const item of list) {
      const p = pointOf(item),
        distance = Math.hypot(p.x - to.x, p.z - to.z);
      if (distance < least) [best, least] = [item, distance];
    }
    return best;
  }
  const thingAt = (at) => nearest(ctx.explore?.things ?? [], at, (thing) => thing.point, HERE);

  /** Lamps are real lights in the scene, and trades are known from the people who do them. */
  function lookAround(ear) {
    const spots = ctx.local?.spots ?? [],
      crowd = ctx.modules.people?.people ?? [];
    const lamps = ctx.scene.children.filter((o) => o.isPointLight && o.intensity > 0).map((o) => o.position);
    const at = (spot, y) => spot && { x: spot.x, y: (spot.y ?? 0) + y, z: spot.z };
    const player = nearest(
      crowd.filter((p) => p.clipName === 'sit_lute'),
      ear,
    );
    found = {
      people: Math.min(1, spots.filter((s) => Math.hypot(s.x - ear.x, s.z - ear.z) < 40).length / 25),
      lamp: nearest(lamps, ear),
      oven: at(
        nearest(
          spots.filter((s) => s.trade === 'bread' && s.kind !== 'buyer'),
          ear,
        ),
        0.9,
      ),
      smith: at(
        nearest(
          spots.filter((s) => s.pose === 'hammer'),
          ear,
        ),
        1.3,
      ),
      player: player && { x: player.eyes.x, y: player.eyes.y - 0.45, z: player.eyes.z },
      crowd,
    };
  }

  function state(ear) {
    const flying = aloft(),
      { player, sky } = ctx,
      bones = player.onFoot && ctx.modules.camel?.walker.sk.bones;
    return {
      ...found,
      x: ear.x,
      y: ear.y,
      z: ear.z,
      height: ear.y - (flying ? ctx.heightAt(ear.x, ear.z) : player.position.y),
      foot: !!player.onFoot && !flying,
      flying,
      touring: ctx.carpet?.state === 'touring',
      speed: Math.abs(player.speed),
      paused: riding && ctx.paused,
      time: sky.time,
      lampLevel: sky.values.lamps,
      weather: sky.weather,
      camel: bones ? bones.head.getWorldPosition(head) : null,
    };
  }

  return {
    update(dt) {
      if (!director || !ctx.player || mixer.ac.state !== 'running') return;
      const ear = ctx.camera.position;
      ctx.camera.getWorldDirection(forward);
      mixer.listen(ear, forward, now());
      if ((clock -= dt) > 0) return;
      clock = EVERY;
      if ((survey -= EVERY) <= 0) {
        survey = SURVEY;
        lookAround(ear);
      }
      director.update(now(), state(ear));
    },
  };
}
