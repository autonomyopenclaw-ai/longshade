// The chosen route drawn in the world: a line of gold arrows over land and shadow road, and a tall
// shaft of light on the bowl it leads to.
import * as THREE from '../../vendor/three.module.min.js';
import { COURT_HEIGHT, ISLANDS, bowlOf, groundHeight } from '../world/archipelago.js';

const MOST = 260;
const SPACING = 8;

export function createRouteRibbon() {
  const group = new THREE.Group();
  const shape = new THREE.Shape([[0, 1.5], [1.3, -0.2], [1.3, -1.2], [0, 0.4], [-1.3, -1.2], [-1.3, -0.2]].map((p) => new THREE.Vector2(...p)));
  const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, transparent: true, opacity: 0.96 }), MOST);
  arrows.frustumCulled = false;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 420, 20, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying float vUp; varying vec3 vN; void main() { vUp = uv.y; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vUp; varying vec3 vN; void main() { gl_FragColor = vec4(1.0, 0.8, 0.32, 0.62 * pow(1.0 - vUp, 1.5) * pow(abs(normalize(vN).z), 1.5)); }',
  }));
  group.add(arrows, shaft);
  const dummy = new THREE.Object3D();
  let spots = [];
  let shown = null;

  function lay(route) {
    spots = [];
    const glide = route.kind === 'glide';
    let carry = 0;
    const total = route.metres;
    let run = 0;
    for (let i = 1; i < route.points.length && spots.length < MOST; i += 1) {
      const a = route.points[i - 1];
      const b = route.points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let at = carry; at < length && spots.length < MOST; at += SPACING) {
        const x = a.x + ((b.x - a.x) * at) / length;
        const z = a.z + ((b.z - a.z) * at) / length;
        const ground = Math.max(0.5, groundHeight(x, z));
        const y = glide && i === 2 ? Math.max(ground, COURT_HEIGHT + 118 - (run + at) * 0.24) : ground + 0.7;
        spots.push({ x, y, z, turn: Math.PI / 2 - Math.atan2(b.z - a.z, b.x - a.x), part: (run + at) / total });
      }
      run += length;
      carry = (Math.ceil((length - carry) / SPACING) * SPACING + carry) - length;
    }
  }

  return {
    group,
    update(route, target, asleep, who, time) {
      if (route !== shown) {
        shown = route;
        if (route !== null) lay(route);
      }
      arrows.visible = route !== null;
      if (route !== null) {
        spots.forEach((spot, i) => {
          const near = Math.hypot(spot.x - who.x, spot.z - who.z);
          dummy.position.set(spot.x, spot.y + 0.12, spot.z);
          dummy.rotation.set(0, spot.turn, 0);
          dummy.scale.setScalar(near < 9 ? 0.001 : 0.75 + 0.35 * Math.max(0, Math.sin(time * 5 - i * 0.7)));
          dummy.updateMatrix();
          arrows.setMatrixAt(i, dummy.matrix);
        });
        arrows.count = spots.length;
        arrows.instanceMatrix.needsUpdate = true;
      }
      const bowl = bowlOf(ISLANDS[target]);
      shaft.visible = asleep && Math.hypot(bowl.x - who.x, bowl.z - who.z) > 45;
      shaft.position.set(bowl.x, bowl.y + 210, bowl.z);
    },
  };
}
