// Forty-eight shade blooms: sea flowers shut tight in open light. Swing a shadow over one and it
// opens. Twenty-four open only to a sun shadow and twenty-four only to a moon shadow, and every one
// is placed on a real shadow at a real hour, so each is a small puzzle with at least one answer.
import { BOUNDS, ISLANDS, groundHeight } from '../world/archipelago.js';
import { GIANTS } from '../giants/sixteenGiants.js';
import { lightAt } from '../sun/turnTheSun.js';
import { createRandom } from '../world/noise.js';

export const BLOOM_COUNT = 48;
const APART = 84;
const REACH = 5.5;

export function plantBlooms(shadows) {
  const random = createRandom(77);
  const blooms = [];
  for (let tries = 0; blooms.length < BLOOM_COUNT && tries < 60000; tries += 1) {
    const moon = blooms.length % 2 === 1;
    const giant = Math.floor(random() * GIANTS.length);
    const hour = (moon ? 18.5 : 6.5) + random() * 11;
    const light = lightAt(hour);
    const along = 110 + random() * (shadows.tipDistance(giant, light, 0) - 125);
    const { x, z } = shadows.spinePoint(giant, light, along, 0);
    if (x < BOUNDS.minX + 60 || x > BOUNDS.maxX - 60 || z < BOUNDS.minZ + 60 || z > BOUNDS.maxZ - 60) continue;
    if (groundHeight(x, z) > -3) continue;
    if (blooms.some((other) => Math.hypot(other.x - x, other.z - z) < APART)) continue;
    blooms.push({ index: blooms.length, x, z, moon, answer: { giant, hour }, open: 0, found: false });
  }
  return blooms;
}

/** Open and close the blooms for the current light, and gather any open one the traveller touches. */
export function tendBlooms(blooms, shadows, light, day, who, dt, gathered) {
  for (const bloom of blooms) {
    if (bloom.found) continue;
    const shaded = day !== bloom.moon && shadows.coverAt(light, bloom.x, 0, bloom.z) >= 0;
    bloom.open = Math.min(1, Math.max(0, bloom.open + (shaded ? dt * 2.5 : -dt * 2)));
    if (bloom.open > 0.4 && Math.hypot(who.x - bloom.x, who.z - bloom.z) < REACH && who.y < 9) {
      bloom.found = true;
      gathered(bloom);
    }
  }
}

export const homeIsle = (bloom) => ISLANDS.reduce((best, isle) => (Math.hypot(isle.x - bloom.x, isle.z - bloom.z) < Math.hypot(best.x - bloom.x, best.z - bloom.z) ? isle : best));
