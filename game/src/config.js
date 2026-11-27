// PARDON OR PLATE — Gobble's Great Escape. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. 1 metre of run = 10 px of world scroll.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GROUND_Y = 600;
export const PX_PER_M = 10;
export const GATE_M = 1500;
export const BEST_KEY = 'pardon-or-plate.best';
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Zones: farmyard 0-500 m, barn 500-1000 m, kitchen 1000-1500 m, then the Pardon Gate.
export const ZONES = [
  { name: 'FARMYARD', start: 0, end: 500, scroll: 185, label: 'ZONA 1/3 · FARMYARD' },
  { name: 'BARN', start: 500, end: 1000, scroll: 207, label: 'ZONA 2/3 · THE BARN' },
  { name: 'KITCHEN', start: 1000, end: 1500, scroll: 232, label: 'ZONA 3/3 · THE KITCHEN' },
];

export function zoneAt(distanceM) {
  if (distanceM < 500) return 0;
  if (distanceM < 1000) return 1;
  return 2;
}

// Jump feel — constants derived with the platformer skill's jump_tuner.py
// (height 3.5 tiles, apex 0.35 s, tile 48 px, 60 Hz): rise 2742.9, fall 4937.1,
// launch -960 px/s, apex ~160 px, airtime ~0.62 s, tap hop ~31% of full.
export const TURKEY = {
  width: 86,
  height: 118,
  slideHeight: 56,
  xMin: 150,
  xMax: 740,
  xStart: 380,
  runSpeed: 300, // horizontal steering speed (px/s)
  runAccel: 2600,
  riseGravity: 2742.9,
  fallGravity: 4937.1,
  jumpVelocity: -960,
  jumpCut: 0.5, // release the jump button while rising: cut velocity in half
  apexHang: 0.5, // half gravity near the apex while the button is held
  apexThreshold: 380, // |vy| below this counts as "near the apex"
  maxFall: 1150,
  coyoteTicks: 6, // 0.10 s at 60 Hz
  bufferTicks: 7, // 0.12 s at 60 Hz
  invulnerable: 1.2, // seconds of mercy after a hit
  hideMax: 3,
};

export const FARMER = {
  width: 104,
  height: 158,
  patrolGap: 12, // metres behind the turkey while patrolling
  chaseSpeed: 1.6, // metres per second the gap closes while chasing
  patrolDrift: 0.35, // metres per second the gap closes while patrolling
  catchGap: 0.9, // metres: touching the turkey
  throwInterval: 2.6, // seconds between thrown knives while chasing
};

export const LIVES = 3;
export const COMBO_MAX = 8;

export const SCORE = {
  perMetre: 10,
  cornBase: 100,
  nearMiss: 250,
};

export const HAZARD = {
  fenceW: 46,
  fenceH: 74,
  hayW: 118,
  hayH: 84,
  netW: 90,
  netH: 42,
  gravyW: 130,
  ovenW: 132,
  ovenH: 62,
  flameH: 90, // flame column above an oven vent — short enough that a full jump clears it
  flameTime: 0.9, // seconds the flame burns
  flamePeriod: 2.6, // seconds between bursts
  telegraph: 0.5, // seconds of warning before a flame burst / a falling knife lands
  knifeFallSpeed: 620,
  knifeW: 16,
  knifeH: 64,
  swingLen: 150, // pendulum length of a swinging knife
  swingPeriod: 1.6, // seconds per full swing
};

export const PALETTE = {
  // Autumn dusk, coherent across the three zones.
  skyTop: '#F7B733',
  skyMid: '#F2802E',
  skyLow: '#D96C2B',
  barnSkyTop: '#8A5A33',
  barnSkyMid: '#5E3B26',
  barnSkyLow: '#3E2418',
  kitchenSkyTop: '#C96A3B',
  kitchenSkyMid: '#8E3B22',
  kitchenSkyLow: '#5C2318',
  sun: '#FFE9A8',
  cloud: '#FFE3B3',
  hillFar: '#B5772F',
  hillNear: '#8A5424',
  ground: '#7A4A22',
  groundTop: '#A9743A',
  barnGround: '#4A2E1C',
  barnGroundTop: '#6B4426',
  kitchenGround: '#5A2E22',
  kitchenGroundTop: '#7C4430',
  turkeyBody: '#8A5230',
  turkeyDark: '#6B3D22',
  turkeyTail: ['#A0522D', '#D2691E', '#E8A33C', '#C0392B'],
  turkeyHead: '#E8E0D0',
  wattle: '#E5534B',
  beak: '#F2A541',
  farmerShirt: '#2E4A7A',
  farmerOveralls: '#3B5B8C',
  farmerSkin: '#E8B98A',
  farmerHat: '#E8C96A',
  knifeBlade: '#D7DCE3',
  knifeHandle: '#7A4A26',
  corn: '#F2C94C',
  cornHusk: '#7ED491',
  feather: '#FFD76A',
  pie: '#C96A2E',
  oven: '#4A4A52',
  ovenGlow: '#FF7A1A',
  flame: '#FFB92E',
  flameCore: '#FFF3B0',
  panel: 'rgba(24, 14, 8, 0.82)',
  panelEdge: '#E8A33C',
  text: '#FFF6E8',
  muted: '#E8C9A0',
  danger: '#FF5A3C',
  safe: '#7ED491',
  warn: '#FFB92E',
};

// The 8 feats shown on the end screen (criteria 2: replayability you can see).
export const FEATS = [
  { id: 'corn10', label: 'CORN HOARDER — 10 corn in one run' },
  { id: 'corn25', label: 'CORN KING — 25 corn in one run' },
  { id: 'combo8', label: 'COMBO MASTER — combo x8' },
  { id: 'near5', label: 'CLOSE CALLS — 5 near-misses' },
  { id: 'hide3', label: 'GHOST GOBBLER — hid 3 times' },
  { id: 'nife', label: 'KNIFE-PROOF — escaped with no knife hit' },
  { id: 'zone3', label: 'KITCHEN SURVIVOR — reached the kitchen' },
  { id: 'pardon', label: 'PARDONED! — reached the gate' },
];
