// The sky: a painted gradient, drifting cloud banks, stars, and the one great light with its ring of
// hour marks, gold by day and blue by night.
import * as THREE from '../../vendor/three.module.min.js';

export function createSky() {
  const uniforms = {
    uTop: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3() },
    uToLight: { value: new THREE.Vector3(1, 0, 0) }, uStars: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uHour: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vWay;
      uniform vec3 uTop, uLow, uLight, uToLight;
      uniform float uStars, uNight, uTime, uHour;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 way = normalize(vWay);
        float up = max(way.y, 0.0);
        vec3 colour = mix(uLow, uTop, pow(smoothstep(0.0, 0.62, up), 0.7));
        float facing = dot(way, uToLight);
        colour += uLight * 0.28 * pow(max(facing, 0.0), 6.0) * (1.0 - 0.5 * uNight);
        vec3 across = normalize(cross(vec3(0, 1, 0), uToLight));
        vec2 disc = vec2(dot(way, across), dot(way, cross(uToLight, across)));
        float r = length(disc) * (facing > 0.0 ? 1.0 : 99.0);
        // stars
        vec2 grid = vec2(atan(way.z, way.x) * 60.0, way.y * 75.0);
        vec2 cell = floor(grid);
        float star = step(0.955, hash(cell)) * smoothstep(0.24, 0.05, length(fract(grid) - 0.5));
        colour += star * uStars * smoothstep(0.05, 0.3, up) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 3.0) * 40.0));
        // the light, its hour marks turning with the day
        vec3 face = mix(vec3(1.0, 0.95, 0.72), vec3(0.88, 0.93, 1.0), uNight);
        float turn = atan(disc.y, disc.x) + uHour * 0.2618;
        float marks = smoothstep(0.35, 0.2, abs(fract(turn / 0.2618) - 0.5)) * smoothstep(0.106, 0.109, r) * smoothstep(0.133, 0.130, r);
        float halo = smoothstep(0.004, 0.0, abs(r - 0.146));
        colour = mix(colour, face, clamp(marks * 0.85 + halo * 0.7, 0.0, 1.0));
        colour = mix(colour, face, smoothstep(0.0905, 0.088, r));
        float bite = smoothstep(0.079, 0.082, length(disc - vec2(0.036, 0.022)));
        colour = mix(colour, mix(uTop, face, 0.35), (1.0 - bite) * uNight * smoothstep(0.0905, 0.088, r));
        // flat-bottomed cloud banks
        vec2 sky = way.xz / (up + 0.22) * 1.35 + uTime * 0.004;
        float puff = noise(sky * 1.6) * 0.6 + noise(sky * 3.7) * 0.28 + noise(sky * 8.0) * 0.12;
        float bank = smoothstep(0.56, 0.6, puff) * smoothstep(0.03, 0.14, up) * smoothstep(0.85, 0.4, up);
        vec3 white = mix(mix(vec3(1.0), uLight, 0.35), uLow * 1.25, 0.35 + 0.35 * uNight);
        colour = mix(colour, mix(white, mix(white, uTop, 0.35), smoothstep(0.62, 0.8, puff)), bank * (0.85 - 0.35 * uNight));
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh,
    update(sky, toLight, night, hour, time) {
      uniforms.uTop.value.set(...sky.top);
      uniforms.uLow.value.set(...sky.low);
      uniforms.uLight.value.set(...sky.light);
      uniforms.uToLight.value.copy(toLight);
      uniforms.uStars.value = sky.stars;
      uniforms.uNight.value = night;
      uniforms.uHour.value = hour;
      uniforms.uTime.value = time;
    },
  };
}
