// Paint for everything solid: soft toon steps, plus the giants' shadows falling across it. The
// shadow test is the same silhouette lookup the player's feet use, done per pixel.
import * as THREE from '../../vendor/three.module.min.js';
import { COURT_HEIGHT, ISLANDS } from './archipelago.js';
import { GIANTS } from '../giants/sixteenGiants.js';
import { SHEET } from '../giants/silhouettes.js';

export const shadowUniforms = {
  uGiants: { value: GIANTS.map((_, i) => new THREE.Vector4(ISLANDS[i].x, ISLANDS[i].z, 0, GIANTS[i].height)) },
  uOutlines: { value: null },
  uAway: { value: new THREE.Vector2(1, 0) },
  uSide: { value: new THREE.Vector2(0, 1) },
  uReach: { value: 3 },
  uNight: { value: 0 },
  uTime: { value: 0 },
};

export function loadOutlines(traces) {
  const { width, height } = SHEET;
  const bytes = new Uint8Array(width * height * traces.length);
  traces.forEach((trace, i) => bytes.set(trace.bytes, i * width * height));
  const texture = new THREE.DataArrayTexture(bytes, width, height, traces.length);
  texture.format = THREE.RedFormat;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  shadowUniforms.uOutlines.value = texture;
}

/** GLSL: metres inside the deepest giant's shadow at `p`; `road` gets that giant's (metres along, metres to side). */
export const SHADOW_LOOKUP = /* glsl */ `
  uniform vec4 uGiants[${GIANTS.length}];
  uniform mediump sampler2DArray uOutlines;
  uniform vec2 uAway;
  uniform vec2 uSide;
  uniform float uReach;
  float giantShadow(vec3 p, int self, out vec2 road) {
    float deepest = -${SHEET.limit.toFixed(1)};
    road = vec2(0.0);
    for (int i = 0; i < ${GIANTS.length}; i++) {
      if (i == self) continue;
      vec2 off = p.xz - uGiants[i].xy;
      float along = dot(off, uAway);
      float side = dot(off, uSide);
      if (along < 4.0 || abs(side) > 78.0) continue;
      float up = p.y - ${COURT_HEIGHT.toFixed(1)} + along / uReach + uGiants[i].z;
      if (up < 0.0 || up > uGiants[i].w + 12.0) continue;
      vec2 uv = vec2(side / ${(SHEET.width * SHEET.metresPerCell).toFixed(1)} + 0.5, up / ${(SHEET.height * SHEET.metresPerCell).toFixed(1)});
      float inside = (textureLod(uOutlines, vec3(uv, float(i)), 0.0).r - 0.5) * ${(SHEET.limit * 2).toFixed(1)};
      if (inside > deepest) { deepest = inside; road = vec2(along, side); }
    }
    return deepest;
  }
`;

const steps = new THREE.DataTexture(new Uint8Array([105, 150, 215, 240, 255]), 5, 1, THREE.RedFormat);
steps.minFilter = THREE.LinearFilter;
steps.magFilter = THREE.LinearFilter;
steps.needsUpdate = true;

/** A painted material the giants' shadows fall on. `self` is a giant's own number, so it does not shade itself. */
export function paint({ toon = true, self = -1, glow = 0, sway = 0, ...options } = {}) {
  const material = toon ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps, ...options }) : new THREE.MeshLambertMaterial({ vertexColors: true, ...options });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shadowUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${sway > 0 ? `#ifdef USE_INSTANCING
          transformed.x += sin(uTime * 1.6 + instanceMatrix[3].x * 0.3 + instanceMatrix[3].z * 0.2) * position.y * ${sway.toFixed(3)};
        #endif` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        vPlace = (modelMatrix * place).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\nuniform float uNight;\n${SHADOW_LOOKUP}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec2 road;
        float inside = giantShadow(vPlace, ${self}, road);
        float shade = smoothstep(-0.5, 0.5, inside);
        reflectedLight.directDiffuse *= 1.0 - 0.94 * shade;
        reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.66, 0.56, 0.95), shade);
        ${glow > 0 ? `reflectedLight.indirectDiffuse += diffuseColor.rgb * ${glow.toFixed(2)} * (0.25 + uNight);` : ''}`);
  };
  material.customProgramCacheKey = () => `${toon}|${self}|${glow}|${sway}`;
  return material;
}

/** The dark line round big shapes: a shell pushed out along smoothed normals, always about as thick on screen. */
export function inkShell(colour = '#241a3c', thickness = 1) {
  const material = new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = position;
      float away = length(cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz);
      transformed += normal * clamp(away * 0.0017, 0.012, 1.1) * ${thickness.toFixed(2)};`);
  };
  material.customProgramCacheKey = () => `ink${thickness}`;
  return material;
}
