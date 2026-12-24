// Small lively things: sparks and spray, and the shade blooms riding on the sea.
import * as THREE from '../../vendor/three.module.min.js';
import { Clay, blend } from './clay.js';
import { paint } from './paint.js';

const MOST = 420;

export function createSparks() {
  const geometry = new THREE.BufferGeometry();
  const places = new Float32Array(MOST * 3).fill(-999);
  const colours = new Float32Array(MOST * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, map: roundDot(), alphaTest: 0.5 }));
  points.frustumCulled = false;
  const live = Array.from({ length: MOST }, () => ({ life: 0, vx: 0, vy: 0, vz: 0, fall: 0 }));
  const tint = new THREE.Color();
  let next = 0;
  return {
    points,
    burst(x, y, z, count, colour, { speed = 8, up = 6, life = 0.9, fall = 18 } = {}) {
      tint.set(colour);
      for (let n = 0; n < count; n += 1) {
        const i = next;
        next = (next + 1) % MOST;
        const angle = Math.random() * Math.PI * 2;
        const push = Math.random() * speed;
        places.set([x, y, z], i * 3);
        tint.toArray(colours, i * 3);
        live[i] = { life: life * (0.5 + Math.random() * 0.5), vx: Math.cos(angle) * push, vz: Math.sin(angle) * push, vy: up * (0.4 + Math.random() * 0.6), fall };
      }
    },
    update(dt) {
      live.forEach((spark, i) => {
        if (spark.life <= 0) return;
        spark.life -= dt;
        spark.vy -= spark.fall * dt;
        places[i * 3] += spark.vx * dt;
        places[i * 3 + 1] += spark.vy * dt;
        places[i * 3 + 2] += spark.vz * dt;
        if (spark.life <= 0) places[i * 3 + 1] = -999;
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}

function roundDot() {
  const size = 32;
  const bytes = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i += 1) bytes[i * 4 + 3] = Math.hypot((i % size) - 15.5, Math.floor(i / size) - 15.5) < 15 ? 255 : 0;
  const texture = new THREE.DataTexture(bytes, size, size);
  texture.needsUpdate = true;
  return texture;
}

export function createBloomMeshes(blooms) {
  const group = new THREE.Group();
  const material = paint({ glow: 1.1 });
  const make = (low, high, heart) => {
    const petals = new Clay();
    for (let ring = 0; ring < 2; ring += 1) for (let i = 0; i < 8; i += 1) {
      const angle = i * 0.785 + ring * 0.39;
      const lean = ring ? 0.75 : 1.15;
      petals.ball(Math.cos(angle) * (ring ? 1.1 : 1.9), ring ? 1.25 : 0.7, Math.sin(angle) * (ring ? 1.1 : 1.9), 0.62, 1.5, 0.24, (x, y) => blend(low, high, y * 0.5 + 0.5), [0, 0, 0].map((_, k) => [Math.sin(angle) * lean, Math.PI / 2 - angle, -Math.cos(angle) * lean][k]));
    }
    petals.ball(0, 1, 0, 0.75, 0.6, 0.75, heart);
    return petals.geometry();
  };
  const sunPetals = make('#ff8a3c', '#ffe07a', '#e2442f');
  const moonPetals = make('#4a63e0', '#a8efff', '#fff3b0');
  const pad = (colour) => new Clay().drum(0, 0.18, 0, 3.4, 3.2, 0.36, colour, undefined, 18).ball(0, 1, 0, 0.85, 1.25, 0.85, '#6fae6a').geometry();
  const pads = [pad('#3f9d5b'), pad('#3e7fa8')];
  const meshes = blooms.map((bloom) => {
    const holder = new THREE.Group();
    const petals = new THREE.Mesh(bloom.moon ? moonPetals : sunPetals, material);
    holder.add(new THREE.Mesh(pads[bloom.moon ? 1 : 0], material), petals);
    holder.position.set(bloom.x, 0.1, bloom.z);
    group.add(holder);
    return { holder, petals };
  });
  return {
    group,
    update(time) {
      blooms.forEach((bloom, i) => {
        const { holder, petals } = meshes[i];
        holder.visible = !bloom.found;
        petals.scale.setScalar(Math.max(0.001, bloom.open * 1.3));
        petals.visible = bloom.open > 0.02;
        holder.rotation.y = time * 0.15 + i;
        holder.position.y = 0.1 + Math.sin(time * 1.3 + i) * 0.12;
      });
    },
  };
}
