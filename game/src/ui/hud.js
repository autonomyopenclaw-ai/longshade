// Everything written over the world: the task, the dial, the candle, the route cards, the giants'
// name tags, prompts and the giants' own words.
import * as THREE from '../../vendor/three.module.min.js';
import { COURT_HEIGHT, ISLANDS, bowlOf } from '../world/archipelago.js';
import { GIANTS } from '../giants/sixteenGiants.js';
import { lettersFor } from '../discover/giantsLetters.js';
import { clockText, hoursBetween, isDay } from '../sun/turnTheSun.js';
import { drawSunDial } from './sunDial.js';

const $ = (id) => document.getElementById(id);
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };

export function createHud(liveMap) {
  const tags = GIANTS.map(() => {
    const tag = document.createElement('div');
    tag.className = 'label';
    tag.style.display = 'none';
    tag.append(document.createElement('b'), document.createElement('span'));
    tag.firstChild.style.fontWeight = 400;
    $('labels').append(tag);
    return tag;
  });
  const cards = [0, 1, 2].map((i) => {
    const card = document.createElement('div');
    card.className = 'route';
    card.innerHTML = `<kbd>${i + 1}</kbd><b></b><span></span>`;
    $('routes').append(card);
    return card;
  });
  const finds = ['Giants', 'Blooms', 'Letters'].map((name) => {
    const box = document.createElement('div');
    box.innerHTML = '<b></b>';
    box.append(name);
    $('finds').append(box);
    return box.firstChild;
  });
  const point = new THREE.Vector3();
  let toastLeft = 0;
  let frame = 0;

  /** Tags sit over giants' heads; the goal's always shows, others only where there is room. */
  function placeTags(game, camera) {
    const { state, who, shadows } = game;
    const order = GIANTS.map((giant, i) => ({ i, away: Math.hypot(ISLANDS[i].x - who.x, ISLANDS[i].z - who.z) })).sort((a, b) => (b.i === state.target) - (a.i === state.target) || a.away - b.away);
    const used = [];
    const bodies = [];
    for (const { i, away } of order) {
      const tag = tags[i];
      point.set(ISLANDS[i].x, COURT_HEIGHT + GIANTS[i].height - shadows.sink[i] + 11, ISLANDS[i].z).project(camera);
      const x = (point.x * 0.5 + 0.5) * window.innerWidth;
      const y = Math.max(60, (-point.y * 0.5 + 0.5) * window.innerHeight);
      const goal = i === state.target;
      // a giant standing nearer hides the tags of those behind it
      const metre = (window.innerHeight * 0.9) / Math.max(20, away);
      const hidden = !goal && bodies.some((b) => b.away < away && Math.abs(b.x - x) < b.half + 50 && y > b.top - 10);
      if (point.z < 1) bodies.push({ away, x, half: GIANTS[i].height * 0.33 * metre, top: y });
      const clash = used.some((u) => Math.abs(u.x - x) < 165 && Math.abs(u.y - y) < 40);
      const onScreen = point.z < 1 && x > 60 && x < window.innerWidth - 60;
      const overPanels = (x > window.innerWidth - 330 && y < 250) || (x < 410 && y < 320);
      const worthwhile = goal || (away < 1150 && away > 70);
      const show = onScreen && !overPanels && worthwhile && !clash && !hidden;
      tag.style.display = show ? '' : 'none';
      if (!show) continue;
      used.push({ x, y });
      tag.className = `label${goal ? ' goal' : ''}${state.awake[i] ? ' awake' : ''}`;
      setText(tag.firstChild, GIANTS[i].name);
      const post = lettersFor(state, i);
      setText(tag.lastChild, `${Math.round(away / 10) * 10} m${post > 0 ? ', you have its letter' : ''}`);
      tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  }

  return {
    toast(small, text, seconds = 5) {
      $('toast').replaceChildren(...(small ? [Object.assign(document.createElement('small'), { textContent: small })] : []), text);
      toastLeft = seconds;
    },
    update(game, camera, dt) {
      const { state, who, sun, blooms } = game;
      const route = game.route();
      const goal = GIANTS[state.target];
      const bowl = bowlOf(ISLANDS[state.target]);
      setText($('task-kind'), state.awake[state.target] ? 'Travel to' : 'Wake');
      setText($('task-name'), `The ${goal.name}`);
      setText($('task-where'), `${ISLANDS[state.target].name}, ${Math.round(Math.hypot(bowl.x - who.x, bowl.z - who.z))} m`);
      setText(finds[0], `${state.awake.filter(Boolean).length}/16`);
      setText(finds[1], `${blooms.filter((b) => b.found).length}/48`);
      setText(finds[2], `${state.letters.filter((l) => l === 'read').length}/${state.letters.length}`);

      const dial = $('dial').getContext('2d');
      dial.clearRect(0, 0, 300, 300);
      const marked = route?.hour ?? null;
      drawSunDial(dial, 300, sun.hour, marked);
      const off = marked === null ? 0 : hoursBetween(sun.hour, marked);
      const set = Math.abs(off) < 0.1;
      setText($('dial-note'), state.carried ? 'The shadow carries you' : marked === null ? 'Turn the sun' : set ? 'The road is in place' : `Turn the sun to ${clockText(marked)}`);
      $('dial-note').className = (set && marked !== null) || state.carried ? 'set' : '';

      const wax = state.wax / state.waxMost;
      $('wax-body').style.height = `${150 * (state.waxMost / 100)}px`;
      $('wax-fill').style.height = `${wax * 100}%`;
      $('wax-flame').style.bottom = `${150 * (state.waxMost / 100) * 1 + 2}px`;
      const lit = state.offer !== null && state.offer.kind === 'perch';
      setText($('wax-state'), lit ? 'Wax refilling' : who.support === 'shadow' && who.cover >= 0 ? `Riding the ${GIANTS[who.cover].name}'s shadow` : !isDay(sun.hour) ? 'Moonlit: wax holds' : who.cover >= 0 ? `In the ${GIANTS[who.cover].name}'s shade` : 'In the sun: melting');
      $('wax-state').style.color = lit || who.cover >= 0 ? '#9df0c0' : isDay(sun.hour) ? '#ffb27a' : '#a8d8ff';
      setText($('speed'), `${Math.round(Math.hypot(who.vx, who.vz) * 3.6)} km/h`);

      $('hud').classList.toggle('arrived', state.routes.length === 0);
      cards.forEach((card, i) => {
        const way = state.routes[i];
        card.hidden = way === undefined;
        if (way === undefined) return;
        card.className = `route${i === state.chosen ? ' chosen' : ''}`;
        setText(card.children[1], way.title);
        setText(card.children[2], way.kind === 'glide' ? `Any hour, about ${Math.round(way.seconds)} s` : `At ${way.when}, about ${Math.round(way.seconds)} s`);
      });

      const offer = state.finale > 0 ? '' : who.perch >= 0 ? 'Space: leap, then hold to glide' : state.offer?.text ?? (!who.riding && who.grounded && Math.hypot(who.vx, who.vz) < 2 && state.seconds > 6 && state.awake[0] ? 'R: call the moth-cart' : '');
      const node = $('prompt');
      if (node.dataset.text !== offer) {
        node.dataset.text = offer;
        node.replaceChildren();
        const key = who.perch >= 0 ? 'Space' : state.offer !== null ? 'F' : 'R';
        if (offer !== '' && state.offer?.kind !== 'wait') node.append(Object.assign(document.createElement('kbd'), { textContent: key }), ' ');
        if (offer !== '') node.append(offer.replace(/^(Space|R): /, '').replace(/^./, (c) => c.toUpperCase()));
      }
      if (toastLeft > 0) {
        toastLeft -= dt;
        if (toastLeft <= 0) $('toast').replaceChildren();
      }
      placeTags(game, camera);
      if (frame % 3 === 0) liveMap.drawMini($('mini-map'), game);
      frame += 1;
    },
  };
}
