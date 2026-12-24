// Wick, a candle in a travelling cloak, and the moth-cart: two tall wheels, a seat, and Dusty, a
// large moth who will follow a flame anywhere.
import * as THREE from '../../vendor/three.module.min.js';
import { Clay, bands, blend, smoothedNormals } from '../world/clay.js';
import { inkShell, paint } from '../world/paint.js';

const CLOAK = '#e2442f';
const GOLD = '#f7bd3a';
const ink = inkShell('#241a3c', 1.1);

function part(clay, material = paint()) {
  const geometry = clay.geometry();
  const mesh = new THREE.Mesh(geometry, material);
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', geometry.attributes.position);
  shell.setAttribute('normal', smoothedNormals(geometry));
  mesh.castShadow = true;
  mesh.add(new THREE.Mesh(shell, ink));
  return mesh;
}

function modelWick() {
  const wick = new THREE.Group();
  const body = part(new Clay()
    .lathe([[0, 0.45], [0.95, 0.45], [0.86, 0.9], [0.6, 1.7], [0.5, 2.05]], (x, y) => (y < 0.62 ? GOLD : blend('#b32a2c', CLOAK, y / 1.6)))
    .lathe([[0.5, 1.9], [0.54, 2.1], [0.52, 3.1], [0.45, 3.28], [0.2, 3.3], [0, 3.25]], (x, y) => blend('#ffe2bd', '#fffaf0', (y - 1.9) / 1.2))
    .ring(0, 2.02, 0, 0.55, 0.19, '#2f7f86', [Math.PI / 2, 0, 0])
    .ball(0.5, 2.8, 0.12, 0.13, 0.32, 0.13, '#fffaf0').ball(-0.42, 2.9, 0.26, 0.12, 0.26, 0.12, '#fffaf0')
    .ball(-0.19, 2.66, 0.48, 0.09, 0.14, 0.06, '#2b2145').ball(0.19, 2.66, 0.48, 0.09, 0.14, 0.06, '#2b2145')
    .ball(-0.33, 2.48, 0.42, 0.1, 0.06, 0.05, '#f58a83').ball(0.33, 2.48, 0.42, 0.1, 0.06, 0.05, '#f58a83')
    .box(0, 1.35, -0.72, 0.85, 0.85, 0.42, '#8a5a3a').box(0, 1.6, -0.9, 0.9, 0.26, 0.2, GOLD)
    .drum(0, 3.4, 0, 0.05, 0.05, 0.3, '#2b2145'));
  const feet = [-1, 1].map((side) => {
    const foot = part(new Clay().ball(0, 0.2, 0.12, 0.27, 0.22, 0.42, '#5a2f3a'));
    foot.position.x = side * 0.36;
    wick.add(foot);
    return foot;
  });
  const scarf = part(new Clay().box(0, 0, -0.65, 0.34, 0.1, 1.3, bands(['#2f7f86', '#ffe9bf'], 1)));
  scarf.position.set(0.2, 2.05, -0.4);
  const flame = new THREE.Mesh(new Clay().lathe([[0, 0], [0.24, 0.16], [0.27, 0.36], [0.14, 0.74], [0, 1.15]], (x, y) => blend('#ff8a2a', '#fff6b8', y / 0.7)).geometry(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  flame.position.y = 3.45;
  wick.add(body, scarf, flame);
  return { wick, feet, scarf, flame };
}

function modelWheel() {
  const clay = new Clay().ring(0, 0, 0, 1.35, 0.17, '#5a2f3a').ring(0, 0, 0, 1.18, 0.08, GOLD).ball(0, 0, 0, 0.3, 0.3, 0.26, GOLD);
  for (let i = 0; i < 6; i += 1) clay.box(0, 0, 0, 0.12, 2.5, 0.1, '#ffe9bf', [0, 0, (i * Math.PI) / 6]);
  return part(clay);
}

function modelMoth() {
  const moth = new THREE.Group();
  const fur = '#f3e2c4';
  moth.add(part(new Clay()
    .ball(0, 0, 0, 0.72, 0.68, 0.85, fur).ball(0, -0.1, -1.25, 0.52, 0.48, 1.15, (x, y, z) => (Math.floor((z + 1) * 3) % 2 ? '#c98a5c' : fur))
    .ball(0, 0.18, 0.95, 0.55, 0.5, 0.5, fur).ball(-0.36, 0.25, 1.22, 0.23, 0.26, 0.2, '#2b2145').ball(0.36, 0.25, 1.22, 0.23, 0.26, 0.2, '#2b2145')
    .drum(-0.32, 0.88, 1.2, 0.06, 0.2, 1, '#c98a5c', [0.5, 0, 0.4], 6).drum(0.32, 0.88, 1.2, 0.06, 0.2, 1, '#c98a5c', [0.5, 0, -0.4], 6)));
  const wings = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    const edge = (points) => points.map(([x, y]) => [x * side, y]);
    const clay = new Clay()
      .slab(edge([[0.2, 0.5], [1.7, 1.7], [3.7, 2.1], [4, 0.9], [2.9, -0.3], [0.5, -0.35]]), 0.16, (x) => blend('#f2a24a', '#e2553f', Math.abs(x) / 4), [0, 0, 0], [Math.PI / 2, 0, 0])
      .slab(edge([[0.3, -0.2], [2.4, -0.4], [2.7, -1.6], [1.7, -2.5], [0.6, -1.4]]), 0.14, '#f7c56a', [0, -0.05, 0], [Math.PI / 2, 0, 0])
      .ball(side * 2.75, 0.03, 0.95, 0.56, 0.16, 0.56, '#fff3d0').ball(side * 2.75, 0.07, 0.95, 0.32, 0.17, 0.32, '#3b2a6e')
      .ball(side * 1.75, 0, -1.35, 0.36, 0.16, 0.36, '#3b2a6e');
    hinge.add(part(clay));
    hinge.position.set(side * 0.35, 0.35, 0);
    moth.add(hinge);
    return hinge;
  });
  return { moth, wings };
}

