// The giants on screen. Each turns to face the light, so its silhouette and its shadow always match;
// asleep it sits low with its eyes shut, awake it stands tall and looks about.
import * as THREE from '../../vendor/three.module.min.js';
import { COURT_HEIGHT, ISLANDS } from '../world/archipelago.js';
import { smoothedNormals } from '../world/clay.js';
import { inkShell, paint, shadowUniforms } from '../world/paint.js';
import { GIANTS } from './sixteenGiants.js';

export function createGiants(carvings) {
  const group = new THREE.Group();
  const ink = inkShell();
  const figures = carvings.map(([body, closed, open], index) => {
    const figure = new THREE.Group();
    const material = paint({ self: index });
    const eyesShut = new THREE.Mesh(closed, material);
    const eyesOpen = new THREE.Mesh(open, material);
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', body.attributes.position);
    shell.setAttribute('normal', smoothedNormals(body));
    figure.add(new THREE.Mesh(body, material), new THREE.Mesh(shell, ink), eyesShut, eyesOpen);
    figure.position.set(ISLANDS[index].x, COURT_HEIGHT, ISLANDS[index].z);
    group.add(figure);
    return { figure, eyesShut, eyesOpen };
  });
  return {
    group,
    update(light, sink, awake, time) {
      const facing = Math.atan2(light.towardX, light.towardZ);
      figures.forEach(({ figure, eyesShut, eyesOpen }, i) => {
        const rising = awake[i] && sink[i] > 0;
        figure.rotation.y = facing;
        figure.position.y = COURT_HEIGHT - sink[i];
        figure.position.x = ISLANDS[i].x + (rising ? Math.sin(time * 41) * 0.35 : 0);
        const blinking = (time * 0.23 + i * 0.37) % 1 < 0.025;
        eyesOpen.visible = awake[i] && !blinking;
        eyesShut.visible = !eyesOpen.visible;
        shadowUniforms.uGiants.value[i].z = sink[i];
        shadowUniforms.uGiants.value[i].w = GIANTS[i].height;
      });
    },
  };
}
