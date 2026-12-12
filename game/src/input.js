// Input for Prism Vault: keyboard movement with dash, mouse click-to-walk
// (the game routes you through open corridors), right-click chalk marks,
// and the one-key actions (hint, pause, restart, mute).

import { BOARD } from "./config.js";

export function createInput(canvas, hooks) {
  const keys = new Set();
  const down = (code) => keys.has(code);

  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    hooks.onGesture();
    if (event.code === "KeyH") hooks.onHint();
    if (event.code === "KeyC") hooks.onChalk();
    if (event.code === "KeyP" || event.code === "Escape") hooks.onPause();
    if (event.code === "KeyR") hooks.onRestart();
    if (event.code === "KeyM") hooks.onMute();
    if (event.code === "Enter" || event.code === "Space") hooks.onConfirm();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  const toBoard = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const ox = (rect.width - 1280 * scale) / 2;
    const oy = (rect.height - 720 * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  };

  canvas.addEventListener("mousedown", (event) => {
    hooks.onGesture();
    const point = toBoard(event);
    if (event.button === 2) { hooks.onChalkAt(point); return; }
    if (point.x >= BOARD.x && point.x <= BOARD.x + BOARD.size &&
        point.y >= BOARD.y && point.y <= BOARD.y + BOARD.size) {
      hooks.onWalkTo(point);
    } else {
      hooks.onConfirm();
    }
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  return {
    axis() {
      let x = 0, y = 0;
      if (down("KeyA") || down("ArrowLeft")) x -= 1;
      if (down("KeyD") || down("ArrowRight")) x += 1;
      if (down("KeyW") || down("ArrowUp")) y -= 1;
      if (down("KeyS") || down("ArrowDown")) y += 1;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
    },
    dashing: () => down("ShiftLeft") || down("ShiftRight"),
  };
}
