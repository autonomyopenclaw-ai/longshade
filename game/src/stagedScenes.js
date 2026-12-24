// Scenes behind ?shot=NAME, for the screenshots. Each one starts from a journey part way through and
// lets the autopilot play the real rules forward, so the frame is one a player can be in.
import { ISLANDS, bowlOf } from './world/archipelago.js';
import { GIANTS } from './giants/sixteenGiants.js';
import { LETTERS, WAX_PER_LETTER } from './discover/giantsLetters.js';
import { STEP, NO_INPUT } from './game.js';
import { createAutopilot } from './travel/autopilot.js';

const named = (name) => GIANTS.findIndex((giant) => giant.name === name);
/** A journey as a player would have it: every woken giant has handed over its letter, and those for woken giants are read. */
function journey(names, at, hour, blooms) {
  const awake = GIANTS.map((giant) => names.includes(giant.name));
  const letters = LETTERS.map(({ from, to }) => (!awake[from] ? 'unwritten' : awake[to] ? 'read' : 'carried'));
  return {
    awake, letters, at: named(at), hour, seconds: 900, metres: 5200, finished: false,
    waxMost: 100 + letters.filter((letter) => letter === 'read').length * WAX_PER_LETTER,
    blooms: Array.from({ length: blooms }, (_, i) => i * 3),
  };
}

const SIX = ['Kettle', 'Toadstool', 'Hare', 'Bell', 'Owl', 'Lantern'];
const EIGHT = [...SIX, 'Pear', 'Boot'];
export const SCENES = {
  ride: { save: journey(SIX, 'Hare', 9, 9), target: 'Owl', via: 'Ride the Hare', seconds: 30, until: (game, run) => run > 1 && game.who.support === 'shadow', after: 1, view: { yaw: 0.1, pitch: 0.2, zoom: 1.3 } },
  map: { save: journey(SIX, 'Hare', 9, 9), target: 'Owl', via: 'Ride the Hare', map: true },
  foot: { save: journey(EIGHT, 'Boot', 2, 14), target: 'Cat', via: 'Ride the Boot', foot: true, after: 6.4, view: { yaw: 0.02, pitch: 0.17, zoom: 1.15 } },
  glide: { save: journey(EIGHT, 'Lantern', 16.6, 14), target: 'Pear', via: 'Glide off the Lantern', perch: true, look: -1.2, after: 1.2, view: { yaw: 0, pitch: 0.3, zoom: 1 } },
};
const PLAIN_VIEW = { yaw: 0, pitch: 0.23, zoom: 1 };

/** `?at=NAME` starts a scene from another giant's bowl. */
export const sceneSave = (name, params) => ({ ...SCENES[name].save, ...(params.has('at') ? { at: named(params.get('at')) } : {}) });

export function playScene(name, game, params) {
  const scene = SCENES[name];
  const number = (key, fallback) => (params.has(key) ? Number(params.get(key)) : fallback);
  game.setTarget(named(params.get('to') ?? scene.target));
  const via = game.state.routes.findIndex((route) => route.title === (params.get('via') ?? scene.via));
  if (via >= 0) game.choose(via);
  if (params.has('hour')) game.sun.hour = number('hour');
  const pilot = createAutopilot();
  const after = number('after', scene.after ?? 0);
  if (scene.foot) {
    // on foot at the shore, the route's shadow already swung into place, about to step onto it
    const route = game.route();
    const [, start, next] = route.points;
    const look = Math.atan2(next.z - start.z, next.x - start.x);
    const back = number('back', 34);
    game.sun.hour = route.hour;
    Object.assign(game.who, { x: start.x - Math.cos(look) * back, z: start.z - Math.sin(look) * back, y: 9 });
    for (let t = 0; t < after; t += STEP) game.step(STEP, { ...NO_INPUT, look, ahead: 1 });
  } else if (scene.perch) {
    const look = number('look', scene.look);
    const bowl = bowlOf(ISLANDS[game.state.lastBowl]);
    Object.assign(game.who, { x: bowl.x, z: bowl.z });
    game.step(STEP, { ...NO_INPUT, act: true });
    game.step(STEP, { ...NO_INPUT, look, jump: true });
    for (let t = 0; t < after; t += STEP) game.step(STEP, { ...NO_INPUT, look, glide: true });
  } else if (scene.until !== undefined) {
    let run = 0;
    for (; run < scene.seconds && !scene.until(game, run); run += STEP) game.step(STEP, pilot.drive(game));
    for (let t = 0; t < after; t += STEP) game.step(STEP, pilot.drive(game));
  }
  // the last few seconds' news is still on screen
  const events = game.takeEvents().filter((event) => event.kind === 'crossing');
  return { view: scene.view ?? PLAIN_VIEW, map: scene.map === true, events: scene.map ? [] : events };
}
