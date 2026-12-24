// The route planner. From where you stand to where you want to be, it works out up to three ways
// that differ in kind: which giants' shadows to ride, at which hours, or a glide from a giant's
// head. Each is priced honestly in metres, hours of sun to turn, and seconds.
import { ISLANDS, bowlOf, islandAt } from '../world/archipelago.js';
import { ASLEEP_SINK, GIANTS } from '../giants/sixteenGiants.js';
import { clockText, hoursBetween, lightAt } from '../sun/turnTheSun.js';

const HOUR_STEP = 0.25;
const SAMPLE = 11;
const RIDE_SPEED = 30;
const TURN_SECONDS_PER_HOUR = 1.5;
export const GLIDE_METRES_PER_METRE = 4.3;
const LANDFALL = 14;

/** For one giant, sunk by `sunk` metres: at each quarter hour, the islands its shadow lies across, nearest first. */
function surveyShadow(shadows, index, sunk) {
  const hours = [];
  for (let hour = 0; hour < 24; hour += HOUR_STEP) {
    const light = lightAt(hour);
    const tip = shadows.tipDistance(index, light, sunk);
    const touched = [];
    for (let along = 55; along < tip - 4; along += SAMPLE) {
      const point = shadows.spinePoint(index, light, along, sunk);
      const island = islandAt(point.x, point.z);
      if (island === null) continue;
      const last = touched[touched.length - 1];
      if (last !== undefined && last.island === island.index) last.to = along;
      else touched.push({ island: island.index, from: along, to: along });
    }
    hours.push({ hour, touched: touched.filter((t) => t.to - t.from >= LANDFALL || t.island === index) });
  }
  return hours;
}

export function createRoutePlanner(shadows) {
  const surveys = GIANTS.map((giant, index) => [surveyShadow(shadows, index, giant.height * ASLEEP_SINK), surveyShadow(shadows, index, 0)]);

  /** Every single crossing from one island to another that the shadows allow now, the best hour for each giant. */
  function crossings(awake, from) {
    const best = new Map();
    for (let index = 0; index < GIANTS.length; index += 1) {
      for (const { hour, touched } of surveys[index][awake[index] ? 1 : 0]) {
        const start = touched.find((t) => t.island === from);
        if (start === undefined) continue;
        for (const end of touched) {
          if (end.island === from) continue;
          const outward = end.from > start.to;
          const metres = outward ? end.from - start.to : start.from - end.to;
          const landing = Math.min(70, end.to - end.from);
          const key = `${index}>${end.island}`;
          const worth = landing * 2 - metres * 0.25;
          const known = best.get(key);
          if (known === undefined || worth > known.worth) best.set(key, { giant: index, from, to: end.island, hour, metres, worth, start, end, outward });
        }
      }
    }
    return [...best.values()];
  }

  const priceOf = (leg, hour) => leg.metres + 260 + Math.abs(hoursBetween(hour, leg.hour)) * 45;

  /** Cheapest chain of crossings from island to island, or null. `banned` is a set of "giant>island" first steps to leave out. */
  function chain(awake, from, to, hour, banned) {
    const reached = new Map([[from, { cost: 0, hour, legs: [] }]]);
    const settled = new Set();
    for (;;) {
      let here = null;
      for (const [island, way] of reached) if (!settled.has(island) && (here === null || way.cost < reached.get(here).cost)) here = island;
      if (here === null) return null;
      if (here === to) return reached.get(here).legs;
      settled.add(here);
      const way = reached.get(here);
      for (const leg of crossings(awake, here)) {
        if (here === from && banned.has(`${leg.giant}>${leg.to}`)) continue;
        const cost = way.cost + priceOf(leg, way.hour);
        const known = reached.get(leg.to);
        if (known === undefined || cost < known.cost) reached.set(leg.to, { cost, hour: leg.hour, legs: [...way.legs, leg] });
      }
    }
  }

  /** The line to follow for one crossing: from the shore you leave, down the middle of the shadow, to the lantern bowl. */
  function linePoints(leg, awake) {
    const light = lightAt(leg.hour);
    const sunk = awake[leg.giant] ? 0 : GIANTS[leg.giant].height * ASLEEP_SINK;
    const first = leg.outward ? leg.start.to - 6 : leg.start.from + 6;
    const last = leg.outward ? leg.end.from + 8 : leg.end.to - 8;
    const count = Math.max(2, Math.ceil(Math.abs(last - first) / 10));
    const points = [];
    for (let i = 0; i <= count; i += 1) points.push(shadows.spinePoint(leg.giant, light, first + ((last - first) * i) / count, sunk));
    return points;
  }

  function describe(legs, awake, hour, x, z) {
    let turned = 0;
    let metres = 0;
    let at = { x, z };
    let clock = hour;
    const points = [at];
    for (const leg of legs) {
      turned += Math.abs(hoursBetween(clock, leg.hour));
      clock = leg.hour;
      points.push(...linePoints(leg, awake));
    }
    points.push(bowlOf(ISLANDS[legs[legs.length - 1].to]));
    for (const point of points) {
      metres += Math.hypot(point.x - at.x, point.z - at.z);
      at = point;
    }
    return {
      kind: 'ride', legs, points, metres, turned, hour: legs[0].hour,
      seconds: metres / RIDE_SPEED + turned * TURN_SECONDS_PER_HOUR,
      title: legs.length === 1 ? `Ride the ${GIANTS[legs[0].giant].name}` : `${GIANTS[legs[0].giant].name}, then ${GIANTS[legs[1].giant].name}${legs.length > 2 ? ` +${legs.length - 2}` : ''}`,
      when: clockText(legs[0].hour),
    };
  }

  /** A glide is on offer from an awake giant whose head is high enough to reach the far shore. */
  function glide(awake, from, to) {
    if (!awake[from]) return null;
    const a = ISLANDS[from];
    const b = ISLANDS[to];
    const metres = Math.hypot(b.x - a.x, b.z - a.z);
    if (metres - b.radius * 0.95 > GIANTS[from].height * GLIDE_METRES_PER_METRE) return null;
    return { kind: 'glide', legs: [], points: [bowlOf(a), { x: a.x, z: a.z }, { x: b.x, z: b.z }, bowlOf(b)], metres, turned: 0, hour: null, seconds: metres / 27 + 6, title: `Glide off the ${GIANTS[from].name}`, when: 'any hour' };
  }

  return {
    crossings, chain,
    /** Up to three different ways from a point on island `from` to island `to`, quickest first. */
    plan({ awake, from, to, hour, x, z }) {
      const routes = [];
      const banned = new Set();
      const air = glide(awake, from, to);
      if (air !== null) routes.push(air);
      for (let tries = 0; tries < 6 && routes.length < 3; tries += 1) {
        const legs = chain(awake, from, to, hour, banned);
        if (legs === null || legs.length === 0) break;
        banned.add(`${legs[0].giant}>${legs[0].to}`);
        const route = describe(legs, awake, hour, x, z);
        if (!routes.some((other) => other.title === route.title)) routes.push(route);
      }
      return routes.sort((a, b) => a.seconds - b.seconds);
    },
  };
}
