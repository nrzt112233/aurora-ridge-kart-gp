// config.js — the cast, the items and the numbers every other file shares.
// Aurora Ridge Kart GP is an original sunset grand prix: eight karts, three
// laps of a lakeside ridge circuit, item boxes on the racing line.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;

// Grid order is also the standings order at lights-out. The player starts
// sixth, with two karts behind and five to hunt — comebacks are the game.
export const RACERS = [
  { name: 'Mira',  body: '#e5484d', trim: '#ffd166', helmet: '#fff3e0', skill: 0.985 },
  { name: 'Koda',  body: '#2f9e6e', trim: '#eafff3', helmet: '#123524', skill: 0.975 },
  { name: 'Pippa', body: '#f2a03d', trim: '#5b2a86', helmet: '#ffe9c9', skill: 0.968 },
  { name: 'Soren', body: '#3e7bfa', trim: '#dff0ff', helmet: '#0e2450', skill: 0.962 },
  { name: 'Lulu',  body: '#b45fd6', trim: '#ffe3f4', helmet: '#3d1450', skill: 0.955 },
  { name: 'YOU',   body: '#ffd23e', trim: '#173a5e', helmet: '#ffffff', skill: 1.0, player: true },
  { name: 'Bram',  body: '#37b8b2', trim: '#083b3a', helmet: '#e6fffc', skill: 0.948 },
  { name: 'Nix',   body: '#5a6274', trim: '#a8f0ff', helmet: '#11151f', skill: 0.94 },
];

// Items are rolled by race position: leaders get defence, the back of the
// pack gets the fireworks. `icon` is drawn by hud.js / render.js.
export const ITEMS = {
  turbo:  { label: 'Turbo Pepper', icon: 'pepper', blurb: 'A fiery 2-second boost' },
  snow:   { label: 'Snowball',     icon: 'snow',   blurb: 'Spin the kart ahead of you' },
  bubble: { label: 'Bubble Shield', icon: 'bubble', blurb: 'Blocks one hit, 7 seconds' },
  magnet: { label: 'Coin Magnet',  icon: 'magnet', blurb: 'Vacuum up coins for speed' },
  comet:  { label: 'Aurora Comet', icon: 'comet',  blurb: 'Invincible boost — barge through!' },
};

// [turbo, snow, bubble, magnet, comet] weights for 1st..8th place.
export const ITEM_WEIGHTS = [
  [3, 1, 5, 3, 0],
  [4, 2, 4, 3, 0],
  [5, 3, 3, 3, 1],
  [5, 4, 2, 3, 1],
  [5, 4, 2, 2, 2],
  [4, 4, 1, 2, 3],
  [4, 3, 1, 1, 5],
  [3, 2, 1, 1, 7],
];
export const ITEM_KEYS = ['turbo', 'snow', 'bubble', 'magnet', 'comet'];

export const PHYSICS = {
  maxSpeed: 430,        // px/s on asphalt, before boost
  boostSpeed: 585,
  accel: 340,
  brake: 520,
  reverseSpeed: 130,
  grip: 9.5,            // lateral velocity kill rate, normal driving
  driftGrip: 2.1,       // ...and while drifting, so the kart slides
  steerRate: 2.55,      // rad/s at full lock and speed
  offroadFactor: 0.52,  // grass is slow; the dirt shortcut less so
  shortcutFactor: 0.78,
};

export function rollItem(position, rng = Math.random) {
  const weights = ITEM_WEIGHTS[Math.max(0, Math.min(7, position - 1))];
  let total = 0;
  for (const w of weights) total += w;
  let pick = rng() * total;
  for (let i = 0; i < ITEM_KEYS.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return ITEM_KEYS[i];
  }
  return 'turbo';
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// Small deterministic RNG so scenery and screenshots are identical
// on every machine and every load.
export function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
