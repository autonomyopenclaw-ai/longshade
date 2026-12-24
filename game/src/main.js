// Starts Longshade and runs it: reads input, steps the rules at a fixed rate, draws, and turns what
// happened into words, sounds and sparks.
import { carveGiant } from './giants/carveGiants.js';
import { traceSilhouette } from './giants/silhouettes.js';
import { GIANTS, HOURGLASS } from './giants/sixteenGiants.js';
import { createAudio } from './audio.js';
import { createGame, STEP } from './game.js';
import { createHud } from './ui/hud.js';
import { createInput } from './input.js';
import { createLiveMap } from './ui/liveMap.js';
import { createWorldView } from './worldView.js';
import { drawSunDial } from './ui/sunDial.js';
import { keepJourney, loadJourney } from './save.js';
import { playScene, SCENES, sceneSave } from './stagedScenes.js';
import { ISLANDS } from './world/archipelago.js';

const LONGEST_FRAME = 0.1;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const scene = SCENES[params.get('shot')] === undefined ? null : params.get('shot');

await document.fonts.load('20px Lilita');
const saved = scene === null ? loadJourney() : sceneSave(scene, params);
const carvings = GIANTS.map((giant) => carveGiant(giant.name, giant.height));
const traces = carvings.map(([body]) => traceSilhouette(body));
const game = createGame(traces, saved);
const liveMap = createLiveMap(traces);
const view = createWorldView($('world'), game, carvings);
const hud = createHud(liveMap);
const audio = createAudio();
let mode = 'title';
let mapOpen = false;
let pickGiant = () => -1;
let owed = 0;
let last = performance.now();
let titleTurn = 0.9;

const input = createInput($('world'), (code) => {
  if (code === 'KeyN') hud.toast('', audio.mute() ? 'Sound off' : 'Sound on', 1.5);
  if (mode === 'title') { if (code === 'Enter') begin(); return; }
  if (code === 'KeyM' || (code === 'Escape' && mapOpen)) showMap(!mapOpen);
  if (code === 'KeyP') { mode = mode === 'paused' ? 'play' : 'paused'; hud.toast('', mode === 'paused' ? 'Paused. P to go on.' : 'On we go', mode === 'paused' ? 1e9 : 1); }
  const digit = ['Digit1', 'Digit2', 'Digit3'].indexOf(code);
  if (digit >= 0) game.choose(digit);
});

function showMap(open) {
  mapOpen = open;
  $('map-sheet').hidden = !open;
  if (open) document.exitPointerLock?.();
}
$('map').addEventListener('click', (event) => {
  const box = $('map').getBoundingClientRect();
  const scale = Math.max($('map').width / box.width, $('map').height / box.height);
  const x = (event.clientX - box.left - (box.width - $('map').width / scale) / 2) * scale;
  const y = (event.clientY - box.top - (box.height - $('map').height / scale) / 2) * scale;
  const giant = pickGiant(x, y);
  if (giant >= 0) game.setTarget(giant);
});

function begin() {
  mode = 'play';
  $('title').hidden = true;
  $('hud').hidden = false;
  view.eye.restart();
  audio.start();
  if (scene === null) hud.toast('Wick', game.state.awake[0] ? 'Still burning. On we go.' : 'The bowl is cold. A little fire, and the Kettle might wake.', 7);
}
$('start').addEventListener('click', begin);
if (saved !== null) { $('start').textContent = 'Carry on'; $('again').hidden = false; }
$('again').addEventListener('click', () => { keepJourney(null); window.location.reload(); });
$('roam').addEventListener('click', () => { $('ending').hidden = true; });

