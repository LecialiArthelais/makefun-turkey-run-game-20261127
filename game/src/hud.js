// HUD, title screen, how-to, pause and both end screens — all drawn on the canvas so
// screenshots capture them. Key numbers are >= 36 px and consistent across shots: every
// number comes from the same live state, never from a staging constant.
import { GATE_M, LIVES, PALETTE, VIEW } from './config.js';
import { farmerDanger, FARMER_CHASE } from './farmer.js';
import { zoneLabel, featsList } from './world.js';

export function fmtNum(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function featherIcon(ctx, x, y, lit, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = lit ? PALETTE.feather : 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.8, 0, 0, size);
  ctx.quadraticCurveTo(-size * 0.8, 0, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function button(ctx, input, id, x, y, w, h, label, primary) {
  ctx.fillStyle = primary ? '#E8721A' : 'rgba(24, 14, 8, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = primary ? '#FFD76A' : PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFF6E8';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  if (input) input.registerButton(id, { x, y, w, h });
}

export function drawHud(ctx, game, input) {
  const s = game.world.state;
  const t = s.turkey;
  // Top band.
  ctx.fillStyle = 'rgba(24, 14, 8, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, 96);
  // Score (key number, >= 36 px).
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('SKOR', 24, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(fmtNum(s.score), 24, 72);
  // Distance + zone progress.
  const gateLeft = Math.max(0, GATE_M - s.distanceM);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('JARAK', 330, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`${fmtNum(s.distanceM)} m`, 330, 70);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`/ ${fmtNum(GATE_M)} m`, 480, 68);
  // Zone progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.roundRect(330, 80, 300, 10, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.feather;
  ctx.beginPath();
  ctx.roundRect(330, 80, 300 * Math.min(1, s.distanceM / GATE_M), 10, 5);
  ctx.fill();
  // Zone label + mission line.
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(zoneLabel(s.zone), 660, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`CORN ${s.corn}  ·  GATE ${fmtNum(gateLeft)} m`, 660, 62);
  // Lives (feather icons), combo, hide, timer — right side.
  let lx = 1010;
  for (let i = 0; i < LIVES; i += 1) {
    featherIcon(ctx, lx + i * 34, 34, i < s.lives, 15);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.lives}/3`, 1010 + LIVES * 34 + 6, 42);
  ctx.fillStyle = s.combo >= 4 ? '#FFB92E' : PALETTE.muted;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(s.combo > 1 ? `COMBO x${s.combo}` : 'COMBO —', 1010, 76);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`HIDE x${t.hidesLeft}`, 1180, 42);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(fmtTime(s.time), 1180, 76);
  // Danger bar: how close Farmer Bram is.
  const danger = farmerDanger(s.farmer);
  const bw = 340;
  const bx = 24;
  const by = 112;
  ctx.fillStyle = 'rgba(24, 14, 8, 0.55)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 40, 10);
  ctx.fill();
  ctx.fillStyle = danger > 0.66 ? PALETTE.danger : danger > 0.33 ? PALETTE.warn : PALETTE.safe;
  ctx.beginPath();
  ctx.roundRect(bx + 4, by + 4, (bw - 8) * danger, 14, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const gapText = s.farmer.state === 'CORNER' ? 'BRAM DI DEPANMU!' : `FARMER ${s.farmer.gap.toFixed(1).replace('.', ',')} m!`;
  ctx.fillText(gapText, bx + 8, by + 34);
  // Mission messages (centre, under the top band).
  ctx.textAlign = 'center';
  s.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = m.color;
    ctx.fillText(m.text, VIEW.width / 2, 176 + i * 32);
    ctx.globalAlpha = 1;
  });
  // Feather shield + gravy boost indicators.
  let iy = 176;
  if (t.feather && t.featherT > 0.3) {
    ctx.fillStyle = PALETTE.feather;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`GOLDEN FEATHER ${Math.ceil(t.featherT)} dtk`, 24, iy);
    iy += 28;
  } else if (t.feather) {
    ctx.fillStyle = PALETTE.feather;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GOLDEN FEATHER', 24, iy);
    iy += 28;
  }
  if (t.gravyT > 0) {
    ctx.fillStyle = '#C98A4B';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`GRAVY BOOST ${Math.ceil(t.gravyT)} dtk`, 24, iy);
  }
}

export function drawTitle(ctx, game, input) {
  const s = game.world.state;
  // Dark veil, capped at ~35% so the living farmyard stays visible behind the title.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, 'rgba(20, 10, 4, 0.42)');
  g.addColorStop(0.55, 'rgba(20, 10, 4, 0.30)');
  g.addColorStop(1, 'rgba(20, 10, 4, 0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFD76A';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('M A P L E   H O L L O W   F A R M', VIEW.width / 2, 128);
  ctx.fillStyle = '#FF7A1A';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('PARDON OR PLATE', VIEW.width / 2, 224);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText("Gobble's Great Escape", VIEW.width / 2, 278);
  ctx.fillStyle = '#FFE9A8';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Lari 1.500 m ke Pardon Gate — jangan jadi makan malam!', VIEW.width / 2, 330);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Hindari oven & pisau carving · Sembunyi di tumpukan jerami · Kumpulkan jagung', VIEW.width / 2, 366);
  button(ctx, input, 'start', VIEW.width / 2 - 190, 420, 380, 64, '▶  MULAI  (Enter)', true);
  button(ctx, input, 'howto', VIEW.width / 2 - 190, 500, 380, 56, 'CARA MAIN  (H)', false);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '22px system-ui, sans-serif';
  const best = game.best || 0;
  ctx.fillText(best > 0 ? `Best: ${fmtNum(best)} poin` : 'Belum ada best score — jadilah yang pertama lolos!', VIEW.width / 2, 606);
  ctx.fillStyle = 'rgba(255,246,232,0.75)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('← → / A D lari · Space lompat · ↓ sembunyi · S slide · P jeda · M suara', VIEW.width / 2, 648);
}

export function drawHowTo(ctx, game, input) {
  ctx.fillStyle = 'rgba(20, 10, 4, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 90, 700, 540, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('CARA MAIN', 330, 150);
  ctx.font = '23px system-ui, sans-serif';
  const lines = [
    '← → atau A / D — lari (menghindar dari pisau jatuh)',
    'Space / ↑ / W — lompat (tahan = lompat lebih tinggi)',
    'Golden Feather — lompat ganda 10 detik + tameng 1 hit',
    '↓ / S di dekat tumpukan jerami — sembunyi 2 detik (3×)',
    'S — slide di bawah pisau ayun di barn',
    'Jagung +100 × combo (maks ×8) · Near-miss +250',
    'Pumpkin Pie +1 nyawa · Gravy Boost +50% kecepatan',
    'Farmer Bram: PATROL → CHASE → CORNER di 1.400 m.',
    'Kalau tertangkap atau nyawa habis — jadi makan malam.',
    'Capai Pardon Gate di 1.500 m — kamu DIAMPUNI!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 330, 196 + i * 36));
  button(ctx, input, 'close-howto', 490, 556, 300, 56, 'TUTUP  (H / Esc)', true);
}

export function drawPaused(ctx, game, input) {
  ctx.fillStyle = 'rgba(20, 10, 4, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('JEDA', VIEW.width / 2, 300);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('P / Esc — lanjut  ·  R — mulai ulang', VIEW.width / 2, 350);
  button(ctx, input, 'resume', VIEW.width / 2 - 150, 400, 300, 60, 'LANJUT  (P)', true);
}

function drawStats(ctx, s, best, x, y, compact = false) {
  // Compact variant (caught screen): tighter rows so the panel + buttons fit
  // in 720 px without overlapping. Full variant (escaped screen) keeps 34 px.
  const rowGap = compact ? 30 : 34;
  const panelH = compact ? 340 : 380;
  panel(ctx, x, y, 460, panelH, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('STATISTIK', x + 28, y + 48);
  ctx.font = '24px system-ui, sans-serif';
  const rows = [
    ['Skor', fmtNum(s.score)],
    ['Jarak', `${fmtNum(s.distanceM)} m / ${fmtNum(GATE_M)} m`],
    ['Waktu', fmtTime(s.time)],
    ['Jagung', String(s.corn)],
    ['Near-miss', String(s.nearMiss)],
    ['Combo maks', `x${s.maxCombo}`],
    ['Sembunyi', `${s.hidesUsed}x`],
    ['Best', fmtNum(Math.max(best, s.score))],
  ];
  rows.forEach((row, i) => {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(row[0], x + 28, y + 88 + i * rowGap);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(row[1], x + 432, y + 88 + i * rowGap);
    ctx.textAlign = 'left';
  });
  // Feats earned.
  const earned = featsList(s).filter((f) => f.earned);
  if (earned.length > 0) {
    ctx.fillStyle = PALETTE.feather;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`FEATS: ${earned.length}/8`, x + 28, y + 88 + rows.length * rowGap + 8);
  }
}

export function drawEscaped(ctx, game, input) {
  const s = game.world.state;
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, 'rgba(20, 10, 4, 0.25)');
  g.addColorStop(1, 'rgba(20, 10, 4, 0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // The PARDONED stamp, tilted, gold.
  ctx.save();
  ctx.translate(430, 250);
  ctx.rotate(-0.12);
  ctx.strokeStyle = '#FFD76A';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(-260, -70, 520, 140, 18);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.12)';
  ctx.fill();
  ctx.fillStyle = '#FFD76A';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PARDONED!', 0, 4);
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText('Giblet lolos dari meja Thanksgiving!', 430, 448);
  ctx.fillStyle = '#FFE9A8';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Kamu diampuni. Sampai jumpa tahun depan, kalkun kecil.', 430, 486);
  drawStats(ctx, s, game.best, 760, 150);
  button(ctx, input, 'restart', VIEW.width / 2 - 330, 560, 300, 60, '↻  MAIN LAGI  (R)', true);
  button(ctx, input, 'title', VIEW.width / 2 + 30, 560, 300, 60, 'MENU  (Esc)', false);
}

export function drawCaught(ctx, game, input) {
  const s = game.world.state;
  ctx.fillStyle = 'rgba(30, 8, 4, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FF5A3C';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('CAUGHT!', VIEW.width / 2, 178);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '30px system-ui, sans-serif';
  const reason = s.overReason === 'farmer'
    ? 'Farmer Bram menangkapmu — makan malam disajikan…'
    : 'Terlalu banyak pisau dan api — makan malam disajikan…';
  ctx.fillText(reason, VIEW.width / 2, 234);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(`Kamu berlari ${fmtNum(s.distanceM)} m dari ${fmtNum(GATE_M)} m ke Pardon Gate.`, VIEW.width / 2, 272);
  // Compact panel (296..636) + buttons at 652: everything inside 720 px.
  drawStats(ctx, s, game.best, 410, 296, true);
  button(ctx, input, 'restart', VIEW.width / 2 - 330, 652, 300, 56, '↻  COBA LAGI  (R)', true);
  button(ctx, input, 'title', VIEW.width / 2 + 30, 652, 300, 56, 'MENU  (Esc)', false);
}
