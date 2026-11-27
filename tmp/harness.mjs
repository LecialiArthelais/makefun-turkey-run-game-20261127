// Headless play-test harness for PARDON OR PLATE (Node, no browser).
// Stubs window/document/canvas with a Proxy 2D context that absorbs every call,
// then imports the real game and drives it: staged shots + scripted live play.
// Usage: node harness.mjs [shot-name]  — no arg runs all four shots + a live run.
import { pathToFileURL } from 'node:url';

const REPO = '/home/hatch/workspace/makefun/turkey-run-game-20261127/repo';

function makeCtx() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(_t, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
      if (prop === 'measureText') return (txt) => ({ width: String(txt).length * 10 });
      if (prop === 'getImageData') return () => ({ data: [] });
      if (prop === 'roundRect') return () => {};
      return () => {};
    },
    set() { return true; },
  });
}

function makeWindow(search) {
  const listeners = {};
  const rafQueue = [];
  let now = 1000;
  const local = new Map();
  const canvas = {
    width: 1280, height: 720,
    getContext: () => makeCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    addEventListener: (type, fn) => { (listeners['canvas:' + type] ??= []).push(fn); },
    style: {},
  };
  const status = { textContent: '' };
  const win = {
    location: { search },
    localStorage: {
      getItem: (k) => (local.has(k) ? local.get(k) : null),
      setItem: (k, v) => local.set(k, String(v)),
    },
    performance: { now: () => now },
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn); },
    AudioContext: undefined,
    __shotReady: false,
    __shotGame: null,
    __raf: rafQueue,
    __advance: (ms) => { now += ms; },
    __fire: (type, ev) => { for (const fn of listeners[type] || []) fn(ev || {}); },
  };
  const doc = {
    readyState: 'complete',
    getElementById: (id) => (id === 'game' ? canvas : id === 'status' ? status : null),
    addEventListener: () => {},
  };
  return { win, doc, canvas, status };
}

