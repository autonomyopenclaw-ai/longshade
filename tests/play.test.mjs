// Plays Longshade from the first bowl to the restarted day, with no screen, and checks the rules on the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GIANTS } from '../game/src/giants/sixteenGiants.js';
import { carveGiant } from '../game/src/giants/carveGiants.js';
import { traceSilhouette } from '../game/src/giants/silhouettes.js';
import { createGame, NO_INPUT, STEP } from '../game/src/game.js';
import { createAutopilot } from '../game/src/travel/autopilot.js';
import { ISLANDS, groundHeight } from '../game/src/world/archipelago.js';
import { lightAt } from '../game/src/sun/turnTheSun.js';
import { LETTERS } from '../game/src/discover/giantsLetters.js';

const traces = GIANTS.map((giant) => traceSilhouette(carveGiant(giant.name, giant.height)[0]));

test('the whole game can be finished', () => {
  const game = createGame(traces);
  const pilot = createAutopilot();
  const count = {};
  let seconds = 0;
  while (!game.state.finished && seconds < 3600) {
    game.step(STEP, pilot.drive(game));
    seconds += STEP;
    for (const event of game.takeEvents()) {
      count[event.kind] = (count[event.kind] ?? 0) + 1;
      if (process.env.VERBOSE && ['woke', 'dunked', 'puddled'].includes(event.kind)) console.log(Math.round(seconds), event.kind, event.giant !== undefined ? GIANTS[event.giant].name : '', Math.round(game.who.x), Math.round(game.who.z), game.sun.hour.toFixed(2), 'to', GIANTS[game.state.target].name);
    }
  }
  console.log(`finished in ${Math.round(seconds / 60)} min`, JSON.stringify(count), `${Math.round(game.state.metres)} m, ${game.blooms.filter((b) => b.found).length} blooms by chance`);
  assert.ok(game.state.finished);
  assert.equal(count.woke, 16);
});

test('open sea dunks you, a shadow holds you, and a swinging shadow carries you', () => {
  const game = createGame(traces);
  game.sun.hour = 7;
  const spot = game.shadows.spinePoint(0, lightAt(7), 200);
  assert.ok(groundHeight(spot.x, spot.z) < 0);
  Object.assign(game.who, { x: spot.x, z: spot.z, y: 0.4 });
  for (let i = 0; i < 120; i += 1) game.step(STEP, NO_INPUT);
  assert.equal(game.who.support, 'shadow');
  for (let i = 0; i < 60; i += 1) game.step(STEP, { ...NO_INPUT, sun: 1 });
  assert.equal(game.who.support, 'shadow');
  assert.ok(Math.hypot(game.who.x - spot.x, game.who.z - spot.z) > 5);
  Object.assign(game.who, { x: ISLANDS[0].x - 300, z: ISLANDS[0].z + 100, y: 0.4 });
  let dunked = false;
  for (let i = 0; i < 120; i += 1) { game.step(STEP, NO_INPUT); dunked ||= game.takeEvents().some((e) => e.kind === 'dunked'); }
  assert.ok(dunked);
});

test('all 48 blooms open at the hour they were planted for, and all 15 letters are deliverable', () => {
  const game = createGame(traces, { awake: GIANTS.map(() => true) });
  assert.equal(game.blooms.length, 48);
  for (const bloom of game.blooms) assert.ok(game.shadows.coverAt(lightAt(bloom.answer.hour), bloom.x, 0, bloom.z) >= 0);
  assert.equal(LETTERS.length, 15);
  assert.equal(new Set(LETTERS.map((l) => l.from)).size, 15);
  assert.equal(new Set(LETTERS.map((l) => l.to)).size, 15);
});

test('a leap from a woken giant glides past its own shore', () => {
  const game = createGame(traces, { awake: GIANTS.map(() => true) });
  game.step(STEP, { ...NO_INPUT, act: true });
  assert.equal(game.who.perch, 0);
  game.step(STEP, { ...NO_INPUT, look: 0, jump: true });
  let far = 0;
  for (let i = 0; i < 1500 && !game.who.grounded; i += 1) { game.step(STEP, { ...NO_INPUT, look: 0, glide: true }); far = game.who.x - ISLANDS[0].x; }
  assert.ok(far > 350, `glided ${far}`);
});

test('from every island to every other there are at least two different ways', () => {
  const game = createGame(traces, { awake: GIANTS.map(() => true) });
  let fewest = 9;
  for (const a of ISLANDS) for (const b of ISLANDS) if (a !== b) fewest = Math.min(fewest, game.planner.plan({ awake: game.state.awake, from: a.index, to: b.index, hour: 9, x: a.x, z: a.z + 60 }).length);
  assert.ok(fewest >= 2, `fewest ${fewest}`);
});
