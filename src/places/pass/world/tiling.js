import { dFdx, dFdy, float, frameId, interleavedGradientNoise, max, rotate, screenCoordinate, texture, vec2, vec3 } from 'three/tsl';
import { mipBias } from '../../../core/picture/detail.js';

/** Turns the stored slopes back into real ones. */
export const slopeOf = (stored) => {
  const s = stored.mul(2).sub(1);
  return s.div(max(s.mul(s).oneMinus(), 0.02).sqrt());
};

/**
 * A number from 0 to 1 for each dot of the picture, another one every frame. Where two materials meet, each dot takes
 * one of them by this number instead of reading and mixing both; the gathered frames turn the grain into a soft change.
 */
export const dice = (temporal) => interleavedGradientNoise(screenCoordinate.xy.add(temporal ? float(frameId.mod(16)).mul(5.588) : 0));

/** A place on a picture with its steps to the neighbouring dots, so that it can be read inside branches. */
export function spotOn(metres) {
  const keen = mipBias.exp2();
  return { at: metres, dx: dFdx(metres).mul(keen).toVar(), dy: dFdy(metres).mul(keen).toVar() };
}

/** Reads one layer of a set of tiles: colour, height from -0.5 to 0.5, and slope along the picture's own axes. */
export function readTile({ color, slope }, layer, spot, size, { shift = vec2(0), angle = 0 } = {}) {
  const lay = (v) => (angle ? rotate(v, float(angle)) : v).div(size);
  const read = (map) => texture(map, lay(spot.at).add(shift)).depth(layer).grad(lay(spot.dx), lay(spot.dy));
  const paint = read(color).toVar(),
    lean = slopeOf(read(slope).rg);
  return { color: paint.rgb, height: paint.a.sub(0.5), slope: angle ? rotate(lean, float(-angle)) : lean };
}

/** Bends a normal by the slopes of a surface, given in world directions. */
export const bend = (normal, slope) => normal.sub(slope.sub(normal.mul(slope.dot(normal)))).normalize();
export const flatSlope = (s) => vec3(s.x, 0, s.y);
