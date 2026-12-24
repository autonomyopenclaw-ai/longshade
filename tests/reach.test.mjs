// Can the whole world be crossed? Wakes giants one by one from home, using only the crossings the
// shadows really allow at each point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GIANTS, HOURGLASS } from '../game/src/giants/sixteenGiants.js';
import { carveGiant } from '../game/src/giants/carveGiants.js';
import { spineTop, traceSilhouette } from '../game/src/giants/silhouettes.js';
import { createShadows } from '../game/src/sun/shadowsAreSolid.js';
import { createRoutePlanner } from '../game/src/travel/threeRoutes.js';

const traces = GIANTS.map((giant) => traceSilhouette(carveGiant(giant.name, giant.height)[0]));

test('every giant has a rideable shadow almost to its top', () => {
  GIANTS.forEach((giant, i) => assert.ok(spineTop(traces[i]) > giant.height * 0.88, `${giant.name}: ${spineTop(traces[i])} of ${giant.height}`));
});

test('from home, every island can be reached and every giant woken', () => {
  const planner = createRoutePlanner(createShadows(traces));
  const awake = GIANTS.map(() => false);
  awake[0] = true;
  const order = [0];
  for (let grew = true; grew;) {
    grew = false;
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length > 0) for (const leg of planner.crossings(awake, queue.shift())) if (!seen.has(leg.to)) { seen.add(leg.to); queue.push(leg.to); }
    for (const island of seen) if (!awake[island] && (island !== HOURGLASS || order.length === 15)) { awake[island] = true; order.push(island); grew = true; break; }
    if (process.env.VERBOSE) console.log(order.length, 'awake; reachable', seen.size);
  }
  assert.equal(order.length, 16);
  for (let i = 0; i < 16; i += 1) assert.ok(new Set(planner.crossings(awake, i).map((l) => l.to)).size >= 2, `${GIANTS[i].name} has two ways out`);
});
