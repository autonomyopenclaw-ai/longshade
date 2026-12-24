// The map: the same islands, the same shadows at the same hour, seen from above. Turn the sun with
// the map open and the shadows sweep across it, so a route can be read off before it is ridden.
import { BOUNDS, COURT_HEIGHT, ISLANDS, groundHeight, islandNear, pathDistance } from '../world/archipelago.js';
import { GIANTS } from '../giants/sixteenGiants.js';
import { SHEET } from '../giants/silhouettes.js';
import { clockText, isDay, lightAt } from '../sun/turnTheSun.js';
import { homeIsle } from '../discover/shadeBlooms.js';
import { lettersFor } from '../discover/giantsLetters.js';

const CELLS_PER_METRE = 0.42;
export const ROUTE_COLOURS = ['#ffc540', '#ff7d5c', '#7fd4ff'];
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function paintLand() {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((BOUNDS.maxX - BOUNDS.minX) * CELLS_PER_METRE);
  canvas.height = Math.round((BOUNDS.maxZ - BOUNDS.minZ) * CELLS_PER_METRE);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(canvas.width, canvas.height);
  const shades = ISLANDS.map(({ colours }) => ({ sand: channels(colours.sand), low: channels(colours.ground), high: channels(colours.high) }));
  for (let j = 0; j < canvas.height; j += 1) for (let i = 0; i < canvas.width; i += 1) {
    const x = BOUNDS.minX + i / CELLS_PER_METRE;
    const z = BOUNDS.minZ + j / CELLS_PER_METRE;
    const y = groundHeight(x, z);
    if (y < -7) continue;
    const at = (j * canvas.width + i) * 4;
    if (y < 0.2) { image.data.set(y > -2.4 ? [255, 255, 255, 235] : [112, 214, 208, 150], at); continue; }
    const island = islandNear(x, z);
    const shade = shades[island.index];
    const contour = Math.floor(y / 4) !== Math.floor(groundHeight(x + 2.2, z) / 4) || Math.floor(y / 4) !== Math.floor(groundHeight(x, z + 2.2) / 4);
    let colour = y < 3 ? shade.sand : y < 14 ? shade.low : shade.high;
    if (pathDistance(island, x, z) < 4) colour = [255, 243, 214];
    else if (contour && y > 3) colour = colour.map((v) => v * 0.72);
    image.data.set([...colour, 255], at);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** The point a `share` (0 to 1) of the way along a line. */
function pointAlong(points, share) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z));
  let left = lengths.reduce((sum, length) => sum + length, 0) * share;
  for (let i = 0; i < lengths.length; i += 1) {
    if (left <= lengths[i]) {
      const t = left / (lengths[i] || 1);
      return { x: points[i].x + (points[i + 1].x - points[i].x) * t, z: points[i].z + (points[i + 1].z - points[i].z) * t };
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

/** A sealed letter: Wick is carrying one for the giant above it. */
function drawEnvelope(ctx, x, y) {
  ctx.fillStyle = '#fff6e2';
  ctx.strokeStyle = '#241a3c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x - 21, y - 14, 42, 28, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 19, y - 11);
  ctx.lineTo(x, y + 4);
  ctx.lineTo(x + 19, y - 11);
  ctx.stroke();
  ctx.fillStyle = '#e2442f';
  ctx.beginPath();
  ctx.arc(x, y + 4, 6, 0, 7);
  ctx.fill();
}

function stencil(trace, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.width;
  canvas.height = SHEET.height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(SHEET.width, SHEET.height);
  const rgb = channels(colour);
  trace.bytes.forEach((byte, i) => image.data.set([...rgb, Math.max(0, Math.min(255, (byte - 122) * 36))], i * 4));
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function createLiveMap(traces) {
  const land = paintLand();
  const dayShadows = traces.map((trace) => stencil(trace, '#33267c'));
  const icons = { awake: traces.map((t) => stencil(t, '#e2442f')), asleep: traces.map((t) => stencil(t, '#5b4d80')), edge: traces.map((t) => stencil(t, '#fff6e2')) };

  /** Draw the world with (cx, cz) in the middle of a w by h canvas at `scale` pixels a metre. */
  function drawWorld(ctx, w, h, cx, cz, scale, game, { icon = 1, routes = 1 } = {}) {
    const { state, shadows, blooms, sun, who } = game;
    const X = (x) => w / 2 + (x - cx) * scale;
    const Y = (z) => h / 2 + (z - cz) * scale;
    const light = lightAt(sun.hour);
    ctx.fillStyle = isDay(sun.hour) ? '#1c8fb8' : '#1b3f86';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgb(255 255 255 / .1)';
    ctx.lineWidth = 2;
    for (let line = -1200; line <= 1400; line += 200) {
      ctx.beginPath();
      ctx.moveTo(X(line), 0); ctx.lineTo(X(line), h);
      ctx.moveTo(0, Y(line)); ctx.lineTo(w, Y(line));
      ctx.stroke();
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(land, X(BOUNDS.minX), Y(BOUNDS.minZ), (BOUNDS.maxX - BOUNDS.minX) * scale, (BOUNDS.maxZ - BOUNDS.minZ) * scale);
    // shadows, laid down exactly as they lie on the sea
    ctx.globalAlpha = 0.86;
    const cell = SHEET.metresPerCell;
    GIANTS.forEach((_, i) => {
      const home = ISLANDS[i];
      const sunk = shadows.sink[i];
      const first = Math.ceil(Math.max(0, sunk - COURT_HEIGHT + 34 / light.reach) / cell);
      const along = (COURT_HEIGHT - sunk) * light.reach;
      const left = (-SHEET.width * cell) / 2;
      ctx.save();
      ctx.transform(light.sideX * cell * scale, light.sideZ * cell * scale, light.shadowX * light.reach * cell * scale, light.shadowZ * light.reach * cell * scale,
        X(home.x + light.shadowX * along + light.sideX * left), Y(home.z + light.shadowZ * along + light.sideZ * left));
      ctx.drawImage(dayShadows[i], 0, first, SHEET.width, SHEET.height - first, 0, first, SHEET.width, SHEET.height - first);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    for (const bloom of blooms) {
      if (!bloom.found && !state.awake[homeIsle(bloom).index]) continue;
      ctx.beginPath();
      ctx.arc(X(bloom.x), Y(bloom.z), 7 * icon, 0, 7);
      ctx.fillStyle = bloom.found ? '#6d6296' : bloom.moon ? '#a8efff' : '#ffd45c';
      ctx.fill();
      ctx.strokeStyle = '#241a3c';
      ctx.lineWidth = 3 * icon;
      ctx.stroke();
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    state.routes.map((route, i) => [route, i]).sort((a, b) => (a[1] === state.chosen) - (b[1] === state.chosen)).forEach(([route, i]) => {
      const main = i === state.chosen;
      const trace = () => { ctx.beginPath(); route.points.forEach((p, k) => (k ? ctx.lineTo(X(p.x), Y(p.z)) : ctx.moveTo(X(p.x), Y(p.z)))); ctx.stroke(); };
      ctx.lineWidth = (main ? 15 : 11) * routes;
      ctx.strokeStyle = '#241a3c';
      trace();
      ctx.lineWidth = (main ? 8 : 5) * routes;
      ctx.strokeStyle = ROUTE_COLOURS[i];
      if (!main) ctx.setLineDash([16 * routes, 13 * routes]);
      trace();
      ctx.setLineDash([]);
    });
    GIANTS.forEach((giant, i) => {
      const size = (i === state.target ? 0.62 : 0.5) * icon;
      const tall = giant.height / cell;
      const awake = state.awake[i];
      const paintIcon = (sheet, dx, dy) => { ctx.save(); ctx.translate(X(ISLANDS[i].x) + dx, Y(ISLANDS[i].z) + 24 * icon + dy); ctx.scale(size, -size); ctx.drawImage(sheet, 0, 0, SHEET.width, tall + 3, -SHEET.width / 2, 0, SHEET.width, tall + 3); ctx.restore(); };
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) paintIcon(icons.edge[i], dx * icon, dy * icon);
      paintIcon((awake ? icons.awake : icons.asleep)[i], 0, 0);
    });
    ctx.save();
    ctx.translate(X(who.x), Y(who.z));
    ctx.rotate(who.heading + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -21 * icon); ctx.lineTo(14 * icon, 15 * icon); ctx.lineTo(0, 7 * icon); ctx.lineTo(-14 * icon, 15 * icon); ctx.closePath();
    ctx.lineWidth = 9 * icon;
    ctx.strokeStyle = '#241a3c';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
    return { X, Y };
  }

  const word = (ctx, text, x, y, size, colour = '#fff6e2', align = 'center', edge = '#241a3c') => {
    ctx.font = `${size}px Lilita, sans-serif`;
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = edge;
    if (edge) ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
  };

  const BIG = 0.655;
  const SIDE = 400;
  const middle = { x: (BOUNDS.minX + BOUNDS.maxX) / 2 - 8, z: (BOUNDS.minZ + BOUNDS.maxZ) / 2 };

  return {
    drawMini(canvas, game) {
      const ctx = canvas.getContext('2d');
      drawWorld(ctx, canvas.width, canvas.height, game.who.x, game.who.z, 0.46, game, { icon: 1.15, routes: 1 });
    },
    drawFull(canvas, game, drawDial) {
      const ctx = canvas.getContext('2d');
      const { state } = game;
      const wide = canvas.width - SIDE;
      ctx.save();
      ctx.translate(SIDE, 0);
      ctx.beginPath();
      ctx.rect(0, 0, wide, canvas.height);
      ctx.clip();
      const { X, Y } = drawWorld(ctx, wide, canvas.height, middle.x, middle.z, BIG, game, { icon: 1, routes: 1.05 });
      GIANTS.forEach((giant, i) => {
        const x = X(ISLANDS[i].x);
        const y = Y(ISLANDS[i].z) + 62;
        word(ctx, giant.name, x, y, i === state.target ? 40 : 30, i === state.target ? '#ffc540' : '#fff6e2');
        if (lettersFor(state, i) > 0) drawEnvelope(ctx, x, y + 26);
      });
      state.routes.forEach((route, i) => {
        const p = pointAlong(route.points, 0.4 + i * 0.13);
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.z), 23, 0, 7);
        ctx.fillStyle = ROUTE_COLOURS[i];
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#241a3c';
        ctx.stroke();
        word(ctx, String(i + 1), X(p.x), Y(p.z) + 11, 32, '#241a3c', 'center', null);
      });
      ctx.restore();
      // the side panel: the hour, the routes, the finds
      ctx.fillStyle = '#241a3c';
      ctx.fillRect(0, 0, SIDE, canvas.height);
      ctx.save();
      ctx.translate(65, 28);
      drawDial(ctx, 270);
      ctx.restore();
      word(ctx, 'Q  Turn the sun  E', SIDE / 2, 350, 34, '#ffc540', 'center', null);
      const goal = GIANTS[state.target].name;
      word(ctx, state.awake[state.target] ? `To the ${goal}` : `Wake the ${goal}`, 28, 425, 42, '#fff6e2', 'left', null);
      state.routes.forEach((route, i) => {
        const y = 450 + i * 132;
        const main = i === state.chosen;
        ctx.fillStyle = main ? '#fff6e2' : '#3d3063';
        ctx.beginPath();
        ctx.roundRect(24, y, SIDE - 48, 118, 18);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(64, y + 40, 23, 0, 7);
        ctx.fillStyle = ROUTE_COLOURS[i];
        ctx.fill();
        word(ctx, String(i + 1), 64, y + 52, 34, '#241a3c', 'center', null);
        word(ctx, route.title, 98, y + 46, route.title.length > 17 ? 24 : 29, main ? '#241a3c' : '#fff6e2', 'left', null);
        word(ctx, route.kind === 'glide' ? `${Math.round(route.metres)} m through the air` : `At ${clockText(route.hour)}, ${Math.round(route.metres)} m`, 98, y + 76, 25, main ? '#8a4a1c' : '#c9bce6', 'left', null);
        word(ctx, `About ${Math.round(route.seconds)} s`, 98, y + 104, 23, main ? '#5b4d80' : '#a99bcf', 'left', null);
      });
      const found = [['Giants awake', state.awake.filter(Boolean).length, 16], ['Shade blooms', game.blooms.filter((b) => b.found).length, 48], ['Letters read', state.letters.filter((l) => l === 'read').length, state.letters.length]];
      found.forEach(([name, count, all], i) => {
        word(ctx, name, 28, 910 + i * 54, 32, '#c9bce6', 'left', null);
        word(ctx, `${count}/${all}`, SIDE - 28, 910 + i * 54, 36, '#fff6e2', 'right', null);
      });
      word(ctx, 'Dark shapes are roads at this hour', SIDE / 2, 1086, 23, '#c9bce6', 'center', null);
      word(ctx, 'Click a giant to head there', SIDE / 2, 1122, 27, '#ffc540', 'center', null);
      word(ctx, 'M to close', SIDE / 2, 1162, 27, '#a99bcf', 'center', null);
      return (px, py) => {
        let best = -1;
        let nearest = 90;
        GIANTS.forEach((_, i) => {
          const gap = Math.hypot(px - SIDE - X(ISLANDS[i].x), py - Y(ISLANDS[i].z));
          if (gap < nearest) [best, nearest] = [i, gap];
        });
        return best;
      };
    },
  };
}
