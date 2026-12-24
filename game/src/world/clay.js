// Modelling clay: builds one coloured mesh out of simple shapes. Every model in the game, from the
// giants to the garden fences, is pressed out of this in code; there are no model files.
import * as THREE from '../../vendor/three.module.min.js';

const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();
const vertex = new THREE.Vector3();
const facing = new THREE.Vector3();
const tint = new THREE.Color();
const second = new THREE.Color();

export class Clay {
  positions = [];
  normals = [];
  colours = [];

  /** `fine` is how many segments go round a ball: high for giants, low for things planted by the hundred. */
  constructor(fine = 24) { this.fine = fine; }

  /** Press in `shape` at a place, turned and stretched. `paint` is a colour or (x, y, z) => colour in the shape's own space. */
  press(shape, paint, { at = [0, 0, 0], turned = [0, 0, 0], size = [1, 1, 1] } = {}) {
    const flat = shape.index === null ? shape : shape.toNonIndexed();
    matrix.compose(vertex.set(...at), turn.setFromEuler(euler.set(...turned)), facing.set(...size));
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const position = flat.attributes.position;
    const normal = flat.attributes.normal;
    if (typeof paint !== 'function') tint.set(paint);
    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i);
      if (typeof paint === 'function') tint.set(paint(vertex.x, vertex.y, vertex.z));
      vertex.applyMatrix4(matrix);
      facing.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.positions.push(vertex.x, vertex.y, vertex.z);
      this.normals.push(facing.x, facing.y, facing.z);
      this.colours.push(tint.r, tint.g, tint.b);
    }
    return this;
  }

  ball(x, y, z, rx, ry, rz, paint, turned) {
    return this.press(new THREE.SphereGeometry(1, this.fine, Math.round(this.fine * 0.66)), paint, { at: [x, y, z], size: [rx, ry, rz], turned });
  }

  box(x, y, z, w, h, d, paint, turned) {
    return this.press(new THREE.BoxGeometry(1, 1, 1), paint, { at: [x, y, z], size: [w, h, d], turned });
  }

  /** A drum or cone standing at (x, y, z), `bottom` and `top` its radii. */
  drum(x, y, z, bottom, top, height, paint, turned, sides = 20) {
    return this.press(new THREE.CylinderGeometry(top, bottom, height, sides), paint, { at: [x, y, z], turned });
  }

  /** A turned shape: [radius, height] pairs from the bottom up, painted by height. */
  lathe(profile, paint, at = [0, 0, 0], size = [1, 1, 1], sides = 36) {
    const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
    return this.press(new THREE.LatheGeometry(points, sides), paint, { at, size });
  }

  ring(x, y, z, radius, thickness, paint, turned, arc = Math.PI * 2) {
    return this.press(new THREE.TorusGeometry(radius, thickness, 8, this.fine + 6, arc), paint, { at: [x, y, z], turned });
  }

  /** A soft-edged slab cut from an outline of [x, y] points, `depth` thick about z. */
  slab(outline, depth, paint, at = [0, 0, 0], turned) {
    const shape = new THREE.Shape();
    shape.moveTo(...outline[0]);
    shape.splineThru(outline.slice(1).concat([outline[0]]).map((p) => new THREE.Vector2(...p)));
    const cut = new THREE.ExtrudeGeometry(shape, { depth: depth * 0.6, bevelEnabled: true, bevelThickness: depth * 0.2, bevelSize: depth * 0.14, bevelSegments: 3, curveSegments: 6 });
    cut.translate(0, 0, -depth * 0.3);
    return this.press(cut, paint, { at, turned });
  }

  geometry() {
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    made.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    return made;
  }
}

/** Blend two colours; for painting a shape by height. */
export const blend = (from, to, amount) => tint.set(from).lerp(second.set(to), Math.min(1, Math.max(0, amount))).getHex();

/** Horizontal bands of colour, each `width` tall. */
export const bands = (colours, width) => (x, y) => colours[((Math.floor(y / width) % colours.length) + colours.length) % colours.length];

/** Normals averaged where points meet, so an outline shell does not split at hard edges. */
export function smoothedNormals(geometry) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const sums = new Map();
  const keyOf = (i) => `${Math.round(position.getX(i) * 20)},${Math.round(position.getY(i) * 20)},${Math.round(position.getZ(i) * 20)}`;
  for (let i = 0; i < position.count; i += 1) {
    const key = keyOf(i);
    const sum = sums.get(key) ?? [0, 0, 0];
    sum[0] += normal.getX(i);
    sum[1] += normal.getY(i);
    sum[2] += normal.getZ(i);
    sums.set(key, sum);
  }
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const [x, y, z] = sums.get(keyOf(i));
    const length = Math.hypot(x, y, z) || 1;
    out.set([x / length, y / length, z / length], i * 3);
  }
  return new THREE.BufferAttribute(out, 3);
}
