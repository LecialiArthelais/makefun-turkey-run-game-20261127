// Debug 2: trace autopilot decisions around the first fence.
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

const { createWorld, EVENT_OVER } = await import(pathToFileURL(REPO + '/game/src/world.js').href);
const { createAutopilot, autopilotInput } = await import(pathToFileURL(REPO + '/game/src/shots.js').href);
const { STEP } = await import(pathToFileURL(REPO + '/game/src/config.js').href);

const world = createWorld(7);
const s = world.state;
const ap = createAutopilot();
for (let i = 0; i < 60 * 40; i += 1) {
  const inp = autopilotInput(s, ap);
  const t = s.turkey;
  if ((s.time > 34.2 && s.time < 36.2 && i % 3 === 0) || inp.jumpPressed && s.time > 34) {
    const hz = s.hazards.map((h) => `${h.kind}@${Math.round(h.sx)}`).join(',') || 'none';
    console.log(`t=${s.time.toFixed(2)} turkey x=${Math.round(t.x)} y=${Math.round(t.y)} ground=${t.onGround} vy=${Math.round(t.vy)} inp=${JSON.stringify(inp)} hazards: ${hz}`);
  }
  const ev = world.step(STEP, inp, false);
  if (ev & EVENT_OVER) { console.log('OVER'); break; }
}
