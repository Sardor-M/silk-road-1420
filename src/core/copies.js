import { StaticDrawUsage } from 'three/webgpu';

/** Frames between two looks at the pictures. Copies of a picture that share its data have been sent by then as well. */
const PICTURES = 40;
/** Frames after which the shapes are looked through. By then the place has been built and shown. */
const SHAPES = 400;

const still = new WeakSet();
/** Marks a large picture that never changes and whose data nobody else reads. Only such pictures lose the page's copy. */
export function keepStill(texture) {
  still.add(texture);
  return texture;
}

function forgetPicture(texture) {
  const { image } = texture;
  if (!image) return;
  for (const level of texture.mipmaps) level.data = null;
  image.close?.();
  if (image.data) {
    // taking the bytes away frees them at once; the browser might not collect them for minutes
    image.data.buffer.transfer?.(0);
    image.data = null;
  } else texture.source.data = { width: image.width, height: image.height, depth: image.depth };
}

/**
 * three.js keeps every picture and shape in the page after it has been sent to the graphics card: several hundred megabytes
 * that nobody reads again. This gives them back. Positions and indices stay, since feet and the carpet feel for the ground
 * with them, and so does all that is marked as changing or has changed.
 * Returns a function to call after every frame.
 */
export function forgetCopies({ backend }) {
  const { updateTexture, updateAttribute } = backend,
    gone = new WeakSet();
  let drawn = 0,
    sent = [],
    older = [];
  /** Sending something without its data would throw in every frame from then on, and the picture would stand still. */
  function lost(thing) {
    if (gone.has(thing)) console.error('[copies] changed after its copy was given back:', thing.name || thing);
    return gone.has(thing);
  }
  backend.updateTexture = (texture, options) => {
    if (lost(texture)) return;
    updateTexture.call(backend, texture, options);
    if (still.has(texture)) sent.push(texture);
  };
  backend.updateAttribute = (attribute) => lost(attribute) || updateAttribute.call(backend, attribute);

  function forgetPictures() {
    for (const texture of older) {
      forgetPicture(texture);
      gone.add(texture);
    }
    [older, sent] = [sent, []];
  }
  function forgetShapes(scene) {
    scene.traverse(({ isMesh, isInstancedMesh, geometry }) => {
      if (!isMesh || isInstancedMesh || geometry.isInstancedBufferGeometry) return;
      const { position } = geometry.attributes;
      for (const attribute of Object.values(geometry.attributes)) {
        const same = attribute.isBufferAttribute && attribute.usage === StaticDrawUsage && attribute.version === 0;
        if (attribute === position || !same || !backend.has(attribute)) continue;
        attribute.array = new attribute.array.constructor(0);
        gone.add(attribute);
      }
    });
  }
  return (scene) => {
    drawn++;
    if (drawn % PICTURES === 0) forgetPictures();
    if (drawn === SHAPES) forgetShapes(scene);
  };
}
