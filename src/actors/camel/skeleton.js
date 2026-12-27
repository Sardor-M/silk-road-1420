import * as THREE from 'three/webgpu';

/**
 * Bones by name. Every bone is axis-aligned at rest, so a quaternion here means
 * "turned this much from the standing pose", in the camel's own axes.
 */
export class Skeleton {
  constructor(root) {
    this.bones = {};
    this.rest = {};
    this.local = {};
    this.turn = {};
    this.at = {};
    this.parent = {};
    root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
    });
    for (const [name, bone] of Object.entries(this.bones)) {
      const p = bone.parent?.isBone ? bone.parent.name : null;
      this.parent[name] = p;
      this.local[name] = bone.position.clone();
      this.rest[name] = bone.position.clone();
      if (p) this.rest[name].add(this.rest[p]);
      this.turn[name] = new THREE.Quaternion();
      this.at[name] = this.rest[name].clone();
    }
  }
  /** Works out where a bone is now (model space) from its parent. Call from the trunk outward. */
  solve(...names) {
    for (const name of names) {
      const bone = this.bones[name],
        p = this.parent[name];
      if (!p) {
        this.at[name].copy(bone.position);
        this.turn[name].copy(bone.quaternion);
        continue;
      }
      this.at[name].copy(bone.position).applyQuaternion(this.turn[p]).add(this.at[p]);
      this.turn[name].multiplyQuaternions(this.turn[p], bone.quaternion);
    }
  }
  /** Turns a bone so that it ends up with a given orientation in model space. */
  face(name, turn) {
    const p = this.parent[name];
    this.bones[name].quaternion.copy(this.turn[p]).invert().multiply(turn);
    this.solve(name);
  }
  /** Model-space position of a point given by its rest position, carried by a bone. */
  carry(name, restPoint, out) {
    return out.copy(restPoint).sub(this.rest[name]).applyQuaternion(this.turn[name]).add(this.at[name]);
  }
}
