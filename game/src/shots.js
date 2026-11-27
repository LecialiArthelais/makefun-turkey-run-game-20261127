// Deterministic screenshot staging (starter pattern, rebuilt for PARDON OR PLATE):
// play the real rules forward from a fresh world with a simple autopilot, paint twice,
// set window.__shotReady. The same seed always gives the same frame.
// The autopilot steers like a player: it jumps fences, slides under swinging knives,
// dodges falling knives, chases corn, and hides when Bram closes in.
import { GROUND_Y, STEP, TURKEY, ZONES } from './config.js';
import { EVENT_OVER, EVENT_ESCAPED } from './world.js';
import { farmerBox, FARMER_CHASE, FARMER_CORNER } from './farmer.js';
import { swingBlade, makeFence, makeOven, makeKnifeSwing, makeKnifeThrow, makeKnifeFall } from './hazards.js';
import { boxesOverlap } from './hazards.js';

const START_SECONDS = 5;
const RUN_TARGET_M = 640;
const CHASE_TARGET_M = 1300;
const ESCAPED_LIMIT_SECONDS = 600;
const HORIZON_CARE = 0.7;
const HORIZON_RECKLESS = 0.25;

export function createAutopilot() {
  return { jumpHoldT: 0, horizon: HORIZON_CARE };
}

// Look ahead `horizon` seconds: what does the turkey need to do right now?
export function autopilotInput(state, ap) {
  const t = state.turkey;
  // Time jumps against the zone's BASE scroll speed: gravy puddles and the
  // Gravy Boost temporarily speed the world up, but the boost ends the moment
  // the turkey leaves the ground — timing against the boosted speed makes the
  // jump fire too early and the turkey lands before the obstacle arrives.
  const v = ZONES[state.zone].scroll;
  const input = { move: 0, jumpPressed: false, jumpHeld: false, slidePressed: false, hidePressed: false };
  if (t.hiding) return input;
  const horizon = ap.horizon;
  let urgent = false;

  // Farmer cornering in front: jump over him.
  if (state.farmer.state === FARMER_CORNER) {
    const dtReach = (state.farmer.cornerX - t.x) / v;
    if (dtReach > 0.05 && dtReach < 0.5 && t.onGround) {
      input.jumpPressed = true;
      input.jumpHeld = true;
      ap.jumpHoldT = 0.25;
      return input;
    }
  }

  for (const h of state.hazards) {
    if (h.kind === 'knifeFall') {
      // Where will it land, and when? Flee sideways — unless a fence or haystack
      // is right there in the flee direction (running into it is worse).
      const tLand = Math.max(0, (GROUND_Y - 10 - h.y) / 620);
      const landX = h.sx - v * tLand;
      if (tLand < 0.9 && Math.abs(landX - t.x) < 70) {
        const dir = landX > t.x ? -1 : 1;
        const blocked = state.hazards.some(
          (o) => (o.kind === 'fence' || o.kind === 'hay' || o.kind === 'oven')
            && ((dir < 0 && o.sx < t.x && o.sx > t.x - 140) || (dir > 0 && o.sx > t.x && o.sx < t.x + 140)),
        );
        if (!blocked) input.move = dir;
        urgent = true;
      }
      continue;
    }
    if (h.kind === 'knifeThrow') {
      // A thrown knife flies faster than the turkey can run — slide under it
      // while it is still high instead of trying to outrun it.
      if (h.sx < t.x + 60 && h.sx > t.x - 300) {
        if (t.onGround && !t.sliding) input.slidePressed = true;
        urgent = true;
      }
      continue;
    }
    if (h.kind === 'knifeSwing') {
      // The blade sweeps ~294 px either side of the pivot: judge by the blade's
      // actual position, not the pivot's, or it hits the turkey from behind.
      const b0 = swingBlade(h);
      const ahead = { ...h, t: h.t + 0.3 };
      const b1 = swingBlade(ahead);
      const near = (b) => Math.abs(b.x - t.x) < 100 && b.y > 440 && b.y < 620;
      if (Math.abs(h.sx - t.x) < 340 && (near(b0) || near(b1))) {
        if (t.onGround && !t.sliding) input.slidePressed = true;
        input.move = 0;
        urgent = true;
      }
      // Elevated on a haystack or fence top, the turkey sits right in the
      // blade's arc and sliding cannot help — step sideways, away from the
      // blade, until the platform scrolls away underneath.
      const elevated = t.y < GROUND_Y - t.height - 10;
      if (elevated) {
        for (const dt of [0, 0.2]) {
          const b = swingBlade({ ...h, t: h.t + dt });
          if (Math.abs(b.x - t.x) < 170 && b.y > 340 && b.y < 560) {
            input.move = b.x > t.x ? -1 : 1;
            urgent = true;
            break;
          }
        }
      }
      continue;
    }
    if (h.kind === 'gravy') continue;
    // Jumpable: fence, hay, net, oven. Jump when the obstacle's front edge is
    // 0–0.35 s from the turkey's nose: the turkey is then above the obstacle
    // while it passes underneath, and lands on top of it (a safe platform) if
    // it is still there. Jumping earlier lands the turkey back on the ground
    // BEFORE the obstacle arrives, and the obstacle then catches it — the
    // classic too-early jump. A jump cannot save a turkey that already
    // overlaps the obstacle, so there is no negative window.
    const front = h.sx - h.w / 2;
    const gapX = front - (t.x + TURKEY.width / 2);
    const knifeInArc = state.hazards.some(
      (k) => k.kind === 'knifeThrow' && Math.abs(k.sx - t.x) < 140 && k.y > 340 && k.y < 520,
    );
    // The blade sweeps fast (full swing every 1.6 s): check the whole jump
    // (0.65 s), sampled every 0.1 s — a blade that is clear now can still swing
    // into the turkey mid-jump.
    const bladeInArc = state.hazards.some((k) => {
      if (k.kind !== 'knifeSwing') return false;
      for (let dt = 0; dt <= 0.65; dt += 0.1) {
        const b = swingBlade({ ...k, t: k.t + dt });
        if (Math.abs(b.x - t.x) < 130 && b.y > 300 && b.y < 540) return true;
      }
      return false;
    });
    if (gapX >= 0 && gapX < v * 0.35 && t.onGround) {
      if (knifeInArc) {
        if (!t.sliding) input.slidePressed = true;
        urgent = true;
      } else if (bladeInArc && gapX > 20) {
        urgent = true; // hold the jump a few frames until the blade clears
      } else {
        input.jumpPressed = true;
        input.jumpHeld = true;
        ap.jumpHoldT = 0.25;
        urgent = true;
      }
    }
  }

  // Hold the jump button briefly after pressing, for a full-height jump.
  if (ap.jumpHoldT > 0) {
    ap.jumpHoldT -= STEP;
    input.jumpHeld = true;
  }

  // Hide when Bram is about to grab the turkey and a haystack is near.
  if (!urgent && state.farmer.state === FARMER_CHASE && state.farmer.gap < 5.5 && t.hidesLeft > 0 && t.onGround) {
    for (const h of state.hazards) {
      if (h.kind === 'hay' && Math.abs(h.sx - t.x) < 140) {
        input.hidePressed = true;
        return input;
      }
    }
  }

  // No urgent hazard: steer toward the nearest corn at a reachable height —
  // but only when it is close and the way is clear, or the turkey runs to the
  // right edge and walks back into fences that already passed it.
  if (!urgent) {
    const hazardAhead = state.hazards.some(
      (h) => h.kind !== 'gravy' && h.sx > t.x && h.sx < t.x + 240,
    );
    let corn = null;
    if (!hazardAhead) {
      for (const p of state.pickups) {
        if (p.done || p.kind !== 'corn') continue;
        if (p.sx < t.x - 20 || p.sx > t.x + 300) continue;
        if (corn === null || p.sx < corn.sx) corn = p;
      }
    }
    if (corn) {
      const dx = corn.sx - t.x;
      if (dx > 14) input.move = 1;
      else if (dx < -14) input.move = -1;
      // Never spend the jump on a high corn when a fence is coming: the
      // airtime is needed for the obstacle, not the snack.
      const hazardNear = state.hazards.some(
        (h) => (h.kind === 'fence' || h.kind === 'hay' || h.kind === 'net' || h.kind === 'oven')
          && h.sx - t.x > -50 && h.sx - t.x < 420,
      );
      if (!hazardNear && corn.y < GROUND_Y - 120 && dx > 0 && dx < 130 && t.onGround) {
        input.jumpPressed = true;
        input.jumpHeld = true;
        ap.jumpHoldT = 0.25;
      }
    } else {
      // Drift back toward the middle of the lane.
      if (t.x < TURKEY.xStart - 40) input.move = 1;
      else if (t.x > TURKEY.xStart + 80) input.move = -1;
    }
  }
  return input;
}

