// input.js — keyboard (arrows/WASD, Shift drift, Space item) plus mouse:
// click to start, and hold the left/right half of the screen to steer if
// you would rather drive with the mouse. P pauses, R restarts, M mutes.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const state = { throttle: 0, steer: 0, drift: false, mouseSteer: 0, mouseDown: false };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight',
  ]);

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') hooks.onItem();
    if (e.code === 'Enter') hooks.onConfirm();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyM') hooks.onMute();
    hooks.onAnyInput();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    hooks.onAnyInput();
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    state.mouseDown = true;
    state.mouseSteer = x < 0.42 ? -1 : x > 0.58 ? 1 : 0;
    hooks.onPointer(x, (e.clientY - rect.top) / rect.height);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.mouseDown) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    state.mouseSteer = x < 0.42 ? -1 : x > 0.58 ? 1 : 0;
  });
  const release = () => { state.mouseDown = false; state.mouseSteer = 0; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);

  return {
    poll() {
      const up = keys.has('ArrowUp') || keys.has('KeyW');
      const down = keys.has('ArrowDown') || keys.has('KeyS');
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      state.throttle = (up || state.mouseDown ? 1 : 0) - (down ? 1 : 0);
      state.steer = (right ? 1 : 0) - (left ? 1 : 0) || state.mouseSteer;
      state.drift = keys.has('ShiftLeft') || keys.has('ShiftRight') ||
        keys.has('KeyK');
      return state;
    },
  };
}
