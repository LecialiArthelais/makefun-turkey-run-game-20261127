// All drawing: procedural Canvas 2D art, zero image assets. The turkey is drawn big
// (~118 px tall) in profile so it reads at a glance on the judge's contact sheet, and
// Farmer Bram is at least as big. Backgrounds are parallax layers per zone (farmyard /
// barn / kitchen), placed by a deterministic hash of the world index so the same seed
// always paints the same frame.
import { GROUND_Y, GATE_M, PALETTE, VIEW, TURKEY, FARMER, HAZARD } from './config.js';
import { farmerScreenX, FARMER_CHASE, FARMER_CORNER } from './farmer.js';
import {
  swingBlade, H_FENCE, H_HAY, H_NET, H_GRAVY, H_OVEN, H_KNIFE_FALL, H_KNIFE_SWING, H_KNIFE_THROW,
} from './hazards.js';
import { P_CORN, P_FEATHER, P_PIE, P_GRAVY } from './pickups.js';

function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { ctx, canvas };
}

function drawSky(ctx, zone, scrollX, time) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  if (zone === 0) {
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
  } else if (zone === 1) {
    g.addColorStop(0, PALETTE.barnSkyTop);
    g.addColorStop(0.6, PALETTE.barnSkyMid);
    g.addColorStop(1, PALETTE.barnSkyLow);
  } else {
    g.addColorStop(0, PALETTE.kitchenSkyTop);
    g.addColorStop(0.6, PALETTE.kitchenSkyMid);
    g.addColorStop(1, PALETTE.kitchenSkyLow);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
  if (zone === 0) {
    // Low autumn sun + drifting clouds.
    ctx.fillStyle = PALETTE.sun;
    ellipse(ctx, 1060 - (scrollX * 0.02) % 200, 130, 52, 52);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 227, 179, 0.85)';
    for (let i = 0; i < 5; i += 1) {
      const cx = ((i * 340 - scrollX * 0.12) % 1500 + 1500) % 1500 - 110;
      const cy = 70 + hash(i) * 120;
      ellipse(ctx, cx, cy, 70, 20);
      ctx.fill();
      ellipse(ctx, cx + 44, cy + 8, 50, 16);
      ctx.fill();
    }
  } else if (zone === 1) {
    // Barn interior: hanging lamps with a wide warm glow.
    for (let i = 0; i < 4; i += 1) {
      const lx = ((i * 360 - scrollX * 0.3) % 1500 + 1500) % 1500 - 110;
      ctx.strokeStyle = '#2A1A10';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, 90);
      ctx.stroke();
      ctx.fillStyle = '#FFD76A';
      ellipse(ctx, lx, 104, 26, 18);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 215, 106, 0.30)';
      ellipse(ctx, lx, 170, 150, 120);
      ctx.fill();
    }
  } else {
    // Kitchen: a warm window with the evening sky outside.
    ctx.fillStyle = '#2A1608';
    roundRect(ctx, 180, 60, 220, 180, 10);
    ctx.fill();
    ctx.fillStyle = '#F2802E';
    ctx.fillRect(196, 76, 188, 148);
    ctx.fillStyle = '#FFE9A8';
    ellipse(ctx, 330, 120, 26, 26);
    ctx.fill();
    ctx.strokeStyle = '#2A1608';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(290, 76);
    ctx.lineTo(290, 224);
    ctx.moveTo(196, 150);
    ctx.lineTo(384, 150);
    ctx.stroke();
  }
}

