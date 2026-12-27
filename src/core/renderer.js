import * as THREE from 'three/webgpu';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';
import ClusteredLightsNode from 'three/addons/tsl/lighting/ClusteredLightsNode.js';
import { biasTextures } from './picture/detail.js';
import { trackVertexMotion } from './picture/motion.js';

/** WebGPU promises only 16 pictures for each material. Most graphics chips allow more, but only when asked. */
const LIMITS = ['maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage'];

async function askForLimits(powerPreference) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference, featureLevel: 'compatibility' }).catch(() => null);
  if (!adapter) return { limits: {}, gpu: null };
  return { limits: Object.fromEntries(LIMITS.map((name) => [name, adapter.limits[name]])), gpu: adapter.info };
}

const HEADROOM = 1.5; // what three.js adds to the first size by itself

/**
 * The list of lights is sized for the first picture, which is softer than the later ones. Outgrowing it builds every
 * material again, a stop of a quarter second, so the first list already has room for the full picture.
 */
function reserveLights(renderer) {
  const { _create: create } = ClusteredLightsNode.prototype,
    size = new THREE.Vector2();
  ClusteredLightsNode.prototype._create = function reserve(count) {
    renderer.getDrawingBufferSize(size);
    const full = Math.ceil(size.x / this.tileSize) * Math.ceil(size.y / this.tileSize) * this.zSlices;
    // small pictures such as reflections keep their small lists
    const first = this._compute === null && count > full / 5;
    return create.call(this, first ? Math.max(count, Math.ceil((full * 1.06) / HEADROOM)) : count);
  };
}

/**
 * Shadow maps and contact shade are drawn in the middle of whichever pass needs them first, with the shader context of that
 * pass. It is part of the key of every pipeline, so they would be built again each time another pass comes first.
 */
function keepPipelines(renderer) {
  const { render, contextNode: plain } = renderer;
  let insideScene = false;
  renderer.render = function (scene, camera) {
    const { contextNode } = this,
      outer = insideScene;
    if (outer) this.contextNode = plain;
    insideScene = scene.isScene === true;
    try {
      return render.call(this, scene, camera);
    } finally {
      insideScene = outer;
      this.contextNode = contextNode;
    }
  };
}

/**
 * three.js sends an attribute marked as dynamic to the graphics chip in every render call, changed or not: for the reeds that
 * is several megabytes a frame. Whoever writes to an attribute sets `needsUpdate`, so its version tells whether to send it.
 */
function sendChangesOnly({ backend }) {
  const { updateAttribute } = backend,
    sent = new WeakMap();
  backend.updateAttribute = (attribute) => {
    if (sent.get(attribute) === attribute.version) return;
    sent.set(attribute, attribute.version);
    updateAttribute.call(backend, attribute);
  };
}

/**
 * WebGPU first; three.js falls back to WebGL 2 by itself. `onStopped` hears when the graphics chip is taken away (driver reset,
 * sleep, a phone short of memory): nothing can be drawn after that. Destroying the device on purpose does not count.
 */
export async function createRenderer(canvas, { webgl = false, onStopped = () => {} } = {}) {
  const powerPreference = 'high-performance';
  const { limits: requiredLimits, gpu } = webgl ? { limits: {}, gpu: null } : await askForLimits(powerPreference);
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: webgl, powerPreference, requiredLimits });
  const { onDeviceLost } = renderer;
  renderer.onDeviceLost = (info) => {
    onDeviceLost.call(renderer, info);
    onStopped();
  };
  await renderer.init();
  keepPipelines(renderer);
  sendChangesOnly(renderer);
  const isWebGPU = renderer.backend.isWebGPUBackend === true;
  if (isWebGPU) {
    renderer.lighting = new ClusteredLighting(256, 32, 24, 48);
    reserveLights(renderer);
    trackVertexMotion();
    biasTextures();
  }
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return { renderer, isWebGPU, gpu };
}
