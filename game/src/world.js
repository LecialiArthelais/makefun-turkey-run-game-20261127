// The game's rules and state, with no drawing and no browser in it: the turkey, Farmer
// Bram's AI, spawning per zone, collisions, score, combo, feats and the Pardon Gate.
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. All randomness comes from
// the seeded RNG passed in — the same seed always plays the same run.
import {
  COMBO_MAX, FARMER, GATE_M, GROUND_Y, HAZARD, LIVES, PX_PER_M, SCORE, STEP, TURKEY, ZONES, zoneAt, FEATS,
} from './config.js';
import { createRandom, clamp, randRange } from './random.js';
import { createTurkey, updateTurkey, turkeyBox } from './turkey.js';
import {
  createFarmer, updateFarmer, farmerBox, farmerScreenX, FARMER_PATROL, FARMER_CHASE, FARMER_CORNER,
} from './farmer.js';
import {
  makeFence, makeHay, makeNet, makeGravy, makeOven, makeKnifeFall, makeKnifeSwing, makeKnifeThrow,
  updateHazards, hazardBox, ovenFlameBox, boxGap, boxesOverlap,
  H_FENCE, H_HAY, H_NET, H_GRAVY, H_OVEN, H_KNIFE_FALL, H_KNIFE_SWING, H_KNIFE_THROW,
} from './hazards.js';
import {
  makeCorn, makeFeather, makePie, makeGravyBoost, cornArc, updatePickups, pickupBox,
  P_CORN, P_FEATHER, P_PIE, P_GRAVY,
} from './pickups.js';
import {
  createParticles, spawnParticles, spawnPopup, updateParticles, addTrauma,
} from './particles.js';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_NEARMISS = 16;
export const EVENT_HIDE = 32;
export const EVENT_POWERUP = 64;
export const EVENT_CHASE = 128;

const SPAWN_X = 1360; // just off the right edge