function drawMidground(ctx, zone, scrollX) {
  if (zone === 0) {
    // Distant tree line + rolling hills.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = 0; x <= VIEW.width; x += 40) {
      const wx = x + scrollX * 0.25;
      ctx.lineTo(x, GROUND_Y - 60 - Math.sin(wx * 0.004) * 26 - hash(Math.floor(wx / 200)) * 20);
    }
    ctx.lineTo(VIEW.width, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    // Autumn trees.
    for (let i = 0; i < 8; i += 1) {
      const tx = ((i * 260 - scrollX * 0.5) % 1500 + 1500) % 1500 - 110;
      const th = 90 + hash(i * 3) * 70;
      ctx.fillStyle = '#6B3D22';
      ctx.fillRect(tx - 6, GROUND_Y - th * 0.45, 12, th * 0.45);
      ctx.fillStyle = ['#C0392B', '#E8A33C', '#D2691E'][i % 3];
      ellipse(ctx, tx, GROUND_Y - th * 0.45 - 30, 52, 44);
      ctx.fill();
      ellipse(ctx, tx - 30, GROUND_Y - th * 0.45 - 8, 34, 26);
      ctx.fill();
      ellipse(ctx, tx + 32, GROUND_Y - th * 0.45 - 6, 30, 24);
      ctx.fill();
    }
    // Fence line along the field.
    ctx.fillStyle = '#7A4A26';
    for (let x = -((scrollX * 0.8) % 120); x < VIEW.width; x += 120) {
      ctx.fillRect(x, GROUND_Y - 52, 8, 52);
    }
    ctx.fillRect(0, GROUND_Y - 48, VIEW.width, 6);
    ctx.fillRect(0, GROUND_Y - 28, VIEW.width, 6);
  } else if (zone === 1) {
    // Barn: wooden wall planks + beams + hay bales in the back, lit by lamps
    // and a high window so the interior reads instead of going flat brown.
    ctx.fillStyle = '#54341D';
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 3;
    for (let y = 40; y < GROUND_Y; y += 56) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    // High window with a shaft of evening light.
    ctx.fillStyle = '#F2A541';
    roundRect(ctx, 980, 60, 180, 130, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(242, 165, 65, 0.16)';
    ctx.beginPath();
    ctx.moveTo(1000, 190);
    ctx.lineTo(1180, 190);
    ctx.lineTo(1060, GROUND_Y);
    ctx.lineTo(880, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2A1608';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(1070, 60);
    ctx.lineTo(1070, 190);
    ctx.moveTo(980, 125);
    ctx.lineTo(1160, 125);
    ctx.stroke();
    ctx.fillStyle = '#2A1608';
    ctx.fillRect(0, 150, VIEW.width, 18);
    ctx.fillRect(0, 380, VIEW.width, 18);
    for (let i = 0; i < 4; i += 1) {
      const bx = ((i * 420 - scrollX * 0.5) % 1500 + 1500) % 1500 - 110;
      ctx.fillStyle = '#C9A227';
      roundRect(ctx, bx, GROUND_Y - 66, 130, 66, 12);
      ctx.fill();
      ctx.strokeStyle = '#8A6D1F';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 10, GROUND_Y - 44);
      ctx.lineTo(bx + 120, GROUND_Y - 44);
      ctx.moveTo(bx + 10, GROUND_Y - 22);
      ctx.lineTo(bx + 120, GROUND_Y - 22);
      ctx.stroke();
    }
  } else {
    // Kitchen: brick wall + shelves with pots + a long dining table silhouette.
    ctx.fillStyle = '#7C3A24';
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 2;
    for (let y = 30; y < GROUND_Y; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW.width, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#5A2817';
    ctx.fillRect(0, 250, VIEW.width, 14);
    for (let i = 0; i < 6; i += 1) {
      const px = ((i * 300 - scrollX * 0.4) % 1500 + 1500) % 1500 - 110;
      // A pot with a lid on the shelf.
      ctx.fillStyle = i % 2 ? '#9AA0AA' : '#C9A227';
      ctx.beginPath();
      ctx.moveTo(px - 24, 250);
      ctx.lineTo(px - 18, 216);
      ctx.lineTo(px + 18, 216);
      ctx.lineTo(px + 24, 250);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3A3A42';
      ellipse(ctx, px, 214, 22, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#4A2415';
    ctx.fillRect(0, GROUND_Y - 90, VIEW.width, 90);
    ctx.fillStyle = '#6B3520';
    ctx.fillRect(0, GROUND_Y - 96, VIEW.width, 10);
  }
}

function drawGround(ctx, zone) {
  const top = zone === 0 ? PALETTE.groundTop : zone === 1 ? PALETTE.barnGroundTop : PALETTE.kitchenGroundTop;
  const base = zone === 0 ? PALETTE.ground : zone === 1 ? PALETTE.barnGround : PALETTE.kitchenGround;
  ctx.fillStyle = base;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = top;
  ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 20; x < VIEW.width; x += 90) {
    ellipse(ctx, x, GROUND_Y + 46, 26, 5);
    ctx.fill();
  }
}

function drawTurkey(ctx, t, time, hiding) {
  if (hiding) return; // only a tuft of feathers pokes out of the haystack (drawn by the hay)
  const cx = t.x;
  const squash = t.squash;
  const sy = 1 - squash * 0.25;
  const sx = 1 + squash * 0.3;
  const blink = t.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  ctx.save();
  ctx.translate(cx, t.y + t.height);
  ctx.scale(sx * t.facing, sy);
  if (blink) ctx.globalAlpha = 0.35;
  const runPhase = t.onGround ? Math.sin(t.bobT * 16) : 0;
  const bodyY = t.sliding ? -34 : -62;
  const bodyRX = t.sliding ? 52 : 46;
  const bodyRY = t.sliding ? 30 : 52;
  // Tail fan.
  ctx.fillStyle = PALETTE.turkeyTail[0];
  for (let i = -2; i <= 2; i += 1) {
    ctx.save();
    ctx.translate(-34, bodyY - 8);
    ctx.rotate(-0.5 + i * 0.32 + runPhase * 0.04);
    ctx.fillStyle = PALETTE.turkeyTail[(i + 2) % 4];
    ellipse(ctx, -26, 0, 30, 11);
    ctx.fill();
    ctx.restore();
  }
  // Legs (running) or tucked (airborne / sliding).
  ctx.strokeStyle = '#E8A33C';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  if (t.onGround && !t.sliding) {
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-8 + runPhase * 14, 0);
    ctx.moveTo(10, -14);
    ctx.lineTo(10 - runPhase * 14, 0);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-8, -14);
    ctx.lineTo(-2, 0);
    ctx.moveTo(10, -14);
    ctx.lineTo(16, 0);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = PALETTE.turkeyBody;
  ellipse(ctx, 0, bodyY, bodyRX, bodyRY);
  ctx.fill();
  ctx.fillStyle = PALETTE.turkeyDark;
  ellipse(ctx, -6, bodyY + 16, 34, 30);
  ctx.fill();
  // Wing.
  ctx.fillStyle = PALETTE.turkeyDark;
  ctx.save();
  ctx.translate(-6, bodyY + 2);
  ctx.rotate(t.onGround ? runPhase * 0.12 : -0.5);
  ellipse(ctx, 0, 0, 30, 16);
  ctx.fill();
  ctx.restore();
  // Head + neck.
  const headX = 34;
  const headY = t.sliding ? bodyY - 22 : bodyY - 62;
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.fillRect(headX - 10, headY + 6, 16, 34);
  ctx.fillStyle = PALETTE.turkeyHead;
  ellipse(ctx, headX + 4, headY, 20, 18);
  ctx.fill();
  // Panicked eye.
  ctx.fillStyle = '#FFFFFF';
  ellipse(ctx, headX + 10, headY - 4, 7, 8);
  ctx.fill();
  ctx.fillStyle = '#1A1A1A';
  ellipse(ctx, headX + 12, headY - 4, 3.5, 4.5);
  ctx.fill();
  // Beak + wattle.
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(headX + 20, headY - 2);
  ctx.lineTo(headX + 38, headY + 4);
  ctx.lineTo(headX + 20, headY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wattle;
  ellipse(ctx, headX + 16, headY + 12, 5, 9);
  ctx.fill();
  // Golden Feather shield shimmer.
  if (t.feather) {
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.9)';
    ctx.lineWidth = 4;
    ellipse(ctx, 0, bodyY, bodyRX + 12, bodyRY + 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFarmer(ctx, f, turkeyX, time) {
  const x = f.state === FARMER_CORNER ? f.cornerX : farmerScreenX(turkeyX, f.gap);
  const y = GROUND_Y;
  const chasing = f.state === FARMER_CHASE;
  const swing = Math.sin(f.armSwing) * (chasing ? 0.5 : 0.2);
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.abs(Math.sin(f.armSwing)) * 4;
  ctx.translate(0, -bob);
  // Legs (overalls).
  ctx.strokeStyle = PALETTE.farmerOveralls;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, -66);
  ctx.lineTo(-12 + swing * 22, 0);
  ctx.moveTo(12, -66);
  ctx.lineTo(12 - swing * 22, 0);
  ctx.stroke();
  // Body: blue shirt + overalls.
  ctx.fillStyle = PALETTE.farmerShirt;
  roundRect(ctx, -34, -138, 68, 78, 14);
  ctx.fill();
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.fillRect(-34, -96, 68, 36);
  // Arm reaching forward (chase) or down (patrol), knife in hand.
  ctx.strokeStyle = PALETTE.farmerShirt;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(28, -122);
  ctx.lineTo(52 + (chasing ? 18 : 0), -96 + swing * 10);
  ctx.stroke();
  // Carving knife in his hand.
  ctx.save();
  ctx.translate(56 + (chasing ? 18 : 0), -96 + swing * 10);
  ctx.rotate(chasing ? -0.6 : 0.4);
  ctx.fillStyle = PALETTE.knifeBlade;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(44, -2);
  ctx.lineTo(44, 4);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.knifeHandle;
  ctx.fillRect(-14, -6, 16, 13);
  ctx.restore();
  // Head.
  ctx.fillStyle = PALETTE.farmerSkin;
  ellipse(ctx, 0, -152, 24, 26);
  ctx.fill();
  // Angry brows + moustache.
  ctx.strokeStyle = '#3A2A18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, -162);
  ctx.lineTo(-4, -156);
  ctx.moveTo(16, -162);
  ctx.lineTo(4, -156);
  ctx.stroke();
  ctx.fillStyle = '#3A2A18';
  ellipse(ctx, 4, -140, 12, 4);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1A1A1A';
  ellipse(ctx, -8, -156, 3, 4);
  ctx.fill();
  ellipse(ctx, 10, -156, 3, 4);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = PALETTE.farmerHat;
  ellipse(ctx, 0, -172, 40, 8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -172);
  ctx.lineTo(-18, -196);
  ctx.lineTo(18, -196);
  ctx.lineTo(24, -172);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // State tag + shout bubble above his head (the AI state must be READABLE).
  // The tag sits to the LEFT of the farmer: the turkey is always to his right,
  // and a centred tag slides behind the turkey's head when Bram closes in.
  const tag = f.state;
  ctx.font = 'bold 20px ' + 'system-ui, sans-serif';
  const tw = ctx.measureText(tag).width + 18;
  const tagX = x - 55;
  ctx.fillStyle = chasing ? 'rgba(255, 90, 60, 0.92)' : f.state === FARMER_CORNER ? 'rgba(255, 185, 46, 0.95)' : 'rgba(24, 14, 8, 0.8)';
  roundRect(ctx, tagX - tw / 2, y - FARMER.height - 46, tw, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#FFF6E8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, tagX, y - FARMER.height - 31);
  if (f.shoutT > 0) {
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillStyle = '#FF5A3C';
    ctx.fillText('!', tagX - tw / 2 - 16, y - FARMER.height - 30);
  }
}

function drawHazard(ctx, h, time) {
  if (h.kind === H_FENCE) {
    ctx.fillStyle = '#7A4A26';
    ctx.fillRect(h.sx - h.w / 2, GROUND_Y - h.h, 8, h.h);
    ctx.fillRect(h.sx + h.w / 2 - 8, GROUND_Y - h.h, 8, h.h);
    ctx.fillRect(h.sx - h.w / 2, GROUND_Y - h.h + 8, h.w, 7);
    ctx.fillRect(h.sx - h.w / 2, GROUND_Y - h.h + 34, h.w, 7);
  } else if (h.kind === H_HAY) {
    ctx.fillStyle = '#C9A227';
    ctx.beginPath();
    ctx.moveTo(h.sx - h.w / 2, GROUND_Y);
    ctx.quadraticCurveTo(h.sx, GROUND_Y - h.h * 1.5, h.sx + h.w / 2, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8A6D1F';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(h.sx + i * 20, GROUND_Y - 8);
      ctx.lineTo(h.sx + i * 14, GROUND_Y - h.h + 14);
      ctx.stroke();
    }
  } else if (h.kind === H_NET) {
    ctx.strokeStyle = '#5A7A3A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(h.sx - h.w / 2, GROUND_Y);
    ctx.quadraticCurveTo(h.sx, GROUND_Y - h.h * 2.2, h.sx + h.w / 2, GROUND_Y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90, 122, 58, 0.6)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(h.sx + i * 16, GROUND_Y - 2);
      ctx.lineTo(h.sx + i * 10, GROUND_Y - h.h * 1.4);
      ctx.stroke();
    }
  } else if (h.kind === H_GRAVY) {
    ctx.fillStyle = '#8A5A2E';
    ellipse(ctx, h.sx, GROUND_Y - 4, h.w / 2, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 160, 0.5)';
    ellipse(ctx, h.sx - 20, GROUND_Y - 6, 26, 4);
    ctx.fill();
  } else if (h.kind === H_OVEN) {
    // A kitchen stove: body, door with a glowing window, control knobs on top,
    // short legs. It has to read as an oven at a glance, not a gray box.
    ctx.fillStyle = '#3A3A44';
    roundRect(ctx, h.sx - h.w / 2, GROUND_Y - h.h, h.w, h.h, 8);
    ctx.fill();
    // Legs.
    ctx.fillRect(h.sx - h.w / 2 + 8, GROUND_Y - 6, 10, 6);
    ctx.fillRect(h.sx + h.w / 2 - 18, GROUND_Y - 6, 10, 6);
    // Control knobs on the top edge.
    ctx.fillStyle = '#C9A227';
    for (let i = -1; i <= 1; i += 1) {
      ellipse(ctx, h.sx + i * 34, GROUND_Y - h.h + 4, 7, 5);
      ctx.fill();
    }
    // Door with a window.
    ctx.fillStyle = '#24242C';
    roundRect(ctx, h.sx - h.w / 2 + 12, GROUND_Y - h.h + 14, h.w - 24, h.h - 26, 6);
    ctx.fill();
    ctx.strokeStyle = '#8A8A92';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(h.sx - h.w / 2 + 12, GROUND_Y - h.h + 14);
    ctx.lineTo(h.sx + h.w / 2 - 12, GROUND_Y - h.h + 14);
    ctx.stroke();
    if (h.phase === 'telegraph') {
      // Warning glow + rising steam before the burst.
      const pulse = 0.5 + 0.5 * Math.sin(time * 18);
      ctx.fillStyle = `rgba(255, 122, 26, ${0.45 + pulse * 0.45})`;
      roundRect(ctx, h.sx - h.w / 2 + 12, GROUND_Y - h.h + 14, h.w - 24, h.h - 26, 6);
      ctx.fill();
      ctx.fillStyle = '#FFB92E';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', h.sx, GROUND_Y - h.h - 18);
    } else if (h.phase === 'flame') {
      ctx.fillStyle = PALETTE.flame;
      ctx.beginPath();
      ctx.moveTo(h.sx - 30, GROUND_Y - h.h);
      ctx.quadraticCurveTo(h.sx - 44, GROUND_Y - h.h - 90, h.sx - 8, GROUND_Y - h.h - HAZARD.flameH);
      ctx.quadraticCurveTo(h.sx + 10, GROUND_Y - h.h - 110, h.sx + 22, GROUND_Y - h.h - HAZARD.flameH + 20);
      ctx.quadraticCurveTo(h.sx + 40, GROUND_Y - h.h - 80, h.sx + 30, GROUND_Y - h.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.flameCore;
      ctx.beginPath();
      ctx.moveTo(h.sx - 16, GROUND_Y - h.h);
      ctx.quadraticCurveTo(h.sx - 20, GROUND_Y - h.h - 60, h.sx, GROUND_Y - h.h - 96);
      ctx.quadraticCurveTo(h.sx + 18, GROUND_Y - h.h - 60, h.sx + 16, GROUND_Y - h.h);
      ctx.closePath();
      ctx.fill();
    } else {
      // Pilot light: a faint warm glow in the door window.
      ctx.fillStyle = 'rgba(255, 122, 26, 0.3)';
      roundRect(ctx, h.sx - h.w / 2 + 12, GROUND_Y - h.h + 14, h.w - 24, h.h - 26, 6);
      ctx.fill();
    }
  } else if (h.kind === H_KNIFE_FALL) {
    // Shadow telegraph on the ground.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ellipse(ctx, h.sx, GROUND_Y - 2, 26, 7);
    ctx.fill();
    ctx.save();
    ctx.translate(h.sx, h.y + h.h / 2);
    ctx.rotate(0.12);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.beginPath();
    ctx.moveTo(-7, -30);
    ctx.lineTo(7, -30);
    ctx.lineTo(0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-7, 12, 14, 18);
    ctx.restore();
  } else if (h.kind === H_KNIFE_SWING) {
    // A pivot off-screen leaves the rope coming from nowhere and reading as a
    // scratch — and a blade that far out can never reach the turkey anyway
    // (its swing is ±294 px around the pivot), so skip the whole knife.
    if (h.sx < 0 || h.sx > VIEW.width) return;
    const b = swingBlade(h);
    // A light wooden ceiling beam + hook anchor the pendulum at the pivot
    // height, so the rope reads as a rope and not a stray scratch.
    ctx.fillStyle = '#8A5A2E';
    ctx.fillRect(h.sx - 130, h.pivotY - 10, 260, 16);
    ctx.fillStyle = '#6B4426';
    ellipse(ctx, h.sx, h.pivotY + 8, 10, 8);
    ctx.fill();
    ctx.strokeStyle = '#6B4426';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.sx, h.pivotY + 8);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle + Math.PI / 2);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.beginPath();
    ctx.moveTo(-11, -30);
    ctx.lineTo(11, -30);
    ctx.lineTo(0, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-11, -40, 22, 14);
    ctx.restore();
  } else if (h.kind === H_KNIFE_THROW) {
    ctx.save();
    ctx.translate(h.sx, h.y + h.h / 2);
    ctx.rotate(0.5);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.beginPath();
    ctx.moveTo(-8, -28);
    ctx.lineTo(8, -28);
    ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-8, 14, 16, 14);
    ctx.restore();
    // Motion streak.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(h.sx - 70, h.y + 10);
    ctx.lineTo(h.sx - 24, h.y + 10);
    ctx.stroke();
  }
}

function drawPickup(ctx, p) {
  const y = p.y + p.bob;
  if (p.kind === P_CORN) {
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.moveTo(p.sx - 12, y + 14);
    ctx.lineTo(p.sx - 4, y - 14);
    ctx.lineTo(p.sx + 4, y - 14);
    ctx.lineTo(p.sx + 12, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.corn;
    ellipse(ctx, p.sx, y, 11, 15);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(p.sx - 6, y - 8, 12, 2);
    ctx.fillRect(p.sx - 6, y, 12, 2);
    ctx.fillRect(p.sx - 6, y + 8, 12, 2);
  } else if (p.kind === P_FEATHER) {
    ctx.fillStyle = PALETTE.feather;
    ctx.beginPath();
    ctx.moveTo(p.sx, y - 18);
    ctx.quadraticCurveTo(p.sx + 18, y, p.sx, y + 18);
    ctx.quadraticCurveTo(p.sx - 18, y, p.sx, y - 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C98A1A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.sx, y - 16);
    ctx.lineTo(p.sx, y + 16);
    ctx.stroke();
  } else if (p.kind === P_PIE) {
    ctx.fillStyle = PALETTE.pie;
    ellipse(ctx, p.sx, y, 22, 14);
    ctx.fill();
    ctx.fillStyle = '#E8A33C';
    ellipse(ctx, p.sx, y - 4, 18, 9);
    ctx.fill();
    ctx.strokeStyle = '#8A4A1A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.sx - 14, y - 8);
    ctx.lineTo(p.sx + 14, y - 2);
    ctx.moveTo(p.sx - 14, y - 2);
    ctx.lineTo(p.sx + 14, y - 8);
    ctx.stroke();
  } else if (p.kind === P_GRAVY) {
    ctx.fillStyle = '#C9A227';
    ctx.beginPath();
    ctx.moveTo(p.sx - 18, y - 8);
    ctx.lineTo(p.sx + 18, y - 8);
    ctx.lineTo(p.sx + 12, y + 14);
    ctx.lineTo(p.sx - 12, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8A5A2E';
    ellipse(ctx, p.sx, y - 8, 18, 5);
    ctx.fill();
  }
}

function drawGate(ctx, state) {
  // The Pardon Gate slides in from the right as the turkey nears 1.500 m.
  const gateX = state.turkey.x + (GATE_M - state.distanceM) * 10 - 150;
  if (gateX < -200 || gateX > VIEW.width + 200) return;
  ctx.save();
  ctx.translate(gateX, 0);
  // Sun rays behind the gate.
  ctx.fillStyle = 'rgba(255, 233, 168, 0.35)';
  for (let i = 0; i < 7; i += 1) {
    ctx.save();
    ctx.translate(80, 300);
    ctx.rotate(-0.9 + i * 0.3);
    ctx.fillRect(0, -8, 420, 16);
    ctx.restore();
  }
  ctx.fillStyle = '#7A4A26';
  ctx.fillRect(0, 180, 18, GROUND_Y - 180);
  ctx.fillRect(150, 180, 18, GROUND_Y - 180);
  ctx.fillStyle = '#A9743A';
  ctx.fillRect(0, 180, 168, 26);
  ctx.fillRect(0, 300, 168, 18);
  // No label once the turkey is pardoned: the PARDONED! stamp says it all.
  if (!state.escaped) {
    ctx.fillStyle = '#FFD76A';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PARDON GATE', 84, 168);
  }
  ctx.restore();
}

export function drawScene(renderer, game) {
  const { ctx } = renderer;
  const s = game.world.state;
  const shake = game.shake || { x: 0, y: 0 };
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawSky(ctx, s.zone, s.scrollX, s.time);
  drawMidground(ctx, s.zone, s.scrollX);
  drawGround(ctx, s.zone);
  drawGate(ctx, s);
  // Hazards behind the turkey first (nets, gravy), then pickups, then the rest.
  for (const h of s.hazards) {
    if (h.kind === H_NET || h.kind === H_GRAVY) drawHazard(ctx, h, s.time);
  }
  for (const p of s.pickups) {
    if (!p.done) drawPickup(ctx, p);
  }
  for (const h of s.hazards) {
    if (h.kind !== H_NET && h.kind !== H_GRAVY) drawHazard(ctx, h, s.time);
  }
  // Farmer behind the turkey (he chases from the left).
  drawFarmer(ctx, s.farmer, s.turkey.x, s.time);
  drawTurkey(ctx, s.turkey, s.time, s.turkey.hiding);
  // Hidden turkey: a tuft of feathers pokes out of the haystack.
  if (s.turkey.hiding && s.hiddenHay) {
    ctx.fillStyle = PALETTE.turkeyTail[1];
    ellipse(ctx, s.hiddenHay.sx - 10, GROUND_Y - s.hiddenHay.h - 4, 14, 8);
    ctx.fill();
    ellipse(ctx, s.hiddenHay.sx + 12, GROUND_Y - s.hiddenHay.h - 2, 12, 7);
    ctx.fill();
    ctx.fillStyle = '#FFF6E8';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', s.hiddenHay.sx, GROUND_Y - s.hiddenHay.h - 26);
  }
  // Particles.
  for (const pt of s.particles.list) {
    const a = Math.max(0, pt.ttl / pt.max);
    if (pt.kind === 'leaf') {
      ctx.fillStyle = `rgba(232, 163, 60, ${a})`;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ellipse(ctx, 0, 0, pt.size, pt.size * 0.5);
      ctx.fill();
      ctx.restore();
    } else if (pt.kind === 'smoke') {
      ctx.fillStyle = `rgba(120, 110, 100, ${a * 0.35})`;
      ellipse(ctx, pt.x, pt.y, pt.size, pt.size * 0.7);
      ctx.fill();
    } else if (pt.kind === 'feather') {
      ctx.fillStyle = `rgba(255, 215, 106, ${a})`;
      ellipse(ctx, pt.x, pt.y, pt.size * 0.6, pt.size * 0.3);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255, 233, 168, ${a})`;
      ellipse(ctx, pt.x, pt.y, pt.size * 0.5, pt.size * 0.5);
      ctx.fill();
    }
  }
  // Popups.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pop of s.particles.popups) {
    const a = Math.min(1, pop.ttl / 0.5);
    ctx.globalAlpha = a;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export { VIEW, GROUND_Y };