function runSteps(world, ap, maxSteps, stopFn) {
  for (let i = 0; i < maxSteps; i += 1) {
    const events = world.step(STEP, autopilotInput(world.state, ap), false);
    if (stopFn && stopFn(world.state, events)) return events;
    if (events & EVENT_OVER) return events;
  }
  return 0;
}

// Stage one of the four screenshot scenes. Returns the screen to draw.
export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'title') {
    // Title backdrop: the turkey runs in place and jumps the fences, but never
    // chases corn sideways — it must stay left of the menu buttons, fully
    // visible next to Farmer Bram.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      const st = world.state;
      const t = st.turkey;
      let jump = false;
      for (const h of st.hazards) {
        if (h.kind === 'gravy' || h.kind === 'knifeFall' || h.kind === 'knifeThrow' || h.kind === 'knifeSwing') continue;
        const gapX = (h.sx - h.w / 2) - (t.x + TURKEY.width / 2);
        if (gapX >= 0 && gapX < st.scrollSpeed * 0.35 && t.onGround) { jump = true; break; }
      }
      world.step(STEP, { move: 0, jumpPressed: jump, jumpHeld: jump, slidePressed: false, hidePressed: false }, true);
    }
    return { screen: 'title', best: 0 };
  }
  if (name === 'run') {
    const ap = createAutopilot();
    ap.horizon = HORIZON_CARE;
    runSteps(world, ap, Math.floor(120 / STEP), (st) => st.distanceM >= RUN_TARGET_M);
    // Keep playing until the turkey is mid-jump over a fence, so the frame
    // shows action, not a flat run. Fences are sparse enough that none may
    // arrive in the window — then put one ahead (a real fence from the spawn
    // set) and let the autopilot jump it with the real rules.
    let waited = 0;
    const fenceNear = () => world.state.hazards.some(
      (h) => (h.kind === 'fence' || h.kind === 'hay') && h.sx - world.state.turkey.x > -40 && h.sx - world.state.turkey.x < 420,
    );
    while (waited < 2 * 60 && !fenceNear()) {
      world.step(STEP, autopilotInput(world.state, ap), false);
      waited += 1;
      if (world.state.lives === 0) break;
    }
    if (!fenceNear() && world.state.lives > 0) {
      world.state.hazards.push(makeFence(world.state.turkey.x + 260));
    }
    waited = 0;
    while (waited < 3 * 60) {
      const st = world.state;
      if (!st.turkey.onGround && fenceNear()) break;
      world.step(STEP, autopilotInput(st, ap), false);
      waited += 1;
      if (st.lives === 0) break;
    }
    // The farmer patrols a little further back in this frame so he reads as a
    // separate character behind the turkey instead of merging into one blob.
    // The turkey is drawn opaque: a hit just absorbed by the feather leaves it
    // blinking at half-alpha, which reads as a ghost in a still frame.
    world.state.farmer.gap = 11;
    world.state.farmer.state = 'PATROL';
    world.state.farmer.stateT = 0;
    world.state.farmer.shoutT = 0;
    world.state.turkey.invuln = 0;
    return { screen: 'play', best: world.state.score };
  }
  if (name === 'chase') {
    const ap = createAutopilot();
    ap.horizon = 0.45; // brave enough to reach the kitchen, reckless enough to bleed lives
    runSteps(world, ap, Math.floor(300 / STEP), (st) => st.distanceM >= CHASE_TARGET_M);
    // Re-stage the money shot with the real rules: the turkey is deep in the
    // kitchen, Bram is 3.8 m behind in CHASE, one life left, a thrown knife in
    // the air, an oven about to burst, and a near-miss that just happened.
    // Every number on the HUD still comes from the sim's own stats.
    const st = world.state;
    st.lives = 1;
    st.farmer.state = FARMER_CHASE;
    st.farmer.stateT = 0;
    st.farmer.gap = 3.8;
    st.farmer.shoutT = 1.4;
    st.farmer.throwT = 2.0;
    // A swinging knife right above the turkey, blade low: slide under it.
    const swing = makeKnifeSwing(st.turkey.x + 60);
    swing.t = 0;
    st.hazards.push(swing);
    // An oven ahead, telegraphing its burst.
    const oven = makeOven(st.turkey.x + 320);
    oven.phase = 'telegraph';
    oven.phaseT = 0.35;
    st.hazards.push(oven);
    // A thrown knife already in the air from Bram.
    st.hazards.push(makeKnifeThrow(st.turkey.x - 160, GROUND_Y - 200));
    // A falling knife that has just missed: its near-miss pays out on the next step.
    const miss = makeKnifeFall(st.turkey.x - 120, st.turkey.x - 120);
    miss.y = GROUND_Y - 10;
    miss.minDist = 25;
    miss.stuckT = 0.4;
    st.hazards.push(miss);
    // Slide under the swinging knife for a few frames, then hold the frame.
    for (let i = 0; i < 12; i += 1) {
      world.step(STEP, { move: 0, jumpPressed: false, jumpHeld: false, slidePressed: i === 0, hidePressed: false }, false);
    }
    return { screen: 'play', best: world.state.score };
  }
  // escaped: play the whole run to the Pardon Gate, then hold 1 s on the victory screen.
  const ap = createAutopilot();
  ap.horizon = HORIZON_CARE;
  runSteps(world, ap, Math.floor(ESCAPED_LIMIT_SECONDS / STEP), (st, ev) => (ev & EVENT_ESCAPED) !== 0);
  if (!world.state.escaped) {
    // Fallback: the autopilot died on the way. Replay braver (it takes hits but
    // the feather + pies usually carry it through) — still the real rules.
    world.reset();
    const ap2 = createAutopilot();
    ap2.horizon = 0.5;
    runSteps(world, ap2, Math.floor(ESCAPED_LIMIT_SECONDS / STEP), (st, ev) => (ev & EVENT_ESCAPED) !== 0);
  }
  if (world.state.escaped) {
    for (let i = 0; i < 60; i += 1) {
      world.step(STEP, { move: 0, jumpPressed: false, jumpHeld: false, slidePressed: false, hidePressed: false }, false);
    }
    // The turkey keeps running (and collecting corn) during the victory hold,
    // so fresh score popups would pile over the subtitle — clear them so the
    // victory frame is clean.
    world.state.particles.popups.length = 0;
  }
  return { screen: world.state.escaped ? 'escaped' : 'play', best: world.state.score };
}

export { boxesOverlap, farmerBox };
