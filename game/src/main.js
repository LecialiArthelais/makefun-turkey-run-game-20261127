// PARDON OR PLATE — Gobble's Great Escape. Boot, fixed-step loop, state machine, ?shot= staging.
// Screens: title | play | paused | caught | escaped (+ how-to overlay).
// Exposes window.render_game_to_text and window.advanceTime for scripted play-tests.
import { VIEW, STEP, BEST_KEY, GATE_M } from './config.js';
import { createWorld, EVENT_HIT, EVENT_CORN, EVENT_OVER, EVENT_ESCAPED, EVENT_NEARMISS, EVENT_HIDE, EVENT_POWERUP, EVENT_CHASE } from './world.js';
import { createAutopilot, autopilotInput, stageShot } from './shots.js';
import { createRenderer, drawScene } from './render.js';
import { drawHud, drawTitle, drawHowTo, drawPaused, drawEscaped, drawCaught } from './hud.js';
import { createInput } from './input.js';
import {
  createAudio, startAudio, setMuted, updateAudio,
  playJump, playPickup, playHit, playNearMiss, playAlarm, playOven, playHide, playPower, playWin, playCaught,
} from './audio.js';
import { shakeOffset } from './particles.js';

export function createGame(seed) {
  const world = createWorld(seed);
  const game = {
    seed,
    world,
    phase: 'title', // title | play | paused | caught | escaped
    howto: false,
    best: 0,
    audio: createAudio(),
    titlePilot: createAutopilot(),
    shake: { x: 0, y: 0 },
    muted: false,
  };
  try {
    game.best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    game.best = 0;
  }
  return game;
}

function resetGame(game, newSeed) {
  const seed = newSeed ?? Math.floor(Math.random() * 4294967296);
  const fresh = createGame(seed);
  for (const key of Object.keys(fresh)) game[key] = fresh[key];
  game.audio = game.audio || createAudio();
}

function saveBest(game) {
  const score = game.world.state.score;
  if (score > game.best) {
    game.best = score;
    try {
      window.localStorage.setItem(BEST_KEY, String(game.best));
    } catch {
      // storage unavailable: best score just lives for the session
    }
  }
}

// One fixed step of the simulation. `input` is the live keyboard/mouse input (null in
// staged runs, where the autopilot drives instead).
export function stepGame(game, input, dt) {
  const world = game.world;
  const s = world.state;
  if (game.phase === 'title') {
    world.step(STEP, autopilotInput(s, game.titlePilot), true);
    return;
  }
  if (game.phase !== 'play') return;
  const t = s.turkey;
  const ctrl = {
    move: input ? input.move() : 0,
    jumpPressed: input ? input.takeJumpPressed() : false,
    jumpHeld: input ? input.jumpHeld() : false,
    slidePressed: input ? input.takeSlidePressed() : false,
    hidePressed: input ? input.takeHidePressed() : false,
  };
  const events = world.step(STEP, ctrl, false);
  if (events & EVENT_HIT) {
    if (s.lives > 0) playHit(game.audio);
  }
  if (events & EVENT_CORN) playPickup(game.audio, s.combo);
  if (events & EVENT_NEARMISS) playNearMiss(game.audio);
  if (events & EVENT_HIDE) playHide(game.audio);
  if (events & EVENT_POWERUP) playPower(game.audio);
  if (events & EVENT_CHASE) playAlarm(game.audio);
  // Oven telegraph clicks: any oven in telegraph phase near the turkey.
  for (const h of s.hazards) {
    if (h.kind === 'oven' && h.phase === 'telegraph' && h.phaseT > 0.48 && h.phaseT < 0.52) playOven(game.audio);
  }
  if (events & EVENT_ESCAPED) {
    game.phase = 'escaped';
    // The victory screen is clean: no leftover score popups over the turkey.
    s.particles.popups.length = 0;
    saveBest(game);
    playWin(game.audio);
  } else if (events & EVENT_OVER) {
    game.phase = 'caught';
    saveBest(game);
    playCaught(game.audio);
  }
  updateAudio(game.audio, dt);
}

function handleMenuAction(game, input, action) {
  if (action === 'start') {
    startAudio(game.audio);
    game.phase = 'play';
  } else if (action === 'howto') {
    game.howto = true;
  } else if (action === 'close-howto') {
    game.howto = false;
  } else if (action === 'resume') {
    game.phase = 'play';
  } else if (action === 'restart') {
    resetGame(game);
    startAudio(game.audio);
    game.phase = 'play';
  } else if (action === 'title') {
    resetGame(game);
    game.phase = 'title';
  }
}

export function createGameShell(canvas, seed) {
  const renderer = createRenderer(canvas);
  const game = createGame(seed);
  const input = createInput(canvas);
  return { renderer, game, input };
}

