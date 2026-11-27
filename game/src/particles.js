// Particles, floating popups and trauma-based screen shake (game-feel skill).
// Pure simulation: every spawn draws from the seeded RNG, so staged frames are repeatable.
// Shake moves only the camera — never the bodies — and hit-stop freezes only the sim.
export function createParticles() {
  return { list: [], popups: [], shake: 0, hitStop: 0 };
}

export function spawnParticles(p, rng, kind, x, y, count, spread) {
  for (let i = 0; i < count; i += 1) {
    if (p.list.length > 220) return;
    const a = rng() * Math.PI * 2;
    const sp = 20 + rng() * (spread || 60);
    p.list.push({
      kind,
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - (kind === 'leaf' ? 12 : 30),
      ttl: 0.5 + rng() * 0.7,
      max: 1.2,
      size: 3 + rng() * 5,
      rot: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 6,
    });
  }
}

export function spawnPopup(p, text, x, y, color) {
  // Stagger simultaneous popups in both axes so "+800" over "+800" over
  // "CLOSE!" never lands on the same pixels: a running sequence number gives
  // every popup its own slot, even when earlier ones have already faded.
  p.seq = (p.seq || 0) + 1;
  const slot = p.seq % 3;
  p.popups.push({
    text, x: x + (slot - 1) * 34, y: y - slot * 26, ttl: 1.4, color: color || '#FFB92E',
  });
  if (p.popups.length > 8) p.popups.shift();
}

export function addTrauma(p, amount) {
  p.shake = Math.min(1, p.shake + amount);
}

export function updateParticles(p, dt) {
  for (let i = p.list.length - 1; i >= 0; i -= 1) {
    const pt = p.list[i];
    pt.ttl -= dt;
    if (pt.ttl <= 0) {
      p.list.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vr * dt;
    if (pt.kind === 'leaf') {
      pt.vy += 18 * dt; // leaves flutter down slowly
      pt.vx += Math.sin(pt.ttl * 9 + pt.rot) * 14 * dt;
    } else if (pt.kind === 'smoke') {
      pt.vy -= 26 * dt;
      pt.size += 14 * dt;
    } else {
      pt.vy += 260 * dt; // sparks, dust and feathers fall
    }
  }
  for (let i = p.popups.length - 1; i >= 0; i -= 1) {
    const pop = p.popups[i];
    pop.ttl -= dt;
    pop.y -= 34 * dt;
    if (pop.ttl <= 0) p.popups.splice(i, 1);
  }
  p.shake = Math.max(0, p.shake - dt * 1.6);
}

export function shakeOffset(p, rng) {
  if (p.shake <= 0) return { x: 0, y: 0 };
  const s = p.shake * p.shake * 9;
  return { x: (rng() - 0.5) * s * 2, y: (rng() - 0.5) * s * 2 };
}
