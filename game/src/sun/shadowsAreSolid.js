// The rule the whole world runs on: a giant's shadow bears weight. This module says which shadow
// covers a point, where a shadow's middle line runs, and how a rider is carried when it swings.
import { COURT_HEIGHT, ISLANDS } from '../world/archipelago.js';
import { ASLEEP_SINK, GIANTS } from '../giants/sixteenGiants.js';
import { insideOutline, spineAt, spineTop } from '../giants/silhouettes.js';
import { lightAt } from './turnTheSun.js';

/** A little forgiveness at the edge, in metres. */
const EDGE_GRACE = 0.9;

export function createShadows(traces) {
  /** How deep each giant still sits in the ground, in metres. */
  const sink = GIANTS.map((giant) => giant.height * ASLEEP_SINK);

  /** Metres inside giant `index`'s shadow at a point (negative outside). */
  function depthIn(index, light, x, y, z) {
    const home = ISLANDS[index];
    const dx = x - home.x;
    const dz = z - home.z;
    const along = dx * light.shadowX + dz * light.shadowZ;
    if (along < 0) return -99;
    const up = y - COURT_HEIGHT + along / light.reach + sink[index];
    if (up < 0 || up > GIANTS[index].height + 4) return -99;
    return insideOutline(traces[index], dx * light.sideX + dz * light.sideZ, up);
  }

  return {
    traces, sink, depthIn,

    /** The giant whose shadow holds this point best, or -1 in open light. */
    coverAt(light, x, y, z) {
      let best = -1;
      let deepest = -EDGE_GRACE;
      for (let index = 0; index < GIANTS.length; index += 1) {
        const depth = depthIn(index, light, x, y, z);
        if (depth > deepest) [best, deepest] = [index, depth];
      }
      return best;
    },

    /** A point on the shadow's middle line where it lies on the sea, `along` metres from the giant. */
    spinePoint(index, light, along, sunk = sink[index]) {
      const home = ISLANDS[index];
      const side = spineAt(traces[index], along / light.reach - COURT_HEIGHT + sunk);
      return {
        x: home.x + light.shadowX * along + light.sideX * side,
        z: home.z + light.shadowZ * along + light.sideZ * side,
      };
    },

    /** How far from the giant its rideable shadow ends, measured at sea level. */
    tipDistance: (index, light, sunk = sink[index]) => (spineTop(traces[index]) + COURT_HEIGHT - sunk) * light.reach,

    /** Where a rider on giant `index`'s shadow ends up when the hour changes: the same spot on the shadow, wherever that has swung to. */
    carry(index, fromHour, toHour, x, z) {
      const before = lightAt(fromHour);
      const after = lightAt(toHour);
      const home = ISLANDS[index];
      const along = ((x - home.x) * before.shadowX + (z - home.z) * before.shadowZ) * (after.reach / before.reach);
      const side = (x - home.x) * before.sideX + (z - home.z) * before.sideZ;
      return {
        x: home.x + after.shadowX * along + after.sideX * side,
        z: home.z + after.shadowZ * along + after.sideZ * side,
      };
    },
  };
}
