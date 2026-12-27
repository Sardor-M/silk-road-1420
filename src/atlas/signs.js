import * as THREE from 'three/webgpu';
import { SPOTS } from './areas.js';
import { RADIUS, toLocal } from './earth.js';
import { smooth } from './flights.js';
import { createYear, drawDot, drawGlow, drawStar, ringPaint, stemPaint, writeText } from './overlay.js';

const IDS = Object.keys(SPOTS);
const mix = (a, b, k) => a + (b - a) * k,
  soften = (rate, dt) => 1 - Math.exp(-rate * dt);
/** On which side of its star a name stands, so that neighbours do not collide. */
const SIDE = { tashkent: 1, river: 1, steppe: 1, inn: 1, pass: -1, samarkand: -1 };
/** Kilometres of distance from which towns are shown, large ones first. From far away only those of the country itself are. */
const OURS_FROM = [Infinity, Infinity, 520],
  ABROAD_FROM = [1150, 700, 520];
/** The two cities that keep their names when the whole country is in view. */
const GREAT = ['tashkent', 'samarkand'];

/** Everything that is written on the map: the places with their stars, today's towns and the year. */
export function createSigns({ overlay, clock, view, heightAt, land, cities, ratio }) {
  const dot = drawDot(ratio),
    star = drawStar(ratio),
    glow = drawGlow(),
    year = createYear(overlay, Math.min(ratio, 2));
  const places = Object.fromEntries(
    IDS.map((id) => [
      id,
      {
        ring: overlay.flat(ringPaint(clock), 9),
        stem: overlay.flat(stemPaint, 10),
        glow: overlay.picture(glow, 11),
        star: overlay.picture(star, 12),
        name: null,
        lift: 0,
        painted: 0,
        strength: 0,
        ground: new THREE.Vector3(),
        top: new THREE.Vector3(),
      },
    ]),
  );
  const towns = cities.map((city) => ({
    ...city,
    point: new THREE.Vector3(...toLocal(...city.at, heightAt(...city.at) / 1000)),
    pin: overlay.picture(dot, 11),
    name: null,
    strength: 0,
  }));

  function label(old, words, style, order) {
    old?.quad.mesh.removeFromParent();
    old?.made.map.dispose();
    const made = writeText(words, { ratio, ...style });
    return { made, quad: overlay.picture(made.map, order) };
  }
  function write(language, names) {
    const size = view.size.width < 700 ? 21 : 25;
    for (const id of IDS) places[id].name = label(places[id].name, names[id], { size }, 13);
    for (const town of towns) {
      const style = { size: town.rank === 1 ? 18 : 16, colour: town.abroad ? '#ccd6e4' : '#eef2ec', halo: 'rgba(12,20,40,0.9)' };
      town.name = label(town.name, town[language], style, 11);
    }
  }

  const sight = new THREE.Vector3(),
    outward = new THREE.Vector3();
  /** Not behind the curve of the Earth. */
  const facing = (point) => {
    sight.copy(point).sub(view.camera.position);
    outward.copy(point).y += RADIUS;
    return sight.dot(outward) < 0;
  };
  const apart = (a, b) => a[0] > b[2] || a[2] < b[0] || a[1] > b[3] || a[3] < b[1];

  /** Draws one place and returns where the page has to put its button, or null. */
  function drawPlace(id, dt, { free, flying, hovered, settled, high, far }, taken) {
    const p = places[id],
      { lon, lat } = SPOTS[id],
      ground = (heightAt(lon, lat) / 1000) * land.relief.value;
    // the others step back a little for a place that is pointed at, and altogether for one that is settled on
    const beside = settled && settled !== id ? 0 : hovered && hovered !== id ? 0.6 : 1;
    const wanted = free ? beside : flying === id ? smooth(60, 190, high) : 0;
    p.lift = mix(p.lift, hovered === id && free ? 1 : 0, soften(9, dt));
    p.strength = mix(p.strength, wanted, soften(free && !hovered ? 3 : 7, dt));
    // where the visitor settles, the painted scene takes the part of the sign
    p.painted = mix(p.painted, settled === id ? 1 : 0, soften(9, dt));
    p.ground.fromArray(toLocal(lon, lat, ground));
    p.top.fromArray(toLocal(lon, lat, ground + high * 0.034));

    const foot = view.project(p.ground),
      head = view.project(p.top),
      { made, quad } = p.name;
    const seen = facing(p.ground) ? p.strength : 0,
      small = mix(1, GREAT.includes(id) ? 0.76 : 0.46, far);
    const size = mix(38 * small, 48, p.lift),
      ring = 74 * small + p.lift * 26;
    const clear = seen * (1 - p.painted),
      reach = size / 2 + made.width + 6,
      tip = head.x + SIDE[id] * reach;
    const side = tip < 0 || tip > view.size.width ? -SIDE[id] : SIDE[id];
    const middle = head.x + side * (size / 2 + made.width / 2 - 5);
    p.ring.show(foot.x, foot.y, ring, ring * Math.sin((view.now.tilt * Math.PI) / 180), clear * mix(0.8, 1, p.lift));
    p.stem.show((foot.x + head.x) / 2, (foot.y + head.y) / 2, 1.3, Math.abs(foot.y - head.y), clear);
    p.glow.show(head.x, head.y, size * 2.3, size * 2.3, clear * p.lift);
    p.star.show(head.x, head.y, size, size, clear);
    quad.show(middle, head.y, made.width, made.height, clear * (GREAT.includes(id) ? 1 : Math.max(p.lift, 1 - far)));

    const named = GREAT.includes(id) || far < 0.5,
      half = size / 2,
      end = head.x + (named ? side * reach : 0);
    taken.push([Math.min(head.x - half, end), head.y - half, Math.max(head.x + half, end), Math.max(foot.y, head.y + half)]);
    if (!free || seen < 0.3) return null;
    return [head.x, head.y, foot.y - head.y, side, named ? made.width : 0, size].map((v) => Math.round(v * 10) / 10);
  }

  function drawTown(town, dt, { free, flying, settled, high, today }, taken) {
    const at = view.project(town.point),
      { made, quad } = town.name,
      middle = at.x + (town.side ?? 1) * (made.width / 2 + 2);
    const box = [middle - made.width / 2 - 6, at.y - made.height * 0.36, middle + made.width / 2 + 6, at.y + made.height * 0.36];
    const from = (town.abroad ? ABROAD_FROM : OURS_FROM)[town.rank - 1];
    const whole = box[0] > 0 && box[2] < view.size.width;
    const shown = (flying || (free && !settled)) && high < from && whole && facing(town.point) && taken.every((other) => apart(box, other));
    if (shown) taken.push(box);
    town.strength = mix(town.strength, shown ? today * smooth(28, 80, high) : 0, soften(5, dt));
    town.pin.show(at.x, at.y, 9, 9, town.strength);
    quad.show(middle, at.y - 1, made.width, made.height, town.strength * 0.95);
  }

  return {
    write,
    /** scene: { free, flying, hovered, settled, high, far, today }. Returns the spots of the six places on the screen. */
    draw(dt, scene) {
      const taken = [],
        spots = Object.fromEntries(IDS.map((id) => [id, drawPlace(id, dt, scene, taken)]));
      for (const town of towns) drawTown(town, dt, scene, taken);
      return spots;
    },
    drawYear(value, strength) {
      const { width, height } = view.size;
      year.show(value, width / 2, height * (width < height ? 0.3 : 0.27), Math.min(1.25, width / 640), strength);
    },
    /** Makes everything a little visible, so that all shaders are built before the first look. */
    warm() {
      for (const p of Object.values(places)) {
        for (const quad of [p.ring, p.stem, p.glow, p.star, p.name.quad]) quad.show(10, 10, 4, 4, 0.01);
      }
      for (const town of towns) for (const quad of [town.name.quad, town.pin]) quad.show(10, 10, 4, 4, 0.01);
      year.show(2026, 0, 0, 0.1, 0.01);
    },
  };
}
