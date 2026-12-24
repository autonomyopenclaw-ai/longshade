// Sixteen islands in a flat sea at height 0: where they lie, how the ground rises, where the paths
// run. Everything that asks "is this land, and how high?" asks here, so the picture, the map, the
// route planner and the player's feet always agree.
import { mix, smoothstep, valueNoise } from './noise.js';

/** Height of the round court each giant stands in. */
export const COURT_HEIGHT = 13;
export const COURT_RADIUS = 50;
export const BOUNDS = { minX: -1180, maxX: 1400, minZ: -900, maxZ: 910 };
const SEABED = -20;

// ground, high ground, cliff, sand, then leaf and roof colours, and which tree grows there.
const ISLES = [
  ['Hearthholm', -800, 195, 150, ['#8ccf5a', '#c3e070', '#c9764a', '#ffe0a0', '#3f9d5b', '#e2503f'], 'ball'],
  ['Clover Down', -300, 235, 150, ['#5fc46a', '#a6e27c', '#a8795a', '#ffe9b5', '#2f8a5c', '#f2a03d'], 'ball'],
  ['Hushwood', -545, -165, 155, ['#4d9a6a', '#7dc07a', '#6d5a70', '#e9d3a7', '#22685a', '#8757b8'], 'pine'],
  ['Reedmere', -815, -560, 140, ['#a5cf63', '#dfe58a', '#8a8a63', '#f6e7b4', '#6fae4e', '#3e86b8'], 'cypress'],
  ['Brasslock', -270, -600, 145, ['#e3b34e', '#f5d679', '#a8602f', '#ffe7ae', '#d07a2c', '#2f7f86'], 'cypress'],
  ['Fiddlers Rest', 235, -560, 150, ['#e5794f', '#f6ab68', '#8c3f3c', '#ffd9a0', '#c9403f', '#5a3d86'], 'ball'],
  ['Flukehaven', 770, -590, 145, ['#8fdccb', '#d2f3e2', '#5b8aa0', '#fff3d0', '#3fae9f', '#e8604c'], 'palm'],
  ['Orchard Knoll', 500, -185, 150, ['#b7d94f', '#e8ea77', '#b06a45', '#ffe9b0', '#74a832', '#d8483e'], 'ball'],
  ['Russet Tor', 1010, -215, 150, ['#ef9d45', '#ffd073', '#a34d33', '#ffe3a8', '#d85f2d', '#38618c'], 'pine'],
  ['Wickmarket', 260, 205, 155, ['#f0b8c4', '#ffdcd6', '#b5637e', '#fff0cf', '#e77a9c', '#4b6cb7'], 'blossom'],
  ['Cobblers Steep', 770, 180, 145, ['#93c35c', '#cadc7e', '#7d6152', '#f3ddb0', '#4f8f48', '#b8513c'], 'pine'],
  ['Sporeling', -530, 570, 145, ['#b896dd', '#dcc3f2', '#6b4d8f', '#fbe5d0', '#e25b6d', '#f1c24b'], 'toadstool'],
  ['Carillon', -15, 600, 145, ['#f2e3b0', '#fff5d6', '#b89b67', '#fff3d2', '#e0a83a', '#287f8c'], 'cypress'],
  ['Mouser Quay', 500, 570, 150, ['#6cc9a1', '#b2e8b4', '#4d6f7d', '#ffeac0', '#25907c', '#ec6a55'], 'palm'],
  ['Corkwater', 1010, 560, 140, ['#6fbf83', '#abdc97', '#43697a', '#f8e6bb', '#2c8268', '#f0b23e'], 'palm'],
  ['Stillhour', -20, -185, 165, ['#e9dcc2', '#fff8e6', '#8f86a6', '#fff1cf', '#c9b0e6', '#6a5aa8'], 'blossom'],
];

export const ISLANDS = ISLES.map(([name, x, z, radius, colours, tree], index) => ({
  index, name, x, z, radius, tree,
  colours: { ground: colours[0], high: colours[1], cliff: colours[2], sand: colours[3], leaf: colours[4], roof: colours[5] },
  phase: index * 1.7 + 0.4,
}));

/** Distance from the island's middle to its shore, in the direction `angle`. */
export function shoreRadius(island, angle) {
  const p = island.phase;
  return island.radius * (1 + 0.12 * Math.sin(2 * angle + p) + 0.07 * Math.sin(3 * angle + p * 2.3) + 0.04 * Math.sin(5 * angle + p * 3.1));
}

/** The island whose shore or shallows hold this point, or null over open water. */
export function islandNear(x, z) {
  for (const island of ISLANDS) {
    const dx = x - island.x;
    const dz = z - island.z;
    const wide = island.radius * 1.75;
    if (dx * dx + dz * dz < wide * wide) return island;
  }
  return null;
}

const PATH_COUNT = 4;
/** Metres from the nearest path: a ring round the court and four lanes that wander down to the shore. */
export function pathDistance(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const distance = Math.hypot(dx, dz);
  let nearest = Math.abs(distance - COURT_RADIUS - 7);
  if (distance > COURT_RADIUS) {
    const angle = Math.atan2(dz, dx) - 0.22 * Math.sin(distance * 0.045 + island.phase);
    const spacing = (Math.PI * 2) / PATH_COUNT;
    const offset = angle - Math.PI / 4 - Math.round((angle - Math.PI / 4) / spacing) * spacing;
    nearest = Math.min(nearest, Math.abs(offset) * distance);
  }
  return nearest;
}

export function groundHeight(x, z) {
  const island = islandNear(x, z);
  if (island === null) return SEABED;
  const dx = x - island.x;
  const dz = z - island.z;
  const distance = Math.hypot(dx, dz);
  const shore = shoreRadius(island, Math.atan2(dz, dx));
  if (distance >= shore) return Math.max(SEABED, (shore - distance) * 0.3);
  const inland = shore - distance;
  let height = 3.2 * smoothstep(0, 16, inland) + 9.8 * smoothstep(14, 52, inland);
  const hills = valueNoise(x * 0.021 + 40, z * 0.021 + 90) * 0.7 + valueNoise(x * 0.06, z * 0.06) * 0.3;
  height += 27 * Math.max(0, hills - 0.36) * smoothstep(18, 60, inland) * smoothstep(COURT_RADIUS + 6, COURT_RADIUS + 44, distance);
  const step = 4;
  const level = height / step;
  const terraced = (Math.floor(level) + smoothstep(0.45, 1, level - Math.floor(level))) * step;
  height = mix(height, terraced, 0.75 * smoothstep(8, 26, inland));
  return mix(COURT_HEIGHT, height, smoothstep(COURT_RADIUS, COURT_RADIUS + 22, distance));
}

export const isLand = (x, z) => groundHeight(x, z) > 0.25;

/** The island underfoot, or null at sea. */
export function islandAt(x, z) {
  const island = islandNear(x, z);
  return island !== null && isLand(x, z) ? island : null;
}

/** Each court's lantern bowl: where a giant is woken, letters change hands and wax is topped up. */
export const bowlOf = (island) => ({ x: island.x, z: island.z + COURT_RADIUS + 7, y: COURT_HEIGHT });
