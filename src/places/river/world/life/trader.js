import * as THREE from 'three/webgpu';
import { getLanguage } from '../../../../ui/text.js';
import { lathe, tube } from '../../../../world/bazaar/kit/shapes.js';
import { createWorkshop } from '../making/workshop.js';
import { LOOSE_PILE } from '../landing/index.js';

/** Metres from which a visitor is enough to make him fuss with his load, and the bale give up. */
const NEAR = 7.5;
const R = 0.27,
  LONG = 0.84,
  TOP = 0.86,
  SECONDS = 5.2;
/** Where it comes to rest, with one side in the river. */
const END = { x: -172.9, z: -75.2 };
export const CRY = {
  title: { en: 'The trader', uz: 'Savdogar' },
  text: { en: 'My cotton! Stop it! Somebody stop it!', uz: 'Paxtam! Toʻxtating! Kimdir toʻxtatsin!' },
};

/** A long roll of cotton sewn into sacking, lying along z. */
function cotton(materials) {
  const shop = createWorkshop(() => 0, 'cotton'),
    k = shop.kit(0, 0).within(0, 0, -LONG / 2, [Math.PI / 2, 0, 0]);
  const swell = [
    [0, 0.01],
    [0.55, 0],
    [0.9, 0.05],
    [1, 0.16],
    [1.03, 0.5],
    [0.99, 0.84],
    [0.9, 0.95],
    [0.5, 1],
    [0, 0.99],
  ];
  k.solid(
    lathe(
      swell.map(([r, h]) => [r * R, h * LONG]),
      36,
      { wobble: 0.05, seed: 4 },
    ),
    { layer: 'sack', tint: 0xf0e8d8 },
  );
  const twine = { layer: 'wicker', tint: 0xb89a6c };
  for (const h of [0.2, 0.42, 0.64, 0.86]) {
    const loop = Array.from({ length: 33 }, (_, i) => (i / 32) * Math.PI * 2);
    k.solid(
      tube(
        loop.map((a) => [Math.cos(a) * R * 1.035, h * LONG, Math.sin(a) * R * 1.035]),
        0.011,
        6,
      ),
      twine,
    );
  }
  const object = new THREE.Group();
  object.add(...shop.meshes(materials));
  object.name = 'cotton bale';
  return object;
}

/** The bale on top of the trader's pile: it slips off when somebody comes near, and rolls into the river. */
export function createTrader(ctx, materials, heightAt, water) {
  const object = cotton(materials),
    pile = LOOSE_PILE,
    ground = heightAt(pile.x, pile.z);
  const start = new THREE.Vector3(pile.x, ground + TOP + R, pile.z),
    way = new THREE.Vector3(END.x - pile.x, 0, END.z - pile.z);
  const long = way.length(),
    heading = Math.atan2(way.x, way.z),
    turn = new THREE.Quaternion(),
    axis = new THREE.Vector3(1, 0, 0);
  // it rolls across its length
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  const along = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  let clock = -1,
    splashed = false,
    lifted = 0;

  function place(k) {
    const run = long * k,
      x = pile.x + (way.x / long) * run,
      z = pile.z + (way.z / long) * run;
    const floor = Math.max(heightAt(x, z), -0.09) + R,
      drop = Math.max(0, start.y - 4.9 * Math.max(0, run - 0.55) ** 2 * 0.55);
    object.position.set(x, Math.max(floor, drop) + lifted, z);
    object.quaternion
      .copy(facing)
      .multiply(turn.setFromAxisAngle(axis, run / R))
      .multiply(along);
  }
  place(0);

  function begin() {
    if (clock >= 0) return;
    clock = 0;
    const crowd = ctx.modules.people,
      trader = crowd?.find?.('trader'),
      language = getLanguage();
    if (trader) crowd.talk(trader, { seconds: 4 });
    ctx.events.emit('caption', { title: CRY.title[language], text: CRY.text[language] });
    ctx.events.emit('voice', {
      text: CRY.text,
      person: trader ?? undefined,
      at: { x: pile.x, y: ground + 1.6, z: pile.z },
      voice: 'man',
      heat: 1,
      level: 0.3,
    });
    ctx.events.emit('sound at', { name: 'creak', at: object.position.clone() });
  }

  return {
    object,
    begin,
    get rests() {
      return clock > SECONDS;
    },
    /** Raises it by some metres, as long as somebody holds it. */
    lift(by) {
      lifted = by;
      place(clock < 0 ? 0 : 1);
    },
    update(dt) {
      const p = ctx.player?.position;
      if (!p || ctx.paused) return;
      const busy = ctx.explore?.mode === 'busy';
      if (clock < 0 && !busy && Math.hypot(p.x - pile.x, p.y - ground, p.z - pile.z) < NEAR) begin();
      if (clock < 0 || clock > SECONDS) return;
      clock += dt;
      const t = Math.min(1, clock / SECONDS);
      place(t * t * (2.2 - 1.2 * t));
      if (t > 0.86 && !splashed) {
        splashed = true;
        ctx.events.emit('sound at', { name: 'splash', at: object.position.clone() });
        for (const off of [-0.4, 0, 0.4]) water.ring(object.position.x, object.position.z + off, 1.2);
      }
      if (clock > SECONDS && !busy) ctx.events.emit('caption', null);
    },
  };
}
