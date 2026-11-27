// Pickups: corn (the combo fuel), Golden Feather (shield + double-jump), Pumpkin Pie
// (+1 life, rare), Gravy Boost (+50% scroll speed for 3 s). Corn spawns in short arcs so
// a good jump collects a whole row — the combo is the score engine.
import { GROUND_Y } from './config.js';

export const P_CORN = 'corn';
export const P_FEATHER = 'feather';
export const P_PIE = 'pie';
export const P_GRAVY = 'gravy';

export function makeCorn(sx, y) {
  return { kind: P_CORN, sx, y: y ?? GROUND_Y - 46, w: 30, h: 34, bob: 0, done: false };
}
export function makeFeather(sx, y) {
  return { kind: P_FEATHER, sx, y: y ?? GROUND_Y - 150, w: 40, h: 30, bob: 0, done: false };
}
export function makePie(sx, y) {
  return { kind: P_PIE, sx, y: y ?? GROUND_Y - 60, w: 44, h: 36, bob: 0, done: false };
}
export function makeGravyBoost(sx, y) {
  return { kind: P_GRAVY, sx, y: y ?? GROUND_Y - 120, w: 40, h: 40, bob: 0, done: false };
}

// A row of corn arcing over a fence or along the ground, for the autopilot to chase.
export function cornArc(sx, count, high) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const y = GROUND_Y - 46 - Math.sin(t * Math.PI) * (high ? 120 : 40);
    out.push(makeCorn(sx + i * 44, y));
  }
  return out;
}

export function updatePickups(pickups, dt, scrollSpeed, time) {
  for (const p of pickups) {
    p.sx -= scrollSpeed * dt;
    p.bob = Math.sin(time * 3 + p.sx * 0.05) * 4;
    if (p.sx < -80) p.done = true;
  }
  for (let i = pickups.length - 1; i >= 0; i -= 1) {
    if (pickups[i].done) pickups.splice(i, 1);
  }
}

export function pickupBox(p) {
  return { x: p.sx - p.w / 2, y: p.y + p.bob, w: p.w, h: p.h };
}
