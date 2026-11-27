// The turkey (Giblet): run, jump (coyote time + jump buffer + variable height, per the
// platformer skill), double-jump with a Golden Feather, slide under swinging knives, and
// hide in a haystack. Physics runs on the fixed 60 Hz tick; grace windows are counted in
// whole ticks so the feel is identical at any display rate.
import { GROUND_Y, TURKEY } from './config.js';
import { clamp } from './random.js';

export function createTurkey() {
  return {
    x: TURKEY.xStart,
    y: GROUND_Y - TURKEY.height,
    vx: 0,
    vy: 0,
    width: TURKEY.width,
    height: TURKEY.height,
    onGround: true,
    sliding: false,
    slideT: 0,
    hiding: false,
    hideT: 0,
    hidesLeft: TURKEY.hideMax,
    invuln: 0,
    feather: false, // Golden Feather shield (absorbs one hit)
    featherT: 0, // double-jump window while the feather lasts
    airJumps: 0,
    gravyT: 0, // Gravy Boost speed window
    gravySlip: 0, // seconds left of slippery controls (from gravy puddles)
    lastGroundTick: -1e9,
    lastPressTick: -1e9,
    prevJumpHeld: false,
    jumpHeld: false,
    bobT: 0, // run-cycle phase for the legs / squash-stretch
    squash: 0, // 1 = squashed on landing, decays to 0
    facing: 1,
  };
}

// `input` = { move: -1|0|1, jumpPressed, jumpHeld, slidePressed, hidePressed }.
// `tick` is the world's monotonically increasing step counter.
export function updateTurkey(t, input, tick, dt, canHide) {
  t.bobT += dt;
  if (t.squash > 0) t.squash = Math.max(0, t.squash - dt * 4);
  if (t.invuln > 0) t.invuln = Math.max(0, t.invuln - dt);
  if (t.featherT > 0) t.featherT = Math.max(0, t.featherT - dt);
  if (t.gravyT > 0) t.gravyT = Math.max(0, t.gravyT - dt);
  if (t.gravySlip > 0) t.gravySlip = Math.max(0, t.gravySlip - dt);
  if (t.slideT > 0) {
    t.slideT = Math.max(0, t.slideT - dt);
    t.sliding = t.slideT > 0;
  }

  // Hiding: only beside a haystack, only while on the ground, 2 s at a time.
  if (t.hiding) {
    t.hideT -= dt;
    if (t.hideT <= 0) t.hiding = false;
    t.vx = 0;
    return;
  }
  if (input.hidePressed && canHide && t.hidesLeft > 0 && t.onGround) {
    t.hiding = true;
    t.hideT = 2;
    t.hidesLeft -= 1;
    t.vx = 0;
    return;
  }

  // Horizontal steering: accelerate toward the held direction, decelerate otherwise.
  const slip = t.gravySlip > 0 ? 0.45 : 1; // gravy puddles make steering sluggish
  const target = input.move * TURKEY.runSpeed;
  const accel = input.move !== 0 ? TURKEY.runAccel * slip : TURKEY.runAccel * 1.6;
  if (t.vx < target) t.vx = Math.min(target, t.vx + accel * dt);
  else if (t.vx > target) t.vx = Math.max(target, t.vx - accel * dt);
  t.x = clamp(t.x + t.vx * dt, TURKEY.xMin, TURKEY.xMax);
  if (input.move !== 0) t.facing = input.move;

  // Slide: a short low profile that ducks under swinging knives.
  if (input.slidePressed && t.onGround && !t.sliding) {
    t.sliding = true;
    t.slideT = 0.55;
  }
  t.height = t.sliding ? TURKEY.slideHeight : TURKEY.height;
  // Snap to the ground only when the turkey's feet are actually on the main
  // ground — NOT when it is standing on a fence / oven top, or a jump from
  // the platform would teleport it down into the obstacle.
  if (t.onGround && t.y + t.height >= GROUND_Y - 1) t.y = GROUND_Y - t.height;

  // Jump: buffer + coyote, counted in ticks (platformer skill, Pattern 1).
  if (t.onGround && t.vy >= 0) t.lastGroundTick = tick;
  if (input.jumpPressed) t.lastPressTick = tick;
  // Release while rising: cut the jump ONCE, on the release edge (variable height).
  if (t.prevJumpHeld && !input.jumpHeld && t.vy < 0) t.vy *= TURKEY.jumpCut;
  t.prevJumpHeld = input.jumpHeld;
  t.jumpHeld = input.jumpHeld;
  const buffered = tick - t.lastPressTick <= TURKEY.bufferTicks;
  const grounded = tick - t.lastGroundTick <= TURKEY.coyoteTicks;
  if (buffered && grounded) {
    t.vy = TURKEY.jumpVelocity;
    if (!t.jumpHeld) t.vy *= TURKEY.jumpCut; // buffered press already released: short hop
    t.lastPressTick = -1e9;
    t.lastGroundTick = -1e9;
    t.onGround = false;
    t.airJumps = 0;
    t.sliding = false; // a jump cancels the slide
    t.slideT = 0;
    return 'jump';
  }
  // Golden Feather double-jump: one extra jump in the air while the feather lasts.
  if (buffered && !grounded && t.featherT > 0 && t.airJumps < 1 && !t.onGround) {
    t.vy = TURKEY.jumpVelocity * 0.92;
    t.airJumps += 1;
    t.lastPressTick = -1e9;
    return 'jump';
  }

  // Gravity: heavier on the way down, with a hang at the apex while held.
  let g = t.vy > 0 ? TURKEY.fallGravity : TURKEY.riseGravity;
  if (t.jumpHeld && Math.abs(t.vy) < TURKEY.apexThreshold) g *= TURKEY.apexHang;
  t.vy = Math.min(t.vy + g * dt, TURKEY.maxFall);
  t.y += t.vy * dt;
  if (t.y >= GROUND_Y - t.height) {
    if (!t.onGround && t.vy > 500) t.squash = 1; // hard landing squash
    t.y = GROUND_Y - t.height;
    t.vy = 0;
    t.onGround = true;
    t.airJumps = 0;
  } else {
    t.onGround = false;
  }
  return null;
}

export function turkeyBox(t) {
  return { x: t.x - t.width / 2, y: t.y, w: t.width, h: t.height };
}
