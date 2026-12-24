// Everything standing or lying on the islands: the terraced ground, trees, cottages, grass, rocks,
// lantern bowls and the candle folk who gather round them.
import * as THREE from '../../vendor/three.module.min.js';
import { COURT_RADIUS, ISLANDS, bowlOf, groundHeight, pathDistance, shoreRadius } from './archipelago.js';
import { Clay, blend } from './clay.js';
import { createRandom, smoothstep, valueNoise } from './noise.js';
import { paint } from './paint.js';

const GRID = 132;

function groundMesh(island, material) {
  const half = island.radius * 1.42;
  const row = GRID + 1;
  const positions = new Float32Array(row * row * 3);
  const colours = new Float32Array(row * row * 3);
  const c = Object.fromEntries(Object.entries(island.colours).map(([name, hex]) => [name, new THREE.Color(hex)]));
  const path = new THREE.Color('#ffe9bf').lerp(c.sand, 0.35);
  const colour = new THREE.Color();
  for (let j = 0; j < row; j += 1) for (let i = 0; i < row; i += 1) {
    const x = island.x + (i / GRID - 0.5) * 2 * half;
    const z = island.z + (j / GRID - 0.5) * 2 * half;
    const y = groundHeight(x, z);
    const slope = Math.hypot(groundHeight(x + 1, z) - groundHeight(x - 1, z), groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;
    const at = (j * row + i) * 3;
    positions.set([x, y, z], at);
    colour.copy(c.ground).lerp(c.high, smoothstep(9, 24, y) * 0.85 + (valueNoise(x * 0.09, z * 0.09) - 0.5) * 0.35);
    colour.lerp(c.sand, 1 - smoothstep(2.2, 4.4, y + (valueNoise(x * 0.1, z * 0.1) - 0.5) * 1.6));
    colour.lerp(c.cliff, smoothstep(0.62, 1.05, slope) * smoothstep(1.5, 4, y));
    if (y > 0.4) colour.lerp(path, 1 - smoothstep(2.6, 4.2, pathDistance(island, x, z)));
    const fromMiddle = Math.hypot(x - island.x, z - island.z);
    if (fromMiddle < COURT_RADIUS + 1) colour.copy(c.sand).lerp(c.cliff, Math.floor(fromMiddle / 9) % 2 ? 0.32 : 0.1);
    colour.toArray(colours, at);
  }
  const index = [];
  for (let j = 0; j < GRID; j += 1) for (let i = 0; i < GRID; i += 1) {
    const a = j * row + i;
    if (Math.max(positions[a * 3 + 1], positions[(a + row + 1) * 3 + 1], positions[(a + 1) * 3 + 1], positions[(a + row) * 3 + 1]) < -7) continue;
    index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

const TRUNK = '#7a4b38';
const light = (hex, amount) => blend(hex, '#fff3b0', amount);
const trees = {
  ball: (c, leaf) => c.drum(0, 2, 0, 0.55, 0.4, 4, TRUNK, undefined, 7).ball(0, 6.3, 0, 3.2, 3, 3.2, (x, y) => light(leaf, y * 0.22 + 0.1)).ball(1.7, 5, 0.9, 1.9, 1.7, 1.9, leaf).ball(-1.6, 5.3, -0.8, 1.8, 1.6, 1.8, leaf),
  pine: (c, leaf) => c.drum(0, 1.2, 0, 0.5, 0.4, 2.6, TRUNK, undefined, 7).drum(0, 4, 0, 3, 0.8, 3.6, leaf, undefined, 9).drum(0, 6.6, 0, 2.4, 0.5, 3.2, light(leaf, 0.14), undefined, 9).drum(0, 9.2, 0, 1.7, 0.02, 3.4, light(leaf, 0.28), undefined, 9),
  cypress: (c, leaf) => c.drum(0, 0.8, 0, 0.4, 0.4, 1.8, TRUNK, undefined, 7).ball(0, 5.6, 0, 1.45, 5, 1.45, (x, y) => light(leaf, y * 0.2 + 0.1)),
  palm(c, leaf) {
    for (let i = 0; i < 6; i += 1) c.drum(i * i * 0.06, 0.8 + i * 1.35, 0, 0.5 - i * 0.03, 0.36, 1.5, i % 2 ? TRUNK : '#935f43', [0, 0, -0.08 * i], 7);
    for (let i = 0; i < 7; i += 1) c.ball(1.6 + Math.cos(i * 0.9) * 2.3, 8.3, Math.sin(i * 0.9) * 2.3, 2.6, 0.22, 0.75, i % 2 ? leaf : light(leaf, 0.2), [0, -i * 0.9, -0.38]);
    return c.ball(1.7, 7.9, 0.4, 0.5, 0.5, 0.5, '#c4663a');
  },
  toadstool: (c, leaf) => c.drum(0, 2.2, 0, 0.9, 0.65, 4.6, '#fff0dc', undefined, 9).press(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), leaf, { at: [0, 4.2, 0], size: [3.2, 2.5, 3.2] }).ball(1.6, 5.9, 1.2, 0.6, 0.4, 0.6, '#fff7ea').ball(-1.5, 6, -0.9, 0.7, 0.4, 0.7, '#fff7ea').ball(-0.6, 6, 1.7, 0.5, 0.4, 0.5, '#fff7ea'),
  blossom: (c, leaf) => c.drum(0, 2, 0, 0.6, 0.35, 4.4, '#5d3b4a', [0, 0, 0.1], 7).ball(-0.3, 6.6, 0, 3.4, 2, 3.2, (x, y) => blend(leaf, '#fff4f4', y * 0.35 + 0.25)).ball(2, 5.3, 1.1, 1.9, 1.2, 1.9, blend(leaf, '#fff4f4', 0.25)).ball(-2.2, 5.4, -0.8, 1.8, 1.1, 1.8, leaf),
};

function cottage(roof) {
  const c = new Clay();
  c.box(0, 1.9, 0, 5, 3.8, 4.2, '#fff2d8').box(0, 0.3, 0, 5.4, 0.7, 4.6, '#a98a74');
  c.press(new THREE.CylinderGeometry(0.01, 3.95, 3.2, 4, 1).rotateY(Math.PI / 4), roof, { at: [0, 5.3, 0], size: [1.12, 1, 0.98] });
  c.box(1.5, 6, 0.6, 0.8, 2.6, 0.8, '#a98a74').box(-1.1, 1.3, 2.12, 1.2, 2.4, 0.2, blend(roof, '#2b2145', 0.35));
  return c.geometry();
}
const cottageGlow = () => new Clay().box(1.1, 2.2, 2.14, 1.2, 1.2, 0.12, '#ffd36a').box(2.54, 2.2, 0, 0.12, 1.2, 1.2, '#ffd36a').box(-2.54, 2.2, 0.2, 0.12, 1.2, 1.2, '#ffd36a').geometry();

function candleFolk() {
  const c = new Clay(8);
  c.lathe([[0, 0], [0.62, 0], [0.55, 0.3], [0.45, 1.5], [0.4, 1.75], [0, 1.8]], (x, y) => blend('#f7c9a8', '#fff6e2', y / 1.7), [0, 0, 0], [1, 1, 1], 12);
  return c.ball(-0.16, 1.25, 0.42, 0.07, 0.1, 0.05, '#2b2145').ball(0.16, 1.25, 0.42, 0.07, 0.1, 0.05, '#2b2145').ball(0, 2.05, 0, 0.17, 0.3, 0.17, '#ffb23c').geometry();
}

function lanternBowl() {
  const c = new Clay();
  c.lathe([[0, 0], [2.6, 0], [2.7, 0.5], [1.3, 1], [0.9, 2.6], [1.4, 3.2], [2.9, 4.1], [3, 4.6], [2.4, 4.5], [0, 3.7]], (x, y) => (y > 3.9 ? '#f0b63c' : '#7f719c'), [0, 0, 0], [1, 1, 1], 20);
  return c.geometry();
}

function place(geometry, material, spots, parent, casts) {
  if (spots.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach(({ x, y, z, turn = 0, size = 1 }, i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
  return mesh;
}

export function buildIslands() {
  const group = new THREE.Group();
  const random = createRandom(4242);
  const ground = paint({ toon: false });
  const standing = paint();
  const swaying = paint({ sway: 0.012 });
  const glowing = paint({ glow: 1.7 });
  const softly = paint({ glow: 0.22 });
  const flames = [];
  const folkShape = candleFolk();
  const bowlShape = lanternBowl();
  const glowShape = cottageGlow();
  const rock = new Clay().press(new THREE.IcosahedronGeometry(1, 0), '#ffffff', { size: [1.3, 0.9, 1] }).geometry();
  const tuft = new Clay().drum(0, 0.6, 0, 0.13, 0.01, 1.3, '#ffffff', [0.1, 0, 0.1], 4).drum(0.25, 0.45, 0.1, 0.12, 0.01, 1, '#ffffff', [0, 0, -0.35], 4).drum(-0.22, 0.45, -0.1, 0.12, 0.01, 1, '#ffffff', [0.2, 0, 0.4], 4).geometry();
  const flowerShape = new Clay(6).drum(0, 0.35, 0, 0.05, 0.05, 0.7, '#4d9a4a', undefined, 4).ball(0, 0.8, 0, 0.3, 0.2, 0.3, '#ffffff').ball(0, 0.92, 0, 0.13, 0.13, 0.13, '#ffd34d').geometry();
  const tinted = (hex, extra) => paint({ color: hex, ...extra });
  const steep = (x, z) => Math.abs(groundHeight(x + 1.5, z) - groundHeight(x - 1.5, z)) + Math.abs(groundHeight(x, z + 1.5) - groundHeight(x, z - 1.5));

  for (const island of ISLANDS) {
    group.add(groundMesh(island, ground));
    const spots = { tree: [], cottage: [], rock: [], tuft: [], flower: [], folk: [] };
    const taken = [];
    const scatter = (list, count, { apart = 0, low = 3.5, high = 40, path = 5, size = [0.8, 1.3], flat = 1.6, clump = 0 }) => {
      for (let tries = 0, put = 0; put < count && tries < count * 14; tries += 1) {
        const angle = random() * Math.PI * 2;
        const distance = COURT_RADIUS + 14 + random() * (shoreRadius(island, angle) - COURT_RADIUS - 17);
        const x = island.x + Math.cos(angle) * distance;
        const z = island.z + Math.sin(angle) * distance;
        const y = groundHeight(x, z);
        if (y < low || y > high || pathDistance(island, x, z) < path || steep(x, z) > flat) continue;
        if (clump > 0 && valueNoise(x * 0.035 + 7, z * 0.035) < clump) continue;
        if (apart > 0 && taken.some((t) => Math.hypot(t.x - x, t.z - z) < apart + t.room)) continue;
        if (apart > 0) taken.push({ x, z, room: apart });
        list.push({ x, y: y - 0.1, z, turn: random() * Math.PI * 2, size: size[0] + random() * (size[1] - size[0]) });
        put += 1;
      }
    };
    scatter(spots.cottage, 8, { apart: 5, path: 6, flat: 1.1, low: 4, size: [1.05, 1.4] });
    scatter(spots.tree, 90, { apart: 2.1, size: [0.8, 1.75], clump: 0.42 });
    scatter(spots.rock, 34, { path: 4, flat: 9, low: 0.6, size: [0.6, 2.4] });
    scatter(spots.tuft, 420, { path: 3.8, size: [0.7, 1.5] });
    scatter(spots.flower, 170, { path: 3.6, size: [0.8, 1.5], clump: 0.5 });
    const bowl = bowlOf(island);
    for (let i = 0; i < 7; i += 1) {
      const a = i < 4 ? i * 0.24 - 0.1 : Math.PI + 0.1 - (i - 4) * 0.3;
      spots.folk.push({ x: bowl.x + Math.cos(a) * 8.5, y: groundHeight(bowl.x + Math.cos(a) * 8.5, bowl.z + Math.sin(a) * 8.5), z: bowl.z + Math.sin(a) * 8.5, turn: Math.PI / 2 - a + Math.PI, size: 0.8 + random() * 0.5 });
    }
    const leaf = island.colours.leaf;
    place(trees[island.tree](new Clay(10), leaf).geometry(), swaying, spots.tree, group, true);
    place(cottage(island.colours.roof), standing, spots.cottage, group, true);
    place(glowShape, glowing, spots.cottage, group, false);
    place(rock, tinted(blend(island.colours.cliff, '#ffffff', 0.15)), spots.rock, group, true);
    place(tuft, tinted(blend(leaf, island.colours.high, 0.45), { sway: 0.12 }), spots.tuft, group, false);
    place(flowerShape, tinted(blend(island.colours.roof, '#ffffff', 0.3)), spots.flower, group, false);
    place(folkShape, softly, spots.folk, group, true);
    place(bowlShape, standing, [{ x: bowl.x, y: bowl.y, z: bowl.z }], group, true);
    const flame = new THREE.Mesh(new Clay().lathe([[0, 0], [1.5, 0.7], [1.7, 1.7], [1, 3.4], [0.35, 5], [0, 5.8]], (x, y) => blend('#ff7a2c', '#fff0a0', y / 4.5), [0, 0, 0], [1, 1, 1], 14).geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
    flame.position.set(bowl.x, bowl.y + 4, bowl.z);
    flame.visible = false;
    group.add(flame);
    flames.push(flame);
  }
  return { group, flames };
}
