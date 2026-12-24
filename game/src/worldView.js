// Puts the game on screen: builds the scene once, then each frame sets the light, the shadows, the
// giants and the traveller from the rules' state.
import * as THREE from '../vendor/three.module.min.js';
import { createGiants } from './giants/giantsTurnToLight.js';
import { hoursBetween, lightAt } from './sun/turnTheSun.js';
import { skyAt } from './sun/skyColours.js';
import { createChaseCamera } from './travel/chaseCamera.js';
import { createRouteRibbon } from './travel/routeRibbon.js';
import { createWickAndMoth } from './travel/wickAndMoth.js';
import { buildIslands } from './world/islandScenery.js';
import { loadOutlines, shadowUniforms } from './world/paint.js';
import { chartGround, createSea } from './world/seaAndShadowRoads.js';
import { createSky } from './world/skyDome.js';
import { createBloomMeshes, createSparks } from './world/sparksAndBlooms.js';

const SHARPEST = 1.5;
const SOFTEST = 0.75;
const SLOW_FRAME = 1 / 42;

export function createWorldView(canvas, game, carvings) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let sharpness = Math.min(SHARPEST, window.devicePixelRatio);
  let slowness = 0;
  renderer.setPixelRatio(sharpness);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 500, 3200);
  const eye = createChaseCamera();
  loadOutlines(game.shadows.traces);

  const sky = createSky();
  const sea = createSea(chartGround());
  const islands = buildIslands();
  const giants = createGiants(carvings);
  const traveller = createWickAndMoth();
  const ribbon = createRouteRibbon();
  const sparks = createSparks();
  const flowers = createBloomMeshes(game.blooms);
  const lamp = new THREE.DirectionalLight('#ffffff', 2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 900 });
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.5;
  const ambient = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  scene.add(sky.mesh, sea.mesh, islands.group, giants.group, traveller.group, ribbon.group, sparks.points, flowers.group, lamp, lamp.target, ambient);

  const toLight = new THREE.Vector3();
  let time = 0;
  let trail = 0;

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    eye.camera.aspect = window.innerWidth / window.innerHeight;
    eye.camera.updateProjectionMatrix();
  }
  /** On a slow machine, trade a little sharpness for smooth motion. */
  function easeLoad(dt) {
    slowness = Math.max(0, slowness + (dt > SLOW_FRAME ? 1 : -1));
    if (slowness < 90 || sharpness <= SOFTEST) return;
    slowness = 0;
    sharpness = Math.max(SOFTEST, sharpness - 0.25);
    renderer.setPixelRatio(sharpness);
    resize();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    eye, sparks, renderer,
    render(dt) {
      time += dt;
      easeLoad(dt);
      const { who, sun, state, shadows } = game;
      const light = lightAt(sun.hour);
      const colours = skyAt(sun.hour);
      const night = Math.min(1, Math.max(0, (Math.abs(hoursBetween(12, sun.hour)) - 5.7) / 0.9));
      toLight.set(light.towardX, 1 / light.reach, light.towardZ).normalize();
      shadowUniforms.uAway.value.set(light.shadowX, light.shadowZ);
      shadowUniforms.uSide.value.set(light.sideX, light.sideZ);
      shadowUniforms.uReach.value = light.reach;
      shadowUniforms.uNight.value = night;
      shadowUniforms.uTime.value = time;
      lamp.color.setRGB(...colours.light, THREE.SRGBColorSpace);
      lamp.intensity = colours.strength * 1.15;
      ambient.color.setRGB(...colours.ambient, THREE.SRGBColorSpace);
      ambient.groundColor.setRGB(...colours.ambient.map((v, i) => v * 0.6 + colours.low[i] * 0.25), THREE.SRGBColorSpace);
      ambient.intensity = 2.1;
      scene.fog.color.setRGB(...colours.low, THREE.SRGBColorSpace);
      const { camera } = eye;
      lamp.target.position.set(who.x + Math.cos(eye.view.yaw) * 40, who.y, who.z + Math.sin(eye.view.yaw) * 40);
      lamp.position.copy(lamp.target.position).addScaledVector(toLight, 420);

      const u = sea.uniforms;
      for (const [name, key] of [['uDeep', 'deep'], ['uShallow', 'shallow'], ['uLow', 'low'], ['uTop', 'top'], ['uLight', 'light'], ['uRoad', 'road']]) u[name].value.set(...colours[key]);
      u.uToLight.value.copy(toLight);
      u.uRider.value.set(who.x, who.z, who.support === 'shadow' ? 1 : 0);
      sea.mesh.position.set(camera.position.x, 0, camera.position.z);
      sky.update(colours, toLight, night, sun.hour, time);
      giants.update(light, shadows.sink, state.awake, time);
      traveller.update(who, night, state.wax / state.waxMost, time, dt);
      ribbon.update(who.perch >= 0 ? null : game.route(), state.target, !state.awake[state.target], who, time);
      flowers.update(time);
      islands.flames.forEach((flame, i) => {
        flame.visible = state.awake[i];
        flame.scale.set(1, 1 + Math.sin(time * 11 + i) * 0.1, 1);
      });
      trail += dt;
      const speed = Math.hypot(who.vx, who.vz);
      if (who.riding && who.grounded && speed > 9 && trail > 0.03) {
        trail = 0;
        const back = 1.2;
        for (const side of [-1.5, 1.5]) {
          const x = who.x - Math.cos(who.heading) * back - Math.sin(who.heading) * side;
          const z = who.z - Math.sin(who.heading) * back + Math.cos(who.heading) * side;
          sparks.burst(x, who.y + 0.25, z, 1, who.support === 'shadow' ? (night > 0.5 ? '#9fe8ff' : '#ffc766') : who.support === 'sea' ? '#ffffff' : '#ffe9bf', { speed: 2, up: 4, life: 0.75, fall: 7 });
        }
      }
      sparks.update(dt);
      renderer.render(scene, camera);
    },
  };
}
