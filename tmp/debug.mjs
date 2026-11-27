// Debug: step the world with the autopilot and log every hit + jump.
import { pathToFileURL } from 'node:url';

const REPO = '/home/hatch/workspace/makefun/turkey-run-game-20261127/repo';

function makeCtx() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(_t, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      if (prop === 'measureText') return () => ({ width: 0 });
      return () => {};
    },
    set() { return true; },
  });
}

const canvas = { width: 1280, height: 720, getContext: () => makeCtx(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), addEventListener: () => {}, style: {} };
const local = new Map();
globalThis.window = {
  location: { search: '?seed=7' },
  localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, String(v)) },
  performance: { now: () => 1000 },
  requestAnimationFrame: () => {},
  addEventListener: () => {},
  AudioContext: undefined,
};
globalThis.document = { readyState: 'complete', getElementById: (id) => (id === 'game' ? canvas : { textContent: '' }), addEventListener: () => {} };

const { createWorld, EVENT_HIT, EVENT_OVER } = await import(pathToFileURL(REPO + '/game/src/world.js').href);
const { createAutopilot, autopilotInput } = await import(pathToFileURL(REPO + '/game/src/shots.js').href);
const { STEP } = await import(pathToFileURL(REPO + '/game/src/config.js').href);

const world = createWorld(7);
const s = world.state;
const ap = createAutopilot();
let prevLives = s.lives;
let jumps = 0;
for (let i = 0; i < 60 * 130; i += 1) {
  const inp = autopilotInput(s, ap);
  if (inp.jumpPressed) jumps += 1;
  const ev = world.step(STEP, inp, false);
  if (s.lives < prevLives) {
    const t = s.turkey;
    const near = s.hazards.map((h) => `${h.kind}@${Math.round(h.sx)}`).join(',');
    // Which hazard actually overlaps the turkey's hurt box right now?
    const hb = { x: t.x - 43 + 12, y: t.y + 6, w: 62, h: t.height - 6 };
    const overlapping = [];
    for (const h of s.hazards) {
      const { hazardBox } = await import(pathToFileURL(REPO + '/game/src/hazards.js').href);
      const b = hazardBox(h);
      if (hb.x < b.x + b.w && hb.x + hb.w > b.x && hb.y < b.y + b.h && hb.y + hb.h > b.y) {
        overlapping.push(`${h.kind}@${Math.round(h.sx)} box=${JSON.stringify(b)} phase=${h.phase || ''}`);
      }
    }
    console.log(`HIT t=${s.time.toFixed(2)} d=${Math.round(s.distanceM)}m lives ${prevLives}->${s.lives} turkey x=${Math.round(t.x)} y=${Math.round(t.y)} vy=${Math.round(t.vy)} ground=${t.onGround} invuln=${t.invuln.toFixed(2)} farmer=${s.farmer.state} gap=${s.farmer.gap.toFixed(1)} hazards: ${near} OVERLAP: ${overlapping.join(' | ') || 'none (farmer?)'}`);
    prevLives = s.lives;
  }
  if (ev & EVENT_OVER) { console.log(`OVER at t=${s.time.toFixed(2)} d=${Math.round(s.distanceM)} jumps=${jumps}`); break; }
  if (s.distanceM >= 1500) { console.log(`SURVIVED to 1500m, t=${s.time.toFixed(1)} lives=${s.lives} jumps=${jumps}`); break; }
}
