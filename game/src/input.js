// Keyboard and mouse, gathered into the one input record the rules read each step.
const HELD = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', KeyQ: 'q', KeyE: 'e', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift' };

export function createInput(canvas, onKey) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { dx: 0, dy: 0, wheel: 0 };
  let dragging = false;
  window.addEventListener('keydown', (event) => {
    const name = HELD[event.code];
    if (name !== undefined) {
      if (!event.repeat) pressed.add(name);
      held.add(name);
      event.preventDefault();
    }
    if (!event.repeat) {
      if (event.code === 'KeyF' || event.code === 'KeyR') pressed.add(event.code);
      onKey(event.code);
    }
  });
  window.addEventListener('keyup', (event) => held.delete(HELD[event.code]));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', () => {
    dragging = true;
    canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  window.addEventListener('mouseup', () => { dragging = false; });
  window.addEventListener('mousemove', (event) => {
    if (document.pointerLockElement !== canvas && !dragging) return;
    mouse.dx += event.movementX;
    mouse.dy += event.movementY;
  });
  canvas.addEventListener('wheel', (event) => { mouse.wheel += Math.sign(event.deltaY); }, { passive: true });
  const axis = (more, less) => (held.has(more) ? 1 : 0) - (held.has(less) ? 1 : 0);
  return {
    read: (look) => ({ look, ahead: axis('w', 's'), right: axis('d', 'a'), dash: held.has('shift'), jump: pressed.has('space'), glide: held.has('space'), sun: axis('e', 'q'), act: pressed.has('KeyF'), mount: pressed.has('KeyR') }),
    /** Presses count for one step only. */
    spent: () => pressed.clear(),
    takeMouse() { const out = { ...mouse }; mouse.dx = 0; mouse.dy = 0; mouse.wheel = 0; return out; },
  };
}
