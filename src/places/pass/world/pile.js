/** Numbers of a mesh that is still growing. A plain list of the same numbers takes more than twice the memory. */
export class Pile {
  constructor(Type = Float32Array) {
    this.data = new Type(4096);
    this.length = 0;
  }
  push(...values) {
    if (this.length + values.length > this.data.length) {
      const old = this.data;
      this.data = new old.constructor(old.length * 2);
      this.data.set(old);
    }
    for (let i = 0; i < values.length; i++) this.data[this.length++] = values[i];
  }
  /** The numbers in an array of just their size. */
  done() {
    return this.data.slice(0, this.length);
  }
}
