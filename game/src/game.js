// The rules, with no screen and no sound: the state of the day, the traveller, the giants and the
// finds, stepped at a fixed rate. The page draws it; the tests play it from start to finish.
import { ISLANDS, bowlOf, islandAt } from './world/archipelago.js';
import { GIANTS, HOURGLASS } from './giants/sixteenGiants.js';
import { createShadows } from './sun/shadowsAreSolid.js';
import { createSunKey, isDay, lightAt, wrapHour } from './sun/turnTheSun.js';
import { createTraveller, travel } from './travel/footAndMothCart.js';
import { createRoutePlanner } from './travel/threeRoutes.js';
import { plantBlooms, tendBlooms } from './discover/shadeBlooms.js';
import { LETTERS } from './discover/giantsLetters.js';
import { awakeCount, bowlInReach, headOf, offerAt, raiseGiants, swapLetters, wake } from './discover/wakeTheGiants.js';

export const STEP = 1 / 60;
const WAX = { most: 100, sun: 1.15, shade: 4.5, night: 0.4, dash: 3, bowl: 16, dunk: 15 };
const FINALE_SECONDS = 14;
export const NO_INPUT = { ahead: 0, right: 0, look: 0, dash: false, jump: false, glide: false, sun: 0, act: false, mount: false };