const FIRST_STEPS = ['Hold Q or E. Turn the sun until its hand meets the green mark.', 'R calls the moth-cart. Follow the gold arrows onto the shadow.'];
function tell(event) {
  const { who } = game;
  const spray = (count, colour, options) => view.sparks.burst(who.x, who.y + 1, who.z, count, colour, options);
  audio.play(event.kind);
  if (event.kind === 'woke') {
    const giant = GIANTS[event.giant];
    hud.toast(`The ${giant.name} wakes`, giant.saying, 6.5);
    spray(60, '#ffc540', { speed: 14, up: 16, life: 1.6 });
    if (event.giant === 0) FIRST_STEPS.forEach((step, i) => setTimeout(() => hud.toast('How to cross', step, 8), 7000 + i * 8500));
    keepJourney(game.save());
  } else if (event.kind === 'read') hud.toast(`${GIANTS[event.letter.from].name}'s letter to the ${GIANTS[event.letter.to].name}. Wick grows taller.`, event.letter.words, 7);
  else if (event.kind === 'carry') setTimeout(() => hud.toast('A letter to carry', `From the ${GIANTS[event.letter.from].name} to the ${GIANTS[event.letter.to].name}`, 4), 6600);
  else if (event.kind === 'bloom') {
    hud.toast('', `${event.bloom.moon ? 'Moon' : 'Sun'} bloom ${game.blooms.filter((b) => b.found).length} of 48`, 2.5);
    spray(36, event.bloom.moon ? '#a8efff' : '#ffd45c', { speed: 10, up: 12, life: 1.3 });
    keepJourney(game.save());
  } else if (event.kind === 'dunked') { hud.toast('', 'Off the edge of the shadow, and out like a light.', 3); spray(50, '#ffffff', { speed: 9, up: 12 }); }
  else if (event.kind === 'crossing') hud.toast(`Crossing on the ${GIANTS[event.giant].name}'s shadow`, 'Shadows are solid here. Stay inside the bright edge.', 3.5);
  else if (event.kind === 'puddled') hud.toast('', 'Melted to a puddle. Keep to the shade, or ride by moonlight.', 4);
  else if (event.kind === 'perched') hud.toast(`On the ${GIANTS[event.giant].name}'s head`, 'Look around, turn the sun, then leap.', 4);
  else if (event.kind === 'landed' && who.riding) spray(8, '#ffe9bf', { speed: 5, up: 3, life: 0.5 });
  else if (event.kind === 'dayRestarted') {
    keepJourney(game.save());
    const { state } = game;
    $('ending-text').textContent = `Sixteen giants awake after ${Math.round(state.seconds / 60)} minutes and ${(state.metres / 1000).toFixed(1)} km. ${game.blooms.filter((b) => b.found).length} of 48 blooms opened, ${state.letters.filter((l) => l === 'read').length} of 15 letters read. The winding key is yours to keep, and there is plenty of day left to turn.`;
    $('ending').hidden = false;
    document.exitPointerLock?.();
  }
}

function frame(now) {
  const dt = Math.min(LONGEST_FRAME, (now - last) / 1000);
  last = now;
  if (mode === 'title') {
    titleTurn += dt * 0.04;
    view.eye.circle(ISLANDS[0].x + 60, 52, ISLANDS[0].z - 20, 330, titleTurn);
  } else {
    view.eye.look(input.takeMouse(), dt);
    if (mode === 'play') {
      owed += dt;
      const headingBefore = game.who.heading;
      while (owed >= STEP) {
        owed -= STEP;
        const reading = input.read(view.eye.view.yaw);
        game.step(STEP, mapOpen ? { ...reading, ahead: 0, right: 0, jump: false, act: false, mount: false } : reading);
        input.spent();
      }
      game.takeEvents().forEach(tell);
      const restarting = game.state.finale > 0;
      if (restarting) watchFinale();
      else view.eye.follow(game.who, dt, game.state.carried ? game.who.heading - headingBefore : 0);
      $('hud').hidden = restarting;
      $('labels').hidden = restarting;
      if (restarting && mapOpen) showMap(false);
    }
    if (!mapOpen) hud.update(game, view.eye.camera, dt);
    else drawMap();
  }
  audio.update(game);
  if (!mapOpen) view.render(dt);
  requestAnimationFrame(frame);
}

/** While the day restarts, look on from out at sea as every shadow sweeps round. */
function watchFinale() {
  const middle = ISLANDS[HOURGLASS];
  view.eye.circle(middle.x, 215, middle.z, 320, 0.6 + game.state.finale * 0.09, 70);
}

function drawMap() {
  pickGiant = liveMap.drawFull($('map'), game, (ctx, size) => drawSunDial(ctx, size, game.sun.hour, game.route()?.hour ?? null));
}

if (scene === null) requestAnimationFrame(frame);
else {
  const shown = playScene(scene, game, params);
  begin();
  const from = (name) => Number(params.get(name) ?? shown.view[name]);
  Object.assign(view.eye.view, { yaw: game.who.heading + from('yaw'), pitch: from('pitch'), zoom: from('zoom') });
  view.eye.view.idle = 0;
  view.eye.follow(game.who, 1, 0);
  view.eye.camera.updateMatrixWorld();
  for (let i = 0; i < 40; i += 1) view.render(1 / 60);
  shown.events.forEach(tell);
  hud.update(game, view.eye.camera, 0);
  if (shown.map) { showMap(true); drawMap(); }
  document.documentElement.dataset.ready = 'yes';
}
window.longshade = { game, view };
