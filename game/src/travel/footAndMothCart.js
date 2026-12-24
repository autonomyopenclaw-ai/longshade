// How Wick moves: a springy trot on foot, and the moth-cart, a light two-wheeler that carries
// momentum, slides a little in turns, runs faster in shade, and glides when its moth opens its wings.
import { COURT_HEIGHT, COURT_RADIUS, groundHeight, islandNear } from '../world/archipelago.js';

export const ROAD_HEIGHT = 0.4;
const GRAVITY = 26;
const FOOT = { speed: 8.5, run: 13, grip: 11, jump: 9.5 };
const CART = { push: 15, brake: 26, top: 25, shadeTop: 34, dashTop: 44, steer: 1.75, grip: 4.2, jump: 9, glideSink: 6.3, glideSpeed: 27 };
/** Seconds you can skim over open sea before it puts you out. */
const SKIM_SECONDS = 0.85;

export function createTraveller(x, z) {
  return { x, z, y: groundHeight(x, z), vx: 0, vy: 0, vz: 0, heading: -Math.PI / 2, lean: 0, riding: false, grounded: true, gliding: false, skim: 0, support: 'land', cover: -1, stride: 0, perch: -1 };
}

const approach = (value, target, amount) => (value < target ? Math.min(target, value + amount) : Math.max(target, value - amount));
const turnToward = (from, to, amount) => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-amount, Math.min(amount, gap));
};

function moveOnFoot(who, input, dt) {
  const length = Math.hypot(input.right, input.ahead);
  let wantX = 0;
  let wantZ = 0;
  if (length > 0) {
    const speed = (input.dash ? FOOT.run : FOOT.speed) / Math.max(1, length);
    wantX = (Math.cos(input.look) * input.ahead - Math.sin(input.look) * input.right) * speed;
    wantZ = (Math.sin(input.look) * input.ahead + Math.cos(input.look) * input.right) * speed;
    who.heading = turnToward(who.heading, Math.atan2(wantZ, wantX), dt * 11);
  }
  const grip = 1 - Math.exp(-dt * (who.grounded ? FOOT.grip : 2.5));
  who.vx += (wantX - who.vx) * grip;
  who.vz += (wantZ - who.vz) * grip;
}

function driveCart(who, input, dt, shaded) {
  const alongX = Math.cos(who.heading);
  const alongZ = Math.sin(who.heading);
  let forward = who.vx * alongX + who.vz * alongZ;
  let slide = -who.vx * alongZ + who.vz * alongX;
  if (who.gliding) forward = approach(forward, CART.glideSpeed + input.ahead * 5, dt * 9);
  else if (who.grounded) {
    const top = input.dash ? CART.dashTop : shaded ? CART.shadeTop : CART.top;
    if (input.ahead > 0) forward = approach(forward, top, dt * (forward > top ? 8 : CART.push * (1.25 - (0.7 * forward) / top)));
    else if (input.ahead < 0) forward = approach(forward, -7, dt * CART.brake);
    else forward = approach(forward, 0, dt * 5);
    slide *= Math.exp(-dt * CART.grip);
  }
  const bite = Math.min(1, Math.abs(forward) / 9) * (forward < 0 ? -1 : 1) * (1 - 0.35 * Math.min(1, Math.abs(forward) / CART.dashTop));
  who.heading += input.right * CART.steer * bite * dt * (who.grounded ? 1 : 0.75);
  who.lean += (input.right * Math.min(1, Math.abs(forward) / 22) - who.lean) * Math.min(1, dt * 7);
  who.vx = alongX * forward - alongZ * slide;
  who.vz = alongZ * forward + alongX * slide;
}

/** Keep out of the giant itself. */
function pushOffGiant(who) {
  const island = islandNear(who.x, who.z);
  if (island === null || who.y > COURT_HEIGHT + 60) return;
  const dx = who.x - island.x;
  const dz = who.z - island.z;
  const distance = Math.hypot(dx, dz) || 1;
  const keep = COURT_RADIUS - 6;
  if (distance < keep) {
    who.x = island.x + (dx / distance) * keep;
    who.z = island.z + (dz / distance) * keep;
  }
}

/** One step of movement. `coverAt(x, y, z)` says which giant's shadow is there. Returns 'dunked', 'landed', 'jumped' or null. */
export function travel(who, input, dt, coverAt) {
  if (who.riding) driveCart(who, input, dt, who.cover >= 0);
  else moveOnFoot(who, input, dt);
  let happened = null;
  if (input.jump && who.grounded) {
    who.vy = (who.riding ? CART.jump : FOOT.jump) + Math.max(0, who.vy * 0.4);
    who.grounded = false;
    happened = 'jumped';
  }
  who.x += who.vx * dt;
  who.z += who.vz * dt;
  pushOffGiant(who);

  const land = groundHeight(who.x, who.z);
  who.cover = coverAt(who.x, Math.max(0, land), who.z);
  const onRoad = land <= ROAD_HEIGHT && who.cover >= 0;
  const floor = land > 0.1 ? Math.max(land, onRoad ? ROAD_HEIGHT : land) : ROAD_HEIGHT;
  who.support = land > 0.1 ? 'land' : onRoad ? 'shadow' : 'sea';

  who.gliding = who.riding && !who.grounded && input.glide && who.vy < 3;
  who.vy -= GRAVITY * dt * (who.gliding ? 0.45 : 1);
  if (who.gliding) who.vy = Math.max(who.vy, -CART.glideSink);
  const fall = who.y + who.vy * dt;
  const hugging = who.grounded && who.vy <= 0 && who.y - floor < 1.1 + Math.hypot(who.vx, who.vz) * dt * 0.9;
  if (fall <= floor || hugging) {
    if (!who.grounded) happened = 'landed';
    who.vy = who.grounded && floor > who.y ? Math.min(9, (floor - who.y) / dt) * 0.5 : 0;
    who.y = floor;
    who.grounded = true;
  } else {
    who.y = fall;
    who.grounded = false;
  }
  if (who.grounded) who.stride += Math.hypot(who.vx, who.vz) * dt;

  if (who.support === 'sea' && who.grounded) {
    who.skim += dt;
    const drag = Math.exp(-dt * 0.9);
    who.vx *= drag;
    who.vz *= drag;
    if (who.skim > SKIM_SECONDS) happened = 'dunked';
  } else who.skim = Math.max(0, who.skim - dt * 2);
  return happened;
}
