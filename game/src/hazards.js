// Hazards, in screen coordinates: everything scrolls left at the zone scroll speed.
// Each hazard carries its own state machine (oven telegraph -> flame, knife fall, pendulum)
// and a `minDist` so a close pass that does not hit still pays a near-miss bonus.
import { GROUND_Y, HAZARD, VIEW } from './config.js';

export const H_FENCE = 'fence';
export const H_HAY = 'hay';
export const H_NET = 'net';
export const H_GRAVY = 'gravy';
export const H_OVEN = 'oven';
export const H_KNIFE_FALL = 'knifeFall';
export const H_KNIFE_SWING = 'knifeSwing';
export const H_KNIFE_THROW = 'knifeThrow';

export function makeFence(sx) {
  return { kind: H_FENCE, sx, w: HAZARD.fenceW, h: HAZARD.fenceH, minDist: 1e9, done: false };
}
export function makeHay(sx) {
  return { kind: H_HAY, sx, w: HAZARD.hayW, h: HAZARD.hayH, minDist: 1e9, done: false };
}
export function makeNet(sx) {
  return { kind: H_NET, sx, w: HAZARD.netW, h: HAZARD.netH, minDist: 1e9, done: false };
}
export function makeGravy(sx) {
  return { kind: H_GRAVY, sx, w: HAZARD.gravyW, h: 14, minDist: 1e9, done: false };
}
export function makeOven(sx) {
  return {
    kind: H_OVEN, sx, w: HAZARD.ovenW, h: HAZARD.ovenH,
    phase: 'idle', phaseT: 0.4, minDist: 1e9, done: false,
  };
}
export function makeKnifeFall(sx, targetX) {
  return {
    kind: H_KNIFE_FALL, sx, targetX, y: -HAZARD.knifeH, w: HAZARD.knifeW, h: HAZARD.knifeH,
    stuckT: 0, minDist: 1e9, done: false,
  };
}
export function makeKnifeSwing(sx) {
  return {
    kind: H_KNIFE_SWING, sx, pivotY: 60, len: 420, amp: 0.7,
    period: HAZARD.swingPeriod, t: 0, minDist: 1e9, done: false,
  };
}
export function makeKnifeThrow(sx, sy) {
  return {
    kind: H_KNIFE_THROW, sx, y: sy, w: HAZARD.knifeW, h: HAZARD.knifeH,
    vy: -60, minDist: 1e9, done: false,
  };
}

// Pendulum blade position for a swinging knife.
export function swingBlade(h) {
  const a = h.amp * Math.sin((h.t / h.period) * Math.PI * 2);
  return {
    x: h.sx + h.len * Math.sin(a),
    y: h.pivotY + h.len * Math.cos(a),
    angle: a,
  };
}

export function hazardBox(h) {
  if (h.kind === H_KNIFE_SWING) {
    const b = swingBlade(h);
    return { x: b.x - 22, y: b.y - 26, w: 44, h: 52 };
  }
  if (h.kind === H_KNIFE_FALL) {
    return { x: h.sx - h.w / 2, y: h.y, w: h.w, h: h.h };
  }
  if (h.kind === H_KNIFE_THROW) {
    return { x: h.sx - h.w / 2, y: h.y, w: h.w, h: h.h };
  }
  if (h.kind === H_OVEN && h.phase === 'flame') {
    return { x: h.sx - 30, y: GROUND_Y - h.h - HAZARD.flameH, w: 60, h: HAZARD.flameH + h.h };
  }
  return { x: h.sx - h.w / 2, y: GROUND_Y - h.h, w: h.w, h: h.h };
}

// Flame box of an oven even while it is only telegraphing (for the autopilot's look-ahead).
export function ovenFlameBox(h) {
  return { x: h.sx - 30, y: GROUND_Y - h.h - HAZARD.flameH, w: 60, h: HAZARD.flameH + h.h };
}

export function updateHazards(hazards, dt, scrollSpeed, rng) {
  for (const h of hazards) {
    h.sx -= scrollSpeed * dt;
    if (h.kind === H_KNIFE_FALL) {
      if (h.stuckT > 0) {
        h.stuckT -= dt;
        if (h.stuckT <= 0) h.done = true;
      } else {
        h.y += HAZARD.knifeFallSpeed * dt;
        if (h.y >= GROUND_Y - 10) {
          h.y = GROUND_Y - 10;
          h.stuckT = 0.5;
        }
      }
    } else if (h.kind === H_KNIFE_SWING) {
      h.t += dt;
    } else if (h.kind === H_KNIFE_THROW) {
      h.sx += 520 * dt; // thrown forward, against the scroll
      h.vy += 900 * dt;
      h.y += h.vy * dt;
      if (h.y > GROUND_Y - 6) h.done = true;
    } else if (h.kind === H_OVEN) {
      h.phaseT -= dt;
      if (h.phase === 'idle' && h.phaseT <= 0) {
        h.phase = 'telegraph';
        h.phaseT = HAZARD.telegraph;
      } else if (h.phase === 'telegraph' && h.phaseT <= 0) {
        h.phase = 'flame';
        h.phaseT = HAZARD.flameTime;
      } else if (h.phase === 'flame' && h.phaseT <= 0) {
        h.phase = 'idle';
        h.phaseT = HAZARD.flamePeriod + rng() * 0.8;
      }
    }
    if (h.sx < -260) h.done = true;
  }
  for (let i = hazards.length - 1; i >= 0; i -= 1) {
    if (hazards[i].done) hazards.splice(i, 1);
  }
}

// Distance between the turkey's box and a hazard box (0 when overlapping).
export function boxGap(a, b) {
  const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
  const dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
  return Math.hypot(dx, dy);
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export { VIEW };
