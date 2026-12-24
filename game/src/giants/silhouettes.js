// Turns each carved giant into its silhouette, stored as a distance field: at every point, how many
// metres inside (+) or outside (-) the outline it is. The shaders draw shadows from this field and
// the player's feet stand on the same field, so a shadow is solid exactly where you see it.
export const SHEET = { width: 128, height: 160, metresPerCell: 1.25, limit: 12 };
const SHEET_LEFT = (-SHEET.width * SHEET.metresPerCell) / 2;
const FAR = 1e6;

function fillTriangle(cells, a, b, c) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const maxX = Math.min(SHEET.width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxY = Math.min(SHEET.height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
      const v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      if (u >= -0.001 && v >= -0.001 && u + v <= 1.001) cells[y * SHEET.width + x] = 1;
    }
  }
}

/** Distance in cells to the nearest cell holding `value`, by two sweeps. */
function sweepDistance(cells, value) {
  const { width, height } = SHEET;
  const out = new Float32Array(cells.length);
  for (let i = 0; i < cells.length; i += 1) out[i] = cells[i] === value ? 0 : FAR;
  const relax = (i, x, y, dx, dy, cost) => {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < width && ny >= 0 && ny < height) out[i] = Math.min(out[i], out[ny * width + nx] + cost);
  };
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const i = y * width + x;
    relax(i, x, y, -1, 0, 1); relax(i, x, y, 0, -1, 1); relax(i, x, y, -1, -1, 1.414); relax(i, x, y, 1, -1, 1.414);
  }
  for (let y = height - 1; y >= 0; y -= 1) for (let x = width - 1; x >= 0; x -= 1) {
    const i = y * width + x;
    relax(i, x, y, 1, 0, 1); relax(i, x, y, 0, 1, 1); relax(i, x, y, 1, 1, 1.414); relax(i, x, y, -1, 1, 1.414);
  }
  return out;
}

/** Trace `geometry` as the light sees it: its x and y, flattened. */
export function traceSilhouette(geometry) {
  const { width, height, metresPerCell, limit } = SHEET;
  const cells = new Uint8Array(width * height);
  const position = geometry.attributes.position;
  const corner = (i) => [(position.getX(i) - SHEET_LEFT) / metresPerCell - 0.5, position.getY(i) / metresPerCell - 0.5];
  for (let i = 0; i < position.count; i += 3) fillTriangle(cells, corner(i), corner(i + 1), corner(i + 2));
  const outside = sweepDistance(cells, 1);
  const inside = sweepDistance(cells, 0);
  const bytes = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i += 1) {
    const metres = (cells[i] ? inside[i] - 0.5 : 0.5 - outside[i]) * metresPerCell;
    bytes[i] = Math.round(((Math.max(-limit, Math.min(limit, metres)) / limit) * 0.5 + 0.5) * 255);
  }
  return { bytes, spine: findSpine(cells) };
}

/** Metres inside the outline at `side` metres off the middle and `up` metres above the giant's feet. */
export function insideOutline(trace, side, up) {
  const { width, height, metresPerCell, limit } = SHEET;
  const x = (side - SHEET_LEFT) / metresPerCell - 0.5;
  const y = Math.max(0, up / metresPerCell - 0.5);
  if (x < 0 || x >= width - 1 || y >= height - 1) return -limit;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const i = y0 * width + x0;
  const { bytes } = trace;
  const low = bytes[i] + (bytes[i + 1] - bytes[i]) * (x - x0);
  const high = bytes[i + width] + (bytes[i + width + 1] - bytes[i + width]) * (x - x0);
  return ((low + (high - low) * (y - y0)) / 255 - 0.5) * 2 * limit;
}

const NARROWEST_ROAD = 7;
/** The middle line to ride: for each height, the centre of the widest stretch joined to the one below. Ends where it gets too narrow. */
function findSpine(cells) {
  const { width, height, metresPerCell } = SHEET;
  const spine = [];
  let from = 0;
  let to = width - 1;
  for (let y = 0; y < height; y += 1) {
    let best = null;
    let start = -1;
    for (let x = 0; x <= width; x += 1) {
      const filled = x < width && cells[y * width + x] === 1;
      if (filled && start < 0) start = x;
      if (!filled && start >= 0) {
        if (start <= to && x - 1 >= from && (best === null || x - start > best[1] - best[0])) best = [start, x];
        start = -1;
      }
    }
    if (best === null || (best[1] - best[0]) * metresPerCell < NARROWEST_ROAD) break;
    [from, to] = [best[0], best[1] - 1];
    spine.push(((best[0] + best[1]) / 2) * metresPerCell + SHEET_LEFT);
  }
  return spine;
}

export function spineAt(trace, up) {
  const at = Math.max(0, Math.min(trace.spine.length - 1, up / SHEET.metresPerCell - 0.5));
  const low = Math.floor(at);
  const high = Math.min(trace.spine.length - 1, low + 1);
  return trace.spine[low] + (trace.spine[high] - trace.spine[low]) * (at - low);
}
export const spineTop = (trace) => (trace.spine.length - 1) * SHEET.metresPerCell;
