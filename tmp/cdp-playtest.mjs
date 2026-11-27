// Interactive playtest in real headless Chromium via CDP (Node stdlib only):
// title -> Start -> play -> pause/resume -> caught -> restart -> escaped screen,
// plus a network check (only localhost requests allowed).
// Usage: node tmp/cdp-playtest.mjs
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const REPO = new URL('..', import.meta.url).pathname;
const PORT = 8091;
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
const CDP_PORT = 9223;
const BASE = `http://localhost:${PORT}/index.html?seed=7`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
const fail = (name, detail) => check(name, false, detail);

async function waitFor(fn, timeoutMs = 15000, label = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(200);
  }
  throw new Error(`timeout waiting for ${label}`);
}

const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: REPO, stdio: 'ignore' });
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${CDP_PORT}`,
  '--user-data-dir=/tmp/turkey-cdp-profile', '--window-size=1280,720',
  '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', 'about:blank',
], { stdio: 'ignore' });

let ws;
try {
  await waitFor(async () => {
    const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
    return r.ok;
  }, 20000, 'CDP port');
  await waitFor(async () => {
    const r = await fetch(`http://localhost:${PORT}/index.html`);
    return r.ok;
  }, 15000, 'game server');
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const requests = [];
  let loadFired = false;
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else if (msg.method === 'Network.requestWillBeSent') {
      requests.push(msg.params.request.url);
    } else if (msg.method === 'Page.loadEventFired') {
      loadFired = true;
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
    setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error(`timeout ${method}`)); } }, 20000);
  });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const key = async (code, k, vk) => {
    for (const type of ['keyDown', 'keyUp']) {
      await send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk });
    }
  };
  const shotPng = async (path) => {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path, Buffer.from(r.data, 'base64'));
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Page.navigate', { url: BASE });
  await waitFor(() => loadFired, 15000, 'page load');
  await waitFor(() => evalJs('!!window.__shotGame'), 15000, 'game boot');

  // 1. Title screen.
  const text0 = await evalJs('window.render_game_to_text()');
  check('title screen loads', text0.includes('title'), JSON.stringify(text0).slice(0, 120));

  // 2. Enter starts the game.
  await key('Enter', 'Enter', 13);
  await sleep(400);
  check('Enter starts play', await evalJs('window.__shotGame.phase') === 'play');

  // 3. Real-time play: the world scrolls (rAF drives the sim).
  await sleep(3000);
  const d1 = await evalJs('window.__shotGame.world.state.distanceM');
  const phase1 = await evalJs('window.__shotGame.phase');
  check('real-time play advances distance', d1 > 50 && phase1 === 'play', `distance ${d1.toFixed(0)} m, phase ${phase1}`);
  await shotPng(`${REPO}tmp/playtest-play.png`);

  // 4. P pauses and resumes.
  await key('KeyP', 'p', 80);
  await sleep(300);
  check('P pauses', await evalJs('window.__shotGame.phase') === 'paused');
  await shotPng(`${REPO}tmp/playtest-paused.png`);
  await key('KeyP', 'p', 80);
  await sleep(300);
  check('P resumes', await evalJs('window.__shotGame.phase') === 'play');

  // 5. A blind turkey gets caught (advance the sim in 5 s chunks).
  let caught = false;
  for (let i = 0; i < 24; i += 1) {
    await evalJs('window.advanceTime(5000)');
    if ((await evalJs('window.__shotGame.phase')) === 'caught') { caught = true; break; }
  }
  check('blind turkey gets caught', caught);
  await shotPng(`${REPO}tmp/playtest-caught.png`);

  // 6. R restarts from the caught screen.
  await key('KeyR', 'r', 82);
  await sleep(400);
  const phase6 = await evalJs('window.__shotGame.phase');
  const d6 = await evalJs('window.__shotGame.world.state.distanceM');
  check('R restarts after caught', phase6 === 'play' && d6 < 15, `phase ${phase6}, distance ${d6.toFixed(1)} m`);

  // 7. Escaped screen renders in real Chrome.
  loadFired = false;
  await send('Page.navigate', { url: `http://localhost:${PORT}/index.html?shot=escaped&seed=7` });
  await waitFor(() => loadFired, 15000, 'escaped page load');
  await waitFor(() => evalJs('window.__shotReady === true'), 20000, 'escaped staging');
  check('escaped screen renders', await evalJs('window.__shotGame.phase') === 'escaped');
  await shotPng(`${REPO}tmp/playtest-escaped.png`);

  // 8. Zero network: every request went to localhost only.
  const external = requests.filter((u) => !u.startsWith(`http://localhost:${PORT}`) && !u.startsWith('data:'));
  check('zero external network requests', external.length === 0, external.slice(0, 3).join(', ') || `${requests.length} localhost requests`);
  const resources = await evalJs('performance.getEntriesByType("resource").map(r => r.name)');
  const extRes = resources.filter((u) => !u.startsWith(`http://localhost:${PORT}`));
  check('zero external resources', extRes.length === 0, extRes.slice(0, 3).join(', ') || `${resources.length} localhost resources`);
} catch (err) {
  fail('playtest driver', String(err && err.message || err));
} finally {
  try { ws && ws.close(); } catch { /* ignore */ }
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed === 0 ? 'ALL PLAYTEST CHECKS PASSED' : `${failed} PLAYTEST CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
