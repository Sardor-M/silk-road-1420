import { reseed } from '../brush.js';
import * as inn from './inn.js';
import * as pass from './pass.js';
import * as river from './river.js';
import * as samarkand from './samarkand.js';
import * as steppe from './steppe.js';
import * as tashkent from './tashkent.js';
import './scenes.css';

const SCENES = { tashkent, river, steppe, inn, pass, samarkand };

/** Every scene is painted in this frame; the road passes through (0, 0), and the front lies a little below it. */
export const FRAME = { x: -206, y: -222, w: 412, h: 272 };

/** The parts of a scene from the back to the front, as SVG text. */
export const paintLayers = (id) =>
  SCENES[id].layers.map((draw, i) => {
    reseed(1420 + i * 97);
    return draw();
  });
export const paintScene = (id) => paintLayers(id).join('');
export const landOf = (id) => SCENES[id].land;