function renderFrame(shell) {
  const { renderer, game, input } = shell;
  const { ctx } = renderer;
  const s = game.world.state;
  game.shake = shakeOffset(s.particles, game.world.state.rng);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawScene(renderer, game);
  if (game.phase === 'play' || game.phase === 'paused') drawHud(ctx, game, input);
  if (game.phase === 'title') {
    if (game.howto) drawHowTo(ctx, game, input);
    else drawTitle(ctx, game, input);
  } else if (game.phase === 'paused') {
    drawPaused(ctx, game, input);
  } else if (game.phase === 'escaped') {
    drawHud(ctx, game, input);
    drawEscaped(ctx, game, input);
  } else if (game.phase === 'caught') {
    drawCaught(ctx, game, input);
  }
  const status = document.getElementById('status');
  if (status) {
    const text = game.phase === 'play'
      ? `Playing. ${s.distanceM | 0} metres. Score ${s.score}. ${s.lives} lives.`
      : game.phase;
    if (status.textContent !== text) status.textContent = text;
  }
  input.endFrame();
}

function renderGameToText(game) {
  const s = game.world.state;
  const t = s.turkey;
  const near = [];
  for (const h of s.hazards) {
    if (h.sx > t.x - 100 && h.sx < t.x + 500) {
      near.push({ kind: h.kind, x: Math.round(h.sx), y: h.kind === 'oven' ? h.phase : Math.round(h.y ?? 0) });
    }
  }
  for (const p of s.pickups) {
    if (!p.done && p.sx > t.x - 100 && p.sx < t.x + 500) {
      near.push({ kind: p.kind, x: Math.round(p.sx), y: Math.round(p.y) });
    }
  }
  return JSON.stringify({
    mode: game.phase,
    coords: 'origin top-left, x right, y down, 1280x720',
    turkey: { x: Math.round(t.x), y: Math.round(t.y), vy: Math.round(t.vy), onGround: t.onGround, sliding: t.sliding, hiding: t.hiding, invuln: +t.invuln.toFixed(2) },
    farmer: { state: s.farmer.state, gapM: +s.farmer.gap.toFixed(1) },
    score: s.score,
    distanceM: Math.round(s.distanceM),
    gateM: GATE_M,
    zone: s.zone,
    lives: s.lives,
    combo: s.combo,
    corn: s.corn,
    nearMiss: s.nearMiss,
    hidesLeft: t.hidesLeft,
    time: +s.time.toFixed(1),
    entities: near.slice(0, 12),
  });
}

function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || 7) || 7;
  const shot = params.get('shot');
  const shell = createGameShell(canvas, seed);
  const { game, input } = shell;
  window.__shotGame = game; // debug handle for headless play-tests; harmless in the browser
  window.render_game_to_text = () => renderGameToText(game);
  window.advanceTime = (ms) => {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i += 1) stepGame(game, input, STEP);
    renderFrame(shell);
  };
  if (shot) {
    // Staged screenshot: play the rules forward, paint twice, signal readiness.
    const staged = stageShot(shot, game.world);
    game.phase = staged.screen === 'escaped' ? 'escaped' : staged.screen === 'title' ? 'title' : 'play';
    game.best = staged.best;
    renderFrame(shell);
    renderFrame(shell);
    window.__shotReady = true;
    return;
  }
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const realDt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.phase === 'play' || game.phase === 'title') {
      acc += realDt;
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        stepGame(game, input, STEP);
        acc -= STEP;
        steps += 1;
      }
      if (steps === 5) acc = 0;
    } else {
      acc = 0;
    }
    // Menu keys (take the queued actions exactly once per frame).
    const actions = input.takeActions();
    if ((actions & 2) !== 0) { // ACTION_PAUSE
      if (game.phase === 'play') game.phase = 'paused';
      else if (game.phase === 'paused') game.phase = 'play';
      else if (game.phase === 'title' && game.howto) game.howto = false;
    }
    if ((actions & 4) !== 0 && (game.phase === 'paused' || game.phase === 'caught' || game.phase === 'escaped')) {
      handleMenuAction(game, input, 'restart');
    }
    if ((actions & 8) !== 0 && game.phase === 'title') {
      game.howto = !game.howto;
    }
    if ((actions & 1) !== 0) { // ACTION_CONFIRM
      if (game.phase === 'title' && !game.howto) handleMenuAction(game, input, 'start');
      else if (game.phase === 'caught' || game.phase === 'escaped') handleMenuAction(game, input, 'restart');
      else if (game.phase === 'paused') handleMenuAction(game, input, 'resume');
    }
    if (input.takeMutePressed()) {
      game.muted = !game.muted;
      setMuted(game.audio, game.muted);
    }
    // Mouse clicks on menu buttons.
    const clicked = input.clickButton();
    if (clicked) handleMenuAction(game, input, clicked);
    renderFrame(shell);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
