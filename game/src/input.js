// Keyboard and pointer input. Held keys give a steering direction and a jump-hold state;
// one-shot presses (start, restart, pause, slide, hide) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_HOWTO = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['ArrowUp', 'KeyW', 'Space']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const HOWTO = new Set(['KeyH']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let jumpHeld = false;
  let actions = 0;
  let jumpPressed = false;
  let slidePressed = false;
  let hidePressed = false;
  const buttons = [];
  let mouse = { x: 0, y: 0, down: false, clicked: false };
  let mutePressed = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) jumpPressed = true;
      jumpHeld = true;
    } else if (SLIDE.has(event.code)) {
      if (!event.repeat) { slidePressed = true; hidePressed = true; }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (HOWTO.has(event.code)) {
      if (!event.repeat) actions |= ACTION_HOWTO;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) mutePressed = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (JUMP.has(event.code)) jumpHeld = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    jumpHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      down: true,
      clicked: true,
    };
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    // -1 for left, 1 for right, 0 for neither or both.
    move() { return (right ? 1 : 0) - (left ? 1 : 0); },
    jumpHeld() { return jumpHeld; },
    // One-shot presses since the last call; consumed once.
    takeJumpPressed() { const v = jumpPressed; jumpPressed = false; return v; },
    takeSlidePressed() { const v = slidePressed; slidePressed = false; return v; },
    takeHidePressed() { const v = hidePressed; hidePressed = false; return v; },
    takeMutePressed() { const v = mutePressed; mutePressed = false; return v; },
    takeActions() { const v = actions; actions = 0; return v; },
    // Buttons drawn by the HUD register their rects here each frame; a click on one
    // returns its id. Registered rects are cleared after each frame's click check.
    registerButton(id, rect) { buttons.push({ id, ...rect }); },
    clickButton() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      for (const b of buttons) {
        if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) return b.id;
      }
      return null;
    },
    endFrame() { buttons.length = 0; },
    // Test hooks: let a scripted play-test drive the game without a real keyboard.
    __setMove(v) { left = v < 0; right = v > 0; },
    __pressJump() { jumpPressed = true; jumpHeld = true; },
    __releaseJump() { jumpHeld = false; },
  };
}