export function createWickAndMoth() {
  const group = new THREE.Group();
  const { wick, feet, scarf, flame } = modelWick();
  const cart = new THREE.Group();
  const frame = part(new Clay()
    .slab([[-1, 0.9], [1, 0.9], [1.15, 1.6], [0, 1.9], [-1.15, 1.6]], 0.3, CLOAK, [0, 0, -1])
    .box(0, 0.95, -0.25, 2, 0.24, 1.7, '#8a5a3a').box(0, 1.15, -0.3, 1.5, 0.24, 1.1, GOLD)
    .drum(-0.75, 1.15, 1.75, 0.1, 0.07, 3.2, '#8a5a3a', [Math.PI / 2 - 0.16, 0, 0], 8).drum(0.75, 1.15, 1.75, 0.1, 0.07, 3.2, '#8a5a3a', [Math.PI / 2 - 0.16, 0, 0], 8)
    .drum(0, 1.3, -0.3, 0.11, 0.11, 3.3, '#5a2f3a', [0, 0, Math.PI / 2], 8)
    .drum(1.05, 2.4, -1.05, 0.06, 0.06, 2.2, '#8a5a3a', undefined, 6).ball(1.05, 3.45, -1.05, 0.26, 0.34, 0.26, '#ffd870'));
  const wheels = [-1, 1].map((side) => {
    const wheel = modelWheel();
    wheel.rotation.y = Math.PI / 2;
    const axle = new THREE.Group();
    axle.position.set(side * 1.5, 1.38, -0.3);
    axle.add(wheel);
    cart.add(axle);
    return axle;
  });
  const { moth, wings } = modelMoth();
  moth.position.set(0, 2.1, 3.5);
  cart.add(frame, moth);
  group.add(wick, cart);
  const glow = new THREE.PointLight('#ffb45c', 0, 42, 1.4);
  glow.position.y = 4.6;
  group.add(glow);

  return {
    group,
    update(who, night, wax, time, dt) {
      group.position.set(who.x, who.y, who.z);
      group.rotation.set(0, Math.PI / 2 - who.heading, 0);
      const speed = Math.hypot(who.vx, who.vz);
      const riding = who.riding && who.perch < 0 ? true : who.riding;
      cart.visible = riding;
      const bob = who.grounded ? Math.sin(who.stride * 0.55) * Math.min(1, speed / 9) : 0;
      wick.position.set(0, riding ? 0.95 : Math.abs(bob) * 0.28, riding ? -0.35 : 0);
      wick.rotation.set(riding ? -0.05 : Math.min(0.22, speed * 0.018), 0, riding ? 0 : bob * 0.07);
      wick.scale.setScalar(riding ? 0.88 : 1);
      feet.forEach((foot, i) => {
        const swing = Math.sin(who.stride * 0.55 + i * Math.PI);
        foot.position.z = riding ? 0.45 : swing * 0.5 * Math.min(1, speed / 6);
        foot.position.y = riding ? 0.15 : Math.max(0, Math.cos(who.stride * 0.55 + i * Math.PI)) * 0.3 * Math.min(1, speed / 6);
      });
      scarf.rotation.set(0.25 + Math.sin(time * 7) * 0.12 - Math.min(0.5, speed * 0.02), Math.sin(time * 5) * 0.15, 0);
      flame.scale.set(1, (0.65 + 0.55 * wax) * (1 + Math.sin(time * 17) * 0.09), 1);
      flame.rotation.x = -Math.min(0.75, speed * 0.028);
      cart.rotation.z = -who.lean * 0.13;
      cart.rotation.x = who.grounded ? 0 : who.vy * -0.02;
      wheels.forEach((axle) => { axle.children[0].rotation.x = 0; axle.rotation.x += (speed / 1.4) * dt; });
      const beat = who.gliding ? Math.sin(time * 6) * 0.22 + 0.12 : Math.sin(time * (8 + speed * 0.35)) * 0.5 + 0.25;
      wings[0].rotation.z = -beat;
      wings[1].rotation.z = beat;
      const spread = who.gliding || who.perch >= 0 ? 1.65 : 1;
      wings.forEach((wing) => { wing.scale.x += (spread - wing.scale.x) * Math.min(1, dt * 8); });
      moth.position.y = 2.15 + Math.sin(time * 3) * 0.12;
      glow.intensity = night * 26 * (0.8 + 0.2 * Math.sin(time * 13));
    },
  };
}
