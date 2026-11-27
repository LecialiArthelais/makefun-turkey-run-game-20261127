// All sound is synthesised with WebAudio (oscillators + filtered noise): zero audio files,
// zero network. Audio starts only after a user gesture (autoplay policy); in staged
// screenshot mode (?shot=) it stays off entirely so frames are silent and deterministic.
export function createAudio() {
  return { ctx: null, muted: false, musicTimer: 0, musicStep: 0, started: false };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    return audio.ctx;
  } catch {
    return null;
  }
}

export function startAudio(audio) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  audio.started = true;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
}

function tone(audio, freq, dur, type, vol, when, slideTo) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  const t0 = audio.ctx.currentTime + (when || 0);
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(audio, dur, vol, filterFreq, when) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  const t0 = audio.ctx.currentTime + (when || 0);
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 1200;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol || 0.15, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(audio.ctx.destination);
  src.start(t0);
}

export function playJump(audio) { tone(audio, 280, 0.16, 'sine', 0.14, 0, 620); }
export function playPickup(audio, combo) {
  const base = 620 + Math.min(combo, 8) * 40;
  tone(audio, base, 0.09, 'sine', 0.12);
  tone(audio, base * 1.5, 0.12, 'sine', 0.1, 0.07);
}
export function playHit(audio) {
  noise(audio, 0.22, 0.22, 900);
  tone(audio, 220, 0.3, 'sawtooth', 0.14, 0, 70);
}
export function playNearMiss(audio) { tone(audio, 880, 0.08, 'triangle', 0.1); tone(audio, 1320, 0.1, 'triangle', 0.09, 0.06); }
export function playAlarm(audio) { tone(audio, 392, 0.12, 'square', 0.11); tone(audio, 523, 0.14, 'square', 0.11, 0.13); }
export function playOven(audio) { noise(audio, 0.4, 0.12, 500); }
export function playHide(audio) { tone(audio, 520, 0.2, 'sine', 0.1, 0, 260); }
export function playPower(audio) {
  tone(audio, 523, 0.1, 'triangle', 0.12);
  tone(audio, 659, 0.1, 'triangle', 0.12, 0.09);
  tone(audio, 784, 0.18, 'triangle', 0.12, 0.18);
}
export function playWin(audio) {
  [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.28, 'triangle', 0.13, i * 0.14));
}
export function playCaught(audio) {
  [392, 330, 262, 196].forEach((f, i) => tone(audio, f, 0.32, 'sawtooth', 0.11, i * 0.18));
}

// Simple 112 BPM loop: a walking bassline under a pentatonic melody. The scheduler is
// driven from the game loop (updateAudio) so it pauses with the game.
const BASS = [110, 0, 110, 0, 130.8, 0, 98, 0, 110, 0, 110, 0, 146.8, 130.8, 98, 0];
const MELODY = [440, 0, 523, 659, 0, 587, 523, 0, 440, 0, 392, 440, 523, 0, 587, 0];

export function updateAudio(audio, dt) {
  if (!audio.ctx || audio.muted || !audio.started) return;
  audio.musicTimer -= dt;
  if (audio.musicTimer > 0) return;
  audio.musicTimer = 60 / 112 / 2; // eighth notes at 112 BPM
  const step = audio.musicStep % 16;
  audio.musicStep += 1;
  const bass = BASS[step];
  if (bass) tone(audio, bass, 0.22, 'triangle', 0.05);
  const mel = MELODY[step];
  if (mel && step % 2 === 0) tone(audio, mel, 0.16, 'sine', 0.035);
}