export function createGame(traces, saved = null) {
  const shadows = createShadows(traces);
  const planner = createRoutePlanner(shadows);
  const blooms = plantBlooms(shadows);
  const bowl = bowlOf(ISLANDS[saved?.at ?? 0]);
  const state = {
    awake: saved?.awake ?? GIANTS.map(() => false),
    letters: saved?.letters ?? LETTERS.map(() => 'unwritten'),
    wax: WAX.most, waxMost: saved?.waxMost ?? WAX.most,
    seconds: saved?.seconds ?? 0, metres: saved?.metres ?? 0,
    lastBowl: saved?.at ?? 0, finale: 0, finished: saved?.finished ?? false,
    target: 0, routes: [], chosen: 0, offer: null, carried: false,
  };
  for (const index of saved?.blooms ?? []) blooms[index].found = true;
  GIANTS.forEach((_, i) => { if (state.awake[i]) shadows.sink[i] = 0; });
  const sun = createSunKey(saved?.hour ?? 9);
  const who = createTraveller(bowl.x + 6, bowl.z + 9);
  let shore = { x: who.x, z: who.z };
  let events = [];
  let sinceplan = 99;
  let wasOn = 'land';
  const say = (event) => events.push(event);

  function planRoutes() {
    sinceplan = 0;
    const here = islandAt(who.x, who.z);
    const from = here?.index ?? state.from ?? 0;
    state.from = from;
    if (from === state.target || who.perch >= 0) { if (from === state.target) { state.routes = []; } return; }
    if (here === null && state.routes.length > 0) return;
    const chosenTitle = state.routes[state.chosen]?.title;
    state.routes = planner.plan({ awake: state.awake, from, to: state.target, hour: sun.hour, x: who.x, z: who.z });
    const same = state.routes.findIndex((route) => route.title === chosenTitle);
    state.chosen = Math.max(0, same);
  }

  function setTarget(index) {
    state.target = index;
    state.routes = [];
    state.chosen = 0;
    planRoutes();
  }

  /** The sleeping giant that is quickest to reach from here; the Hourglass last. */
  function suggestTarget() {
    const from = islandAt(who.x, who.z)?.index ?? state.from ?? 0;
    let best = null;
    for (const giant of GIANTS) {
      if (state.awake[giant.index] || (giant.index === HOURGLASS && awakeCount(state) < 15)) continue;
      if (giant.index === from) return setTarget(from);
      const route = planner.plan({ awake: state.awake, from, to: giant.index, hour: sun.hour, x: who.x, z: who.z })[0];
      if (route !== undefined && (best === null || route.seconds < best.seconds)) best = { index: giant.index, seconds: route.seconds };
    }
    setTarget(best?.index ?? HOURGLASS);
  }

  function relight(reason) {
    say({ kind: reason });
    if (reason === 'dunked') state.wax = Math.max(12, state.wax - WAX.dunk);
    else {
      const bowlHome = bowlOf(ISLANDS[state.lastBowl]);
      shore = { x: bowlHome.x + 4, z: bowlHome.z + 6 };
      state.wax = state.waxMost;
    }
    const riding = who.riding;
    Object.assign(who, createTraveller(shore.x, shore.z), { riding, heading: who.heading });
  }

  function act() {
    const index = bowlInReach(who);
    if (index < 0 || who.perch >= 0) return;
    const offer = offerAt(state, index);
    if (offer.kind === 'wake') {
      wake(state, index, say);
      state.lastBowl = index;
      suggestTarget();
    } else if (offer.kind === 'perch') {
      who.perch = index;
      who.riding = true;
      say({ kind: 'perched', giant: index });
    } else say({ kind: 'waits' });
  }

  function sitOnGiant(input) {
    const head = headOf(who.perch, shadows.sink);
    Object.assign(who, { x: head.x, y: head.y, z: head.z, vx: 0, vy: 0, vz: 0, grounded: true, gliding: false, support: 'land', skim: 0 });
    who.heading = input.look;
    if (input.jump) {
      say({ kind: 'leapt', giant: who.perch });
      who.perch = -1;
      who.grounded = false;
      who.vy = 5;
      who.vx = Math.cos(input.look) * 27;
      who.vz = Math.sin(input.look) * 27;
    }
  }

  function burnWax(dt, input) {
    const day = isDay(sun.hour);
    const near = who.perch >= 0 ? who.perch : ISLANDS.findIndex((isle) => state.awake[isle.index] && Math.hypot(who.x - bowlOf(isle).x, who.z - bowlOf(isle).z) < 16);
    let change = !day ? -WAX.night : who.cover >= 0 ? WAX.shade : -WAX.sun;
    if (input.dash && Math.hypot(who.vx, who.vz) > 9) change -= who.riding ? WAX.dash : WAX.dash * 0.4;
    if (near >= 0) change = WAX.bowl;
    state.wax = Math.min(state.waxMost, state.wax + change * dt);
    if (state.wax <= 0) relight('puddled');
  }

  function playFinale(dt) {
    state.finale += dt;
    const t = Math.min(1, state.finale / FINALE_SECONDS);
    sun.hour = wrapHour(sun.hour + (dt * 24 * 1.5 * Math.sin(Math.PI * t)) / (FINALE_SECONDS * 0.6366 * 1.5));
    if (t >= 1) {
      state.finale = 0;
      state.finished = true;
      say({ kind: 'dayRestarted' });
    }
  }

  setTarget(0);
  if (state.awake[0]) suggestTarget();

  return {
    state, sun, who, shadows, blooms, planner,
    setTarget, suggestTarget,
    choose(index) { if (index < state.routes.length) state.chosen = index; },
    route: () => state.routes[state.chosen] ?? null,
    takeEvents() { const out = events; events = []; return out; },
    save: () => ({ awake: state.awake, letters: state.letters, waxMost: state.waxMost, seconds: state.seconds, metres: state.metres, at: state.lastBowl, finished: state.finished, hour: sun.hour, blooms: blooms.filter((b) => b.found).map((b) => b.index) }),
    step(dt, input) {
      state.seconds += dt;
      if (state.finale > 0) { playFinale(dt); return; }
      const before = sun.hour;
      const marked = state.routes[state.chosen]?.hour ?? null;
      const moved = sun.turn(input.sun, dt, marked);
      state.carried = false;
      if (moved !== 0 && who.support === 'shadow' && who.grounded && who.cover >= 0) {
        const to = shadows.carry(who.cover, before, sun.hour, who.x, who.z);
        who.x = to.x;
        who.z = to.z;
        who.heading += (moved / 24) * Math.PI * 2;
        state.carried = true;
      }
      const light = lightAt(sun.hour);
      raiseGiants(state, shadows.sink, dt);
      if (input.mount && who.perch < 0 && who.grounded) {
        who.riding = !who.riding;
        say({ kind: who.riding ? 'mounted' : 'dismounted' });
      }
      if (input.act) act();
      if (who.perch >= 0) sitOnGiant(input);
      else {
        const [x, z] = [who.x, who.z];
        const happened = travel(who, input, dt, (px, py, pz) => shadows.coverAt(light, px, py, pz));
        state.metres += Math.hypot(who.x - x, who.z - z);
        if (happened === 'dunked') relight('dunked');
        else if (happened !== null) say({ kind: happened });
        if (who.grounded && who.support !== wasOn) {
          if (who.support === 'shadow' && wasOn === 'land') say({ kind: 'crossing', giant: who.cover });
          wasOn = who.support;
        }
        if (who.support === 'land' && who.grounded && islandAt(who.x, who.z) !== null) shore = { x: who.x, z: who.z };
      }
      const near = bowlInReach(who);
      if (near >= 0 && who.perch < 0 && state.awake[near]) {
        state.lastBowl = near;
        swapLetters(state, near, say);
      }
      state.offer = near >= 0 && who.perch < 0 ? offerAt(state, near) : null;
      tendBlooms(blooms, shadows, light, isDay(sun.hour), who, dt, (bloom) => {
        state.wax = Math.min(state.waxMost, state.wax + 20);
        say({ kind: 'bloom', bloom });
      });
      burnWax(dt, input);
      sinceplan += dt;
      if (sinceplan > 1 && input.sun === 0) planRoutes();
    },
  };
}
