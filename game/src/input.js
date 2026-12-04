// Keyboard and mouse input. Held keys give a thrust vector; one-shot presses (start,
// restart, pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A mouse click drops a
// navigation waypoint on the star map.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const FIRE = new Set(['Space']);
const INTERACT = new Set(['KeyE']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let firePressed = false;
  let waypoint = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)) {
      held.add(event.code);
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) {
        firePressed = true;
        // Space also starts / restarts, like the starter's confirm key.
        actions |= ACTION_CONFIRM;
      }
    } else if (INTERACT.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    // Convert device pixels back to the logical field: the renderer letterboxes the
    // 1280x720 field, so undo its scale and offset (same math as render.js).
    const scale = Math.min(canvas.width / 1280, canvas.height / 720);
    const ox = (canvas.width - 1280 * scale) / 2;
    const oy = (canvas.height - 720 * scale) / 2;
    const lx = (x - ox) / scale;
    const ly = (y - oy) / scale;
    if (lx >= 0 && lx < 1016 && ly >= 0 && ly < 720) waypoint = { x: lx, y: ly };
    actions |= ACTION_CONFIRM;
  });

  return {
    /** Thrust vector, each component -1, 0 or 1. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
      }
      return { x, y };
    },
    interactHeld() {
      return held.has('KeyE');
    },
    /** One-shot fire presses since the last call. */
    takeFire() {
      const fired = firePressed;
      firePressed = false;
      return fired;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The clicked waypoint in logical field coordinates, or null. */
    takeWaypoint() {
      const point = waypoint;
      waypoint = null;
      return point;
    },
  };
}