export function createWorld(seed) {
  const rng = createRandom(seed);
  const state = {
    seed,
    rng,
    time: 0,
    tick: 0,
    distanceM: 0,
    scrollX: 0,
    scrollSpeed: ZONES[0].scroll,
    zone: 0,
    turkey: createTurkey(),
    farmer: createFarmer(),
    lives: LIVES,
    score: 0,
    corn: 0,
    cornScore: 0,
    combo: 0,
    comboT: 0,
    maxCombo: 0,
    nearMiss: 0,
    knifeHits: 0,
    hidesUsed: 0,
    jumps: 0,
    feats: {},
    hazards: [],
    pickups: [],
    particles: createParticles(),
    messages: [],
    nextSpawnM: 26,
    featherAt: [350, 1150],
    featherDone: [false, false],
    pieAt: [760, 1280],
    pieDone: [false, false],
    chaseAt: [600, 900],
    cornerAt: 1400,
    cornerDone: false,
    escaped: false,
    over: false,
    overReason: '',
    hiddenHay: null,
    gravyOn: false,
  };
  return { state, reset, step };

  function reset() {
    const fresh = createWorld(seed);
    for (const key of Object.keys(fresh.state)) state[key] = fresh.state[key];
    state.rng = createRandom(seed);
  }

  function pushMessage(text, color) {
    state.messages.push({ text, ttl: 2.6, color: color || '#FFB92E' });
    if (state.messages.length > 3) state.messages.shift();
  }

  function zoneSpeed() {
    let s = ZONES[state.zone].scroll;
    if (state.turkey.gravyT > 0) s *= 1.5;
    if (state.gravyOn) s *= 1.15;
    return s;
  }

  function spawnPattern() {
    const z = state.zone;
    const r = state.rng;
    const roll = r();
    if (z === 0) {
      if (roll < 0.34) { state.hazards.push(makeFence(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X - 60, 4, true)); }
      else if (roll < 0.52) { state.hazards.push(makeHay(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X + 30, 3, false)); }
      else if (roll < 0.68) { state.hazards.push(makeFence(SPAWN_X)); state.hazards.push(makeFence(SPAWN_X + 130)); }
      else if (roll < 0.84) { state.hazards.push(makeKnifeFall(SPAWN_X + 120, state.turkey.x + randRange(r, -40, 140))); }
      else { state.hazards.push(makeGravy(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X + 40, 5, false)); }
    } else if (z === 1) {
      if (roll < 0.22) { state.hazards.push(makeKnifeSwing(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X - 40, 3, false)); }
      else if (roll < 0.42) { state.hazards.push(makeFence(SPAWN_X)); state.hazards.push(makeNet(SPAWN_X + 150)); }
      else if (roll < 0.58) { state.hazards.push(makeHay(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X + 20, 4, true)); }
      else if (roll < 0.72) { state.hazards.push(makeOven(SPAWN_X)); }
      else if (roll < 0.86) { state.hazards.push(makeKnifeFall(SPAWN_X + 100, state.turkey.x + randRange(r, -60, 160))); state.hazards.push(makeFence(SPAWN_X + 260)); }
      else { state.hazards.push(makeNet(SPAWN_X)); state.hazards.push(makeGravy(SPAWN_X + 160)); }
    } else {
      if (roll < 0.26) { state.hazards.push(makeOven(SPAWN_X)); state.pickups.push(...cornArc(SPAWN_X - 80, 4, true)); }
      else if (roll < 0.46) { state.hazards.push(makeOven(SPAWN_X)); state.hazards.push(makeFence(SPAWN_X + 220)); }
      else if (roll < 0.64) { state.hazards.push(makeKnifeFall(SPAWN_X + 100, state.turkey.x + randRange(r, -60, 160))); state.hazards.push(makeKnifeSwing(SPAWN_X + 300)); }
      else if (roll < 0.82) { state.hazards.push(makeHay(SPAWN_X)); state.hazards.push(makeNet(SPAWN_X + 170)); }
      else { state.hazards.push(makeFence(SPAWN_X)); state.hazards.push(makeOven(SPAWN_X + 260)); }
    }
    // A corn trail between obstacles keeps the combo alive.
    if (r() < 0.3) state.pickups.push(...cornArc(SPAWN_X + 420, 4, false));
    // Scripted power-ups at fixed distances so every run has them.
    for (let i = 0; i < state.featherAt.length; i += 1) {
      if (!state.featherDone[i] && state.distanceM >= state.featherAt[i] - 20) {
        state.featherDone[i] = true;
        state.pickups.push(makeFeather(SPAWN_X + 100));
      }
    }
    for (let i = 0; i < state.pieAt.length; i += 1) {
      if (!state.pieDone[i] && state.distanceM >= state.pieAt[i] - 20) {
        state.pieDone[i] = true;
        state.pickups.push(makePie(SPAWN_X + 100));
      }
    }
    if (r() < 0.1) state.pickups.push(makeGravyBoost(SPAWN_X + 200, GROUND_Y - 170));
    const gap = z === 0 ? randRange(r, 30, 55) : z === 1 ? randRange(r, 26, 48) : randRange(r, 24, 44);
    state.nextSpawnM = state.distanceM + gap;
  }

  function nearestHay() {
    let best = null;
    for (const h of state.hazards) {
      if (h.kind !== H_HAY) continue;
      const d = Math.abs(h.sx - state.turkey.x);
      if (d < 150 && (best === null || d < Math.abs(best.sx - state.turkey.x))) best = h;
    }
    return best;
  }

  function applyHit(source) {
    const t = state.turkey;
    if (t.invuln > 0 || state.over || state.escaped) return 0;
    if (t.feather) {
      t.feather = false;
      t.featherT = 0;
      t.invuln = TURKEY.invulnerable;
      spawnPopup(state.particles, 'FEATHER SAVED YOU!', t.x, t.y - 30, '#FFD76A');
      spawnParticles(state.particles, state.rng, 'feather', t.x, t.y + 30, 14, 120);
      pushMessage('Golden Feather absorbed the hit!', '#FFD76A');
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.comboT = 0;
    t.invuln = TURKEY.invulnerable;
    state.farmer.gap = Math.min(state.farmer.gap + 5, 16);
    // A hit startles Bram into a sprint.
    if (state.farmer.state === FARMER_PATROL) {
      state.farmer.state = FARMER_CHASE;
      state.farmer.stateT = 0;
      state.farmer.throwT = 0.9;
      state.farmer.shoutT = 1.4;
    }
    state.particles.hitStop = 0.06;
    addTrauma(state.particles, 0.55);
    spawnParticles(state.particles, state.rng, 'feather', t.x, t.y + 40, 18, 160);
    if (source === 'knife') state.knifeHits += 1;
    if (state.lives <= 0) {
      state.over = true;
      state.overReason = source === 'farmer' ? 'farmer' : 'hazard';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function checkFeats() {
    const f = state.feats;
    if (state.corn >= 10) f.corn10 = true;
    if (state.corn >= 25) f.corn25 = true;
    if (state.maxCombo >= COMBO_MAX) f.combo8 = true;
    if (state.nearMiss >= 5) f.near5 = true;
    if (state.hidesUsed >= 3) f.hide3 = true;
    if (state.distanceM >= 1000) f.zone3 = true;
    if (state.escaped) {
      f.pardon = true;
      if (state.knifeHits === 0) f.nife = true;
    }
  }

  // One fixed step. `input` is { move, jumpPressed, jumpHeld, slidePressed, hidePressed }.
  // `harmless` (title backdrop): the world scrolls and things spawn, but nothing can
  // hurt the turkey and nothing scores.
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over || state.escaped) return events;
    // Hit-stop freezes the sim for a beat after a hit (game-feel, medium tier).
    if (state.particles.hitStop > 0) {
      state.particles.hitStop -= dt;
      updateParticles(state.particles, dt);
      return events;
    }
    state.tick += 1;
    state.time += dt;
    state.zone = zoneAt(state.distanceM);
    state.scrollSpeed = zoneSpeed();
    state.scrollX += state.scrollSpeed * dt;
    state.distanceM = state.scrollX / PX_PER_M;

    const t = state.turkey;
    const prevBottom = t.y + t.height;

    // Farmer AI triggers.
    const chaseTrigger = state.chaseAt.some((d) => state.distanceM >= d && state.distanceM - state.scrollSpeed * dt / PX_PER_M < d);
    const cornerTrigger = !state.cornerDone && state.distanceM >= state.cornerAt;
    if (cornerTrigger) state.cornerDone = true;
    let turkeyHit = false;

    // Turkey physics + hide.
    const canHide = nearestHay() !== null && t.onGround && !harmless;
    const jumpEvt = updateTurkey(t, input, state.tick, dt, canHide);
    if (jumpEvt === 'jump') {
      state.jumps += 1;
      spawnParticles(state.particles, state.rng, 'dust', t.x, GROUND_Y, 4, 40);
    }
    // Hiding pins the haystack to the turkey; the farmer loses the trail.
    if (t.hiding) {
      if (!state.hiddenHay) {
        state.hiddenHay = nearestHay();
        if (state.hiddenHay) {
          state.hidesUsed += 1;
          state.farmer.gap = Math.min(state.farmer.gap + 8, 16);
          state.farmer.state = FARMER_PATROL;
          state.farmer.stateT = 0;
          events |= EVENT_HIDE;
          spawnPopup(state.particles, 'HIDDEN!', t.x, t.y - 20, '#7ED491');
          pushMessage('Hidden in the haystack — Bram lost your trail!', '#7ED491');
        }
      }
      if (state.hiddenHay) state.hiddenHay.sx = t.x;
    } else if (state.hiddenHay) {
      state.hiddenHay = null;
    }

    // Farmer.
    const farmerBefore = state.farmer.state;
    updateFarmer(state.farmer, dt, {
      distanceM: state.distanceM, zone: state.zone, turkeyHit, chaseTrigger, cornerTrigger,
    });
    if (state.farmer.state === FARMER_CHASE && farmerBefore !== FARMER_CHASE) events |= EVENT_CHASE;
    // Bram throws carving knives while chasing — but only at a grounded turkey:
    // a knife thrown at a turkey standing on a haystack would be unavoidable.
    if (state.farmer.state === FARMER_CHASE && !harmless && state.turkey.y >= GROUND_Y - 130) {
      state.farmer.throwT -= dt;
      if (state.farmer.throwT <= 0) {
        state.farmer.throwT = FARMER.throwInterval + state.rng() * 0.8;
        const fx = farmerScreenX(t.x, state.farmer.gap);
        state.hazards.push(makeKnifeThrow(fx + 60, GROUND_Y - 190));
        spawnPopup(state.particles, 'GOBBLE!', fx, GROUND_Y - 220, '#FF5A3C');
      }
    }
    // Farmer catches the turkey if the gap closes to nothing.
    if (state.farmer.gap <= FARMER.catchGap && !harmless) {
      const ev = applyHit('farmer');
      events |= ev;
      turkeyHit = true;
      if (!(events & EVENT_OVER)) {
        state.farmer.gap = 7; // knockback: Bram stumbles back, the turkey slips away
        state.farmer.state = FARMER_PATROL;
      }
    }

    // Spawning.
    if (state.distanceM >= state.nextSpawnM) spawnPattern();

    // Hazards.
    updateHazards(state.hazards, dt, state.scrollSpeed, state.rng);
    state.gravyOn = false;
    const tb = turkeyBox(t);
    // Hurt box: shrunken a little so a 2 px graze on a fence that already passed
    // does not count as a hit (fairness — the "narrow escape" the brief wants).
    const hb = { x: tb.x + 12, y: tb.y + 6, w: tb.w - 24, h: tb.h - 6 };
    for (const h of state.hazards) {
      const box = hazardBox(h);
      const gap = boxGap(hb, box);
      if (gap < h.minDist) h.minDist = gap;
      // Near-miss: the hazard has passed the turkey closely without touching it.
      if (!h.nearCounted && h.sx + h.w / 2 < t.x - t.width / 2 - 4 && h.minDist < 40 && h.minDist > 0) {
        h.nearCounted = true;
        if (!harmless && (h.kind === H_KNIFE_FALL || h.kind === H_KNIFE_SWING || h.kind === H_KNIFE_THROW || h.kind === H_OVEN)) {
          state.nearMiss += 1;
          events |= EVENT_NEARMISS;
          // The near-miss callout sits up and to the right of the turkey, clear
          // of the corn score popups that cluster on the turkey itself.
          spawnPopup(state.particles, 'CLOSE! +250', t.x + 150, t.y - 110, '#FFB92E');
        }
      }
      if (harmless) continue;
      if (h.kind === H_GRAVY) {
        if (boxesOverlap(hb, box)) {
          state.gravyOn = true;
          t.gravySlip = 0.4;
        }
        continue;
      }
      if (h.kind === H_OVEN && h.phase !== 'flame') {
        // Oven base is a solid block you can land on; its flame is the killer.
        if (t.vy >= 0 && prevBottom <= box.y + 18 && tb.y + tb.h >= box.y && tb.x + tb.w > box.x + 6 && tb.x < box.x + box.w - 6) {
          t.y = box.y - t.height;
          t.vy = 0;
          t.onGround = true;
        } else if (boxesOverlap(hb, box) && hb.y + hb.h > box.y + 18) {
          events |= applyHit('oven');
        }
        continue;
      }
      // Solid, jumpable obstacles: land on top, or take the hit if you run into the side.
      if (h.kind === H_FENCE || h.kind === H_HAY || h.kind === H_NET) {
        if (t.vy >= 0 && prevBottom <= box.y + 18 && tb.y + tb.h >= box.y && tb.x + tb.w > box.x + 6 && tb.x < box.x + box.w - 6) {
          t.y = box.y - t.height;
          t.vy = 0;
          t.onGround = true;
        } else if (boxesOverlap(hb, box) && hb.y + hb.h > box.y + 18) {
          events |= applyHit(h.kind === H_HAY ? 'hay' : 'fence');
        }
        continue;
      }
      // Knives and flame: any overlap is a hit.
      if (boxesOverlap(hb, box)) {
        events |= applyHit(h.kind === H_OVEN ? 'oven' : 'knife');
      }
    }
    // Standing on a platform that scrolled away: start falling again.
    if (t.onGround && t.y < GROUND_Y - t.height - 1) {
      let supported = false;
      for (const h of state.hazards) {
        if (h.kind !== H_FENCE && h.kind !== H_HAY && h.kind !== H_NET && h.kind !== H_OVEN) continue;
        const box = hazardBox(h);
        if (Math.abs(t.y + t.height - box.y) < 3 && tb.x + tb.w > box.x + 4 && tb.x < box.x + box.w - 4) { supported = true; break; }
      }
      if (!supported) t.onGround = false;
    }
    // Farmer blocking the path in CORNER.
    if (state.farmer.state === FARMER_CORNER && !harmless) {
      const fb = farmerBox(state.farmer, t.x);
      if (boxesOverlap(tb, fb)) events |= applyHit('farmer');
    }

    // Pickups (not in the harmless title backdrop).
    updatePickups(state.pickups, dt, state.scrollSpeed, state.time);
    for (const p of state.pickups) {
      if (harmless) break;
      if (p.done) continue;
      if (!boxesOverlap(tb, pickupBox(p))) continue;
      p.done = true;
      if (p.kind === P_CORN) {
        state.corn += 1;
        state.combo = Math.min(state.combo + 1, COMBO_MAX);
        state.comboT = 4;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        const pts = SCORE.cornBase * state.combo;
        state.cornScore += pts;
        events |= EVENT_CORN;
        spawnPopup(state.particles, `+${pts}`, p.sx, p.y - 14, '#F2C94C');
        spawnParticles(state.particles, state.rng, 'spark', p.sx, p.y, 5, 50);
      } else if (p.kind === P_FEATHER) {
        t.feather = true;
        t.featherT = 10;
        events |= EVENT_POWERUP;
        spawnPopup(state.particles, 'GOLDEN FEATHER!', p.sx, p.y - 14, '#FFD76A');
        pushMessage('Golden Feather — shield + double-jump for 10 s!', '#FFD76A');
      } else if (p.kind === P_PIE) {
        state.lives = Math.min(LIVES, state.lives + 1);
        events |= EVENT_POWERUP;
        spawnPopup(state.particles, '+1 LIFE!', p.sx, p.y - 14, '#FF8FB0');
        pushMessage('Pumpkin Pie — +1 life!', '#FF8FB0');
      } else if (p.kind === P_GRAVY) {
        t.gravyT = 3;
        events |= EVENT_POWERUP;
        spawnPopup(state.particles, 'GRAVY BOOST!', p.sx, p.y - 14, '#C98A4B');
        pushMessage('Gravy Boost — +50% speed for 3 s!', '#C98A4B');
      }
    }

    // Combo decay.
    if (state.comboT > 0) {
      state.comboT -= dt;
      if (state.comboT <= 0) state.combo = 0;
    }

    // Score: distance + corn (combo-weighted) + near-misses. One formula, one source.
    // The harmless title backdrop scores nothing.
    state.score = harmless ? 0 : Math.floor(state.distanceM * SCORE.perMetre) + state.cornScore + state.nearMiss * SCORE.nearMiss;

    // The Pardon Gate.
    if (state.distanceM >= GATE_M && !harmless) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }

    // Ambient leaves drifting across the farmyard.
    if (state.rng() < 0.06) {
      spawnParticles(state.particles, state.rng, 'leaf', 1280 + state.rng() * 60, 80 + state.rng() * 240, 1, 30);
    }
    updateParticles(state.particles, dt);
    for (let i = state.messages.length - 1; i >= 0; i -= 1) {
      state.messages[i].ttl -= dt;
      if (state.messages[i].ttl <= 0) state.messages.splice(i, 1);
    }
    checkFeats();
    return events;
  }

  return { state, reset, step };
}

export function zoneLabel(zone) {
  return ZONES[zone].label;
}

export function featsList(state) {
  return FEATS.map((f) => ({ ...f, earned: !!state.feats[f.id] }));
}
