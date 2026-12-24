// The sea, and the giants' shadows lying on it as solid roads: deep violet, bright at the rim, with
// ripples of light running outward from the giant that casts them.
import * as THREE from '../../vendor/three.module.min.js';
import { BOUNDS, groundHeight } from './archipelago.js';
import { SHADOW_LOOKUP, shadowUniforms } from './paint.js';

export const CHART = { width: 516, height: 362 };
/** Height of the ground over the whole world, one byte a cell (a quarter metre a step, 20 m of seabed below 0). */
export function chartGround() {
  const bytes = new Uint8Array(CHART.width * CHART.height);
  for (let j = 0; j < CHART.height; j += 1) for (let i = 0; i < CHART.width; i += 1) {
    const x = BOUNDS.minX + ((i + 0.5) / CHART.width) * (BOUNDS.maxX - BOUNDS.minX);
    const z = BOUNDS.minZ + ((j + 0.5) / CHART.height) * (BOUNDS.maxZ - BOUNDS.minZ);
    bytes[j * CHART.width + i] = Math.max(0, Math.min(255, Math.round((groundHeight(x, z) + 20) * 4)));
  }
  return bytes;
}

export function createSea(chart) {
  const ground = new THREE.DataTexture(chart, CHART.width, CHART.height, THREE.RedFormat);
  ground.minFilter = THREE.LinearFilter;
  ground.magFilter = THREE.LinearFilter;
  ground.unpackAlignment = 1;
  ground.needsUpdate = true;
  const uniforms = {
    ...shadowUniforms,
    uGround: { value: ground },
    uCorner: { value: new THREE.Vector4(BOUNDS.minX, BOUNDS.minZ, BOUNDS.maxX - BOUNDS.minX, BOUNDS.maxZ - BOUNDS.minZ) },
    uDeep: { value: new THREE.Vector3() }, uShallow: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector3() }, uTop: { value: new THREE.Vector3() },
    uLight: { value: new THREE.Vector3() }, uRoad: { value: new THREE.Vector3() }, uToLight: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector2(500, 3200) },
    uRider: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vPlace; void main() { vec4 place = modelMatrix * vec4(position, 1.0); vPlace = place.xyz; gl_Position = projectionMatrix * viewMatrix * place; }',
    fragmentShader: /* glsl */ `
      varying vec3 vPlace;
      ${SHADOW_LOOKUP}
      uniform sampler2D uGround;
      uniform vec4 uCorner;
      uniform vec3 uDeep, uShallow, uLow, uTop, uLight, uRoad, uToLight, uRider;
      uniform vec2 uFog;
      uniform float uTime, uNight;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 toEye = cameraPosition - vPlace;
        float away = length(toEye);
        vec3 look = toEye / away;
        float calm = exp(-away * 0.0035);
        float ground = texture2D(uGround, (vPlace.xz - uCorner.xy) / uCorner.zw).r * 63.75 - 20.0;
        float shoal = smoothstep(-17.0, -1.0, ground);
        vec3 water = mix(uDeep, uShallow, shoal * 0.85);
        vec2 drift = vPlace.xz * 0.05 + vec2(uTime * 0.12, uTime * 0.07);
        float swell = noise(drift) * 0.6 + noise(drift * 2.7 - uTime * 0.1) * 0.4;
        water *= 0.93 + 0.14 * smoothstep(0.35, 0.7, swell) * calm + 0.03;
        float streak = smoothstep(0.72, 0.77, noise(vec2(vPlace.x * 0.035 + uTime * 0.1, vPlace.z * 0.16)));
        water += streak * 0.07 * exp(-away * 0.0018);
        float glance = pow(1.0 - max(look.y, 0.0), 4.0);
        water = mix(water, mix(uLow, uTop, 0.3), glance * 0.62);
        vec3 bounce = reflect(-look, normalize(vec3((noise(vPlace.xz * 0.22 + uTime * 0.5) - 0.5) * 0.2, 1.0, (noise(vPlace.zx * 0.25 - uTime * 0.45) - 0.5) * 0.2)));
        float glint = pow(max(dot(bounce, uToLight), 0.0), 90.0);
        water += uLight * smoothstep(0.25, 0.6, glint) * 0.75;
        // surf: a white lip on the shore and one wave rolling in
        float lip = smoothstep(-1.5, -0.7, ground + (noise(vPlace.xz * 0.16 + uTime * 0.15) - 0.5) * 1.5);
        float roll = fract(uTime * 0.09);
        float wave = smoothstep(0.6, 0.0, abs(ground + 9.0 - roll * 8.0 + (noise(vPlace.xz * 0.09) - 0.5) * 2.5)) * sin(roll * 3.14159);
        water = mix(water, vec3(1.0) * (1.0 - 0.4 * uNight), clamp(lip * 0.9 + wave * 0.2, 0.0, 1.0));
        // shadow roads
        vec2 road;
        float inside = giantShadow(vec3(vPlace.x, 0.0, vPlace.z), -1, road);
        float edge = fwidth(inside) * 0.8 + 0.06;
        float on = smoothstep(-edge, edge, inside);
        vec3 rim = mix(vec3(1.0, 0.72, 0.35), vec3(0.45, 0.85, 1.0), uNight);
        vec3 slab = mix(uRoad, uRoad * 1.9 + 0.05, glance * 0.45);
        float pulse = fract(road.x / 34.0 - uTime * 0.35);
        float ripple = smoothstep(0.1, 0.0, abs(pulse - 0.5 + abs(road.y) * 0.006));
        slab += rim * ripple * 0.2 * smoothstep(1.0, 5.0, inside);
        slab += rim * 0.06 * noise(road * 0.35);
        slab += rim * 0.5 * exp(-length(vPlace.xz - uRider.xy) * 0.16) * uRider.z;
        float line = smoothstep(1.5 + edge, 0.6, abs(inside - 1.1));
        vec3 colour = mix(water, slab, on * 0.95);
        float near = smoothstep(1900.0, 500.0, away);
        colour = mix(colour, rim, line * 0.92 * near * smoothstep(-0.3, 0.3, inside));
        colour += rim * 0.35 * smoothstep(-6.0, 0.0, inside) * (1.0 - on) * near;
        colour = mix(colour, uLow, smoothstep(uFog.x, uFog.y, away));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