function check(cond, label) {
  console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${label}`);
  return cond;
}

async function runShot(name, seed) {
  const { win, doc } = makeWindow(`?shot=${name}&seed=${seed}`);
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.performance = win.performance;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.localStorage = win.localStorage;
  const modPath = pathToFileURL(REPO + '/game/src/main.js').href;
  await import(modPath + `?run=${name}-${Date.now()}`);
  const g = win.__shotGame;
  const s = g.world.state;
  const summary = {
    shot: name,
    ready: win.__shotReady,
    phase: g.phase,
    score: s.score,
    distanceM: Math.round(s.distanceM),
    zone: s.zone,
    lives: s.lives,
    corn: s.corn,
    combo: s.combo,
    maxCombo: s.maxCombo,
    nearMiss: s.nearMiss,
    farmerState: s.farmer.state,
    farmerGap: +s.farmer.gap.toFixed(1),
    hidesLeft: s.turkey.hidesLeft,
    time: +s.time.toFixed(1),
    hazards: s.hazards.length,
    escaped: s.escaped,
    over: s.over,
  };
  console.log(JSON.stringify(summary));
  // Consistency asserts (analysis §4.5): score = distance*10 + cornScore + nearMiss*250
  // (in the harmless title backdrop the score is 0 by design).
  const expectedScore = name === 'title' ? 0 : Math.floor(s.distanceM * 10) + s.cornScore + s.nearMiss * 250;
  let ok = true;
  ok = check(win.__shotReady, 'window.__shotReady set') && ok;
  ok = check(s.score === expectedScore, `score ${s.score} == distance*10 + cornScore + nearMiss*250 (${expectedScore})`) && ok;
  if (name === 'title') ok = check(g.phase === 'title', 'phase is title') && ok;
  if (name === 'run') {
    ok = check(g.phase === 'play', 'phase is play') && ok;
    ok = check(s.zone === 1, `zone 2 (barn) at ${Math.round(s.distanceM)} m`) && ok;
    ok = check(s.distanceM >= 640 && s.distanceM < 800, `distance in zone 2 (${Math.round(s.distanceM)} m)`) && ok;
    ok = check(s.lives >= 1, `lives ${s.lives}`) && ok;
  }
  if (name === 'chase') {
    ok = check(g.phase === 'play', 'phase is play') && ok;
    ok = check(s.zone === 2, `zone 3 (kitchen) at ${Math.round(s.distanceM)} m`) && ok;
    ok = check(s.farmer.state === 'CHASE', `farmer CHASE (got ${s.farmer.state})`) && ok;
    ok = check(s.farmer.gap < 5, `farmer gap ${s.farmer.gap.toFixed(1)} m < 5`) && ok;
    ok = check(s.lives === 1, `lives 1/3 (got ${s.lives})`) && ok;
    ok = check(s.nearMiss >= 1, `near-miss recorded (${s.nearMiss})`) && ok;
  }
  if (name === 'escaped') {
    ok = check(g.phase === 'escaped', `phase escaped (got ${g.phase})`) && ok;
    ok = check(s.escaped && s.distanceM >= 1500, `gate reached at ${Math.round(s.distanceM)} m`) && ok;
    ok = check(s.time > 60 && s.time < 240, `timer ${s.time.toFixed(0)} s plausible for 1500 m`) && ok;
  }
  return ok;
}

async function runLive() {
  console.log('--- live play-test (scripted inputs, no browser) ---');
  const { win, doc } = makeWindow('?seed=11');
  globalThis.window = win;
  globalThis.document = doc;
  globalThis.performance = win.performance;
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.localStorage = win.localStorage;
  const modPath = pathToFileURL(REPO + '/game/src/main.js').href;
  await import(modPath + `?run=live-${Date.now()}`);
  const g = win.__shotGame;
  // Pump the rAF loop manually: each queued frame runs the loop once, on a
  // monotonically increasing clock (16.7 ms per frame).
  let clock = 1000;
  const pump = (frames) => {
    for (let i = 0; i < frames; i += 1) {
      clock += 16.7;
      const fns = win.__raf.splice(0);
      for (const fn of fns) fn(clock);
    }
  };
  pump(5);
  let ok = true;
  ok = check(g.phase === 'title', 'starts on title') && ok;
  // Press Enter to start.
  win.__fire('keydown', { code: 'Enter', preventDefault() {}, repeat: false });
  pump(5);
  ok = check(g.phase === 'play', 'Enter starts the game') && ok;
  // Pause / resume, text state and advanceTime — checked while the game is
  // still alive, before the blind 20 s play below.
  win.__fire('keydown', { code: 'KeyP', preventDefault() {}, repeat: false });
  pump(3);
  ok = check(g.phase === 'paused', 'P pauses') && ok;
  win.__fire('keydown', { code: 'KeyP', preventDefault() {}, repeat: false });
  pump(3);
  ok = check(g.phase === 'play', 'P resumes') && ok;
  const st = g.world.state;
  // render_game_to_text works and matches the live state.
  const txt = JSON.parse(win.render_game_to_text());
  ok = check(txt.mode === g.phase && txt.score === st.score, 'render_game_to_text matches state') && ok;
  // advanceTime steps deterministically.
  const d0 = st.distanceM;
  win.advanceTime(1000);
  ok = check(g.world.state.distanceM > d0, 'advanceTime(1000) advances the sim') && ok;
  // Play 20 s with jump presses (a blind player: may die, that is fine).
  for (let s = 0; s < 20; s += 1) {
    if (s % 3 === 0) win.__fire('keydown', { code: 'Space', preventDefault() {}, repeat: false });
    if (s % 3 === 1) win.__fire('keyup', { code: 'Space' });
    pump(60);
    if (g.phase !== 'play') break;
  }
  const st2 = g.world.state;
  console.log(JSON.stringify({ phase: g.phase, distanceM: Math.round(st2.distanceM), score: st2.score, lives: st2.lives, corn: st2.corn }));
  ok = check(st2.distanceM > 100, `turkey ran ${Math.round(st2.distanceM)} m in 20 s`) && ok;
  return ok;
}

const only = process.argv[2];
let allOk = true;
const shots = only ? [only] : ['title', 'run', 'chase', 'escaped'];
for (const name of shots) {
  console.log(`--- shot: ${name} (seed 7) ---`);
  allOk = (await runShot(name, 7)) && allOk;
}
if (!only) allOk = (await runLive()) && allOk;
console.log(allOk ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
process.exit(allOk ? 0 : 1);
