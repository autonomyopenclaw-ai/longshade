// The camera: sits behind and above, swings round behind the cart when the mouse is still, pulls
// back with speed, and keeps the horizon in the upper third so the next giant is always in view.
import * as THREE from '../../vendor/three.module.min.js';
import { groundHeight } from '../world/archipelago.js';

const IDLE_BEFORE_FOLLOW = 0.9;

export function createChaseCamera() {
  const camera = new THREE.PerspectiveCamera(58, 1.6, 0.5, 9000);
  const view = { yaw: -Math.PI / 2, pitch: 0.24, zoom: 1, idle: 9 };
  const focus = new THREE.Vector3();
  let distance = 16;
  let started = false;
  return {
    camera, view,
    look(mouse, dt) {
      if (mouse.dx !== 0 || mouse.dy !== 0) view.idle = 0;
      else view.idle += dt;
      view.yaw += mouse.dx * 0.0026;
      view.pitch = Math.min(1.25, Math.max(-0.3, view.pitch + mouse.dy * 0.0022));
      view.zoom = Math.min(2.2, Math.max(0.6, view.zoom + mouse.wheel * 0.08));
    },
    follow(who, dt, swung) {
      view.yaw += swung;
      const speed = Math.hypot(who.vx, who.vz);
      if (who.riding && who.perch < 0 && view.idle > IDLE_BEFORE_FOLLOW && speed > 4) {
        const gap = Math.atan2(Math.sin(who.heading - view.yaw), Math.cos(who.heading - view.yaw));
        view.yaw += gap * Math.min(1, dt * 2.6);
        view.pitch += ((who.gliding ? 0.36 : 0.23) - view.pitch) * Math.min(1, dt * 0.8);
      }
      const want = (who.perch >= 0 ? 21 : who.riding ? 14.5 + speed * 0.12 : 10.5) * view.zoom;
      const ease = started ? Math.min(1, dt * 4) : 1;
      distance += (want - distance) * ease;
      const lift = who.riding ? 4.6 : 3.4;
      if (!started) focus.set(who.x, who.y + lift, who.z);
      focus.x += (who.x - focus.x) * (started ? Math.min(1, dt * 16) : 1);
      focus.z += (who.z - focus.z) * (started ? Math.min(1, dt * 16) : 1);
      focus.y += (who.y + lift - focus.y) * Math.min(1, dt * 9);
      started = true;
      const flat = Math.cos(view.pitch) * distance;
      camera.position.set(focus.x - Math.cos(view.yaw) * flat, focus.y + Math.sin(view.pitch) * distance, focus.z - Math.sin(view.yaw) * flat);
      camera.position.y = Math.max(camera.position.y, Math.max(0, groundHeight(camera.position.x, camera.position.z)) + 1.6);
      camera.lookAt(focus.x + Math.cos(view.yaw) * 10, focus.y + 1.2, focus.z + Math.sin(view.yaw) * 10);
      const fov = 58 + Math.min(14, speed * 0.3);
      camera.fov += (fov - camera.fov) * ease;
      camera.updateProjectionMatrix();
    },
    /** A slow circle round a point, for the title. */
    circle(x, y, z, radius, angle, lookAtHeight = y + radius * 0.05) {
      camera.position.set(x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius);
      camera.lookAt(x, lookAtHeight, z);
      camera.fov = 52;
      camera.updateProjectionMatrix();
    },
    restart() { started = false; },
  };
}
