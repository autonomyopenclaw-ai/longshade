// Plays the game the way a careful player would: turn the sun to the marked hour, follow the route
// line in the cart, light the bowl. The tests use it to finish the game; screenshots use it to ride.
import { ISLANDS, bowlOf, COURT_RADIUS } from '../world/archipelago.js';
import { hoursBetween } from '../sun/turnTheSun.js';
import { NO_INPUT } from '../game.js';

const LOOK_AHEAD = 24;

export function createAutopilot() {
  let line = null;
  let mark = 0;
  let legs = [];
  let forTarget = -1;

  function takeRoute(game) {
    const routes = game.state.routes.filter((route) => route.kind === 'ride');
    const chosen = game.state.routes[game.state.chosen];
    const route = chosen?.kind === 'ride' ? chosen : routes[0];
    if (route === undefined) return false;
    line = route.points.map((point) => ({ ...point }));
    legs = route.legs;
    mark = 1;
    forTarget = game.state.target;
    return true;
  }

  /** Go round the giant rather than through it. */
  function skirt(who, goal) {
    for (const isle of ISLANDS) {
      const dx = goal.x - who.x;
      const dz = goal.z - who.z;
      const length = Math.hypot(dx, dz) || 1;
      const along = ((isle.x - who.x) * dx + (isle.z - who.z) * dz) / length;
      if (along < 0 || along > length) continue;
      const off = ((isle.x - who.x) * dz - (isle.z - who.z) * dx) / length;
      if (Math.abs(off) > COURT_RADIUS + 4) continue;
      const side = off > 0 ? -1 : 1;
      const angle = Math.atan2(isle.z - who.z, isle.x - who.x) + side * -Math.asin(Math.min(1, (COURT_RADIUS + 9) / Math.max(COURT_RADIUS + 9.5, Math.hypot(isle.x - who.x, isle.z - who.z))));
      return { x: who.x + Math.cos(angle) * 20, z: who.z + Math.sin(angle) * 20 };
    }
    return goal;
  }

  return {
    drive(game) {
      const { who, state, sun } = game;
      const input = { ...NO_INPUT, look: who.heading };
      if (!who.riding) return { ...input, mount: who.grounded };
      if (state.target !== forTarget) line = null;
      const bowl = bowlOf(ISLANDS[state.target]);
      const atGoal = Math.hypot(who.x - bowl.x, who.z - bowl.z);
      if (atGoal < 9) {
        line = null;
        return { ...input, act: !state.awake[state.target], ahead: Math.hypot(who.vx, who.vz) > 3 ? -1 : 0 };
      }
      const home = ISLANDS[state.target];
      if (line === null && Math.hypot(who.x - home.x, who.z - home.z) < home.radius * 0.8) {
        line = [{ x: who.x, z: who.z }, bowl];
        legs = [];
        mark = 1;
        forTarget = state.target;
      }
      if (line === null && !takeRoute(game)) return input;
      while (mark < line.length - 1 && Math.hypot(line[mark].x - who.x, line[mark].z - who.z) < LOOK_AHEAD) mark += 1;
      const goal = skirt(who, line[mark]);
      const want = Math.atan2(goal.z - who.z, goal.x - who.x);
      const gap = Math.atan2(Math.sin(want - who.heading), Math.cos(want - who.heading));
      input.right = Math.max(-1, Math.min(1, gap * 3));
      const speed = Math.hypot(who.vx, who.vz);
      const calm = Math.min(Math.abs(gap) > 0.6 ? 9 : 32, Math.max(8, atGoal * 0.8));
      input.ahead = speed < calm ? 1 : speed > calm + 4 ? -1 : 0;
      // At the shore, wait for the shadow that carries the next stretch.
      const leg = legs[0];
      if (leg !== undefined && who.support !== 'shadow') {
        const off = hoursBetween(sun.hour, leg.hour);
        if (Math.abs(off) > 0.02) {
          input.sun = Math.abs(off) > 0.12 ? Math.sign(off) : 0;
          input.ahead = speed > 2 ? -1 : 0;
          if (input.sun === 0) sun.hour = leg.hour;
        }
      }
      const next = legs.length > 0 && islandReached(who, legs[0].to);
      if (next) legs = legs.slice(1);
      return input;
    },
  };
}

function islandReached(who, index) {
  const isle = ISLANDS[index];
  return who.support === 'land' && Math.hypot(who.x - isle.x, who.z - isle.z) < isle.radius * 1.2;
}
