import * as THREE from 'three/webgpu';

/**
 * The picture is drawn in two passes: first depth, normals and motion, then light on top of the same depth buffer. The
 * second pass is the only one that keeps the depth it finds.
 */
const keepsDepth = (renderer) => renderer.autoClearDepth === false;

/** True while the shader of the light pass is built: what the first pass cut away needs no cutting again. */
const isLightPass = (builder) => keepsDepth(builder.renderer);

/**
 * For meshes with cut-out textures. In the light pass only the pixels that won the depth pass are shaded, once each,
 * however many leaves or hairs lie over each other.
 */
export function lightOnce(mesh) {
  mesh.onBeforeRender = (renderer, scene, camera, geometry, material) => {
    material.depthFunc = keepsDepth(renderer) ? THREE.EqualDepth : THREE.LessEqualDepth;
  };
  return mesh;
}

/** Leaves the cut-out test out of the light pass, which lets the graphics chip reject hidden pixels early. */
export const cutOnce = (Material) =>
  class extends Material {
    setupDiffuseColor(builder) {
      const { maskNode } = this;
      if (isLightPass(builder)) this.maskNode = null;
      super.setupDiffuseColor(builder);
      this.maskNode = maskNode;
    }
  };
