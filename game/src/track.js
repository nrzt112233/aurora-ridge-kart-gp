// track.js — the Aurora Ridge circuit: a closed Catmull-Rom spline sampled
// into 960 points, with a dirt shortcut, item-box rows, coin trails, boost
// pads and seeded scenery. Everything the physics and renderer need to ask
// "where is the road?" lives here.

import { seededRng, clamp } from './config.js';

export const WORLD_W = 2900;
export const WORLD_H = 1980;
export const ROAD_HALF = 96;          // asphalt half-width in px
export const SAMPLES = 960;

// Control points, clockwise from the start straight (bottom, heading east):
// a fast lakeside run, a bridge bend, the ridge hairpin, an S over the
// meadow, then the long descent home. The shortcut cuts the hairpin.
const CONTROL = [
  [760, 1560], [1330, 1590], [1930, 1510], [2330, 1280],
  [2470, 920], [2360, 580], [2030, 430], [1640, 560],
  [1300, 400], [950, 540], [620, 380], [360, 640],
  [400, 1030], [560, 1340],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const track = (() => {
  const pts = [];
  const n = CONTROL.length;
  const per = Math.floor(SAMPLES / n);
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  while (pts.length > SAMPLES) pts.pop();
  while (pts.length < SAMPLES) pts.push(pts[pts.length - 1]);

  // Tangents, normals and curvature (for AI braking and kerb placement).
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % SAMPLES];
    const [px, py] = pts[(i - 1 + SAMPLES) % SAMPLES];
    let tx = nx - px, ty = ny - py;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, curve: 0 };
  });
  for (let i = 0; i < SAMPLES; i++) {
    const a = samples[(i - 14 + SAMPLES) % SAMPLES];
    const b = samples[(i + 14) % SAMPLES];
    samples[i].curve = Math.abs(Math.atan2(
      a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty));
  }

  // The start line sits on the bottom straight, a little east of the
  // first control point so the grid has the grandstand beside it.
  let startIndex = 0, best = Infinity;
  samples.forEach((s, i) => {
    const d = Math.hypot(s.x - 1260, s.y - 1588);
    if (d < best) { best = d; startIndex = i; }
  });

  return { samples, startIndex };
})();

export function sampleAt(index) {
  return track.samples[((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES];
}

// Point at a fractional sample index, offset sideways by `lane` px.
export function pointAt(index, lane = 0) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lane, y: s.y + s.ny * lane, angle: Math.atan2(s.ty, s.tx) };
}

// Nearest sample to (x, y), searching a window around `hint` so a kart on
// the shortcut or in a spin never teleports its progress across the map.
export function nearestIndex(x, y, hint, window = 110) {
  let bestI = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % SAMPLES) + SAMPLES) % SAMPLES;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; bestI = i; }
  }
  return { index: bestI, dist: Math.sqrt(bestD) };
}

// Signed smallest step from one sample index to another, in samples.
export function indexDelta(from, to) {
  let d = ((to - from) % SAMPLES + SAMPLES) % SAMPLES;
  if (d > SAMPLES / 2) d -= SAMPLES;
  return d;
}

// --- The dirt shortcut: a chord across the ridge hairpin. Rough, a touch
// slower than asphalt, but it saves the whole loop of the hairpin.
export const SHORTCUT = (() => {
  const a = pointAt(track.startIndex + 254, 0);
  const b = pointAt(track.startIndex + 381, 0);
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y, half: 58 };
})();

export function distToSegment(x, y, seg) {
  const dx = seg.bx - seg.ax, dy = seg.by - seg.ay;
  const t = clamp(((x - seg.ax) * dx + (y - seg.ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - (seg.ax + dx * t), y - (seg.ay + dy * t));
}

export const onShortcut = (x, y) => distToSegment(x, y, SHORTCUT) < SHORTCUT.half;

// --- Pickups -------------------------------------------------------------
// Item-box rows sit on the racing line after the start, before the bridge,
// out of the hairpin and on the descent — four chances a lap to change fate.
const BOX_ROWS = [70, 250, 430, 640, 830];
export function makeItemBoxes() {
  const boxes = [];
  for (const row of BOX_ROWS) {
    for (const lane of [-52, 0, 52]) {
      const p = pointAt(track.startIndex + row, lane);
      boxes.push({ x: p.x, y: p.y, taken: 0, phase: (row + lane) * 0.37 });
    }
  }
  return boxes;
}

// Coin trails arc through corners; five coins cash in a mini-boost.
export function makeCoins() {
  const coins = [];
  const trails = [130, 205, 335, 505, 575, 720, 790, 905];
  for (const start of trails) {
    for (let i = 0; i < 6; i++) {
      const lane = Math.sin(i / 5 * Math.PI) * 46 - 23;
      const p = pointAt(track.startIndex + start + i * 7, lane);
      coins.push({ x: p.x, y: p.y, hx: p.x, hy: p.y, taken: 0, phase: i * 0.8 + start });
    }
  }
  // A tempting line down the shortcut, too.
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const cx = SHORTCUT.ax + (SHORTCUT.bx - SHORTCUT.ax) * t;
    const cy = SHORTCUT.ay + (SHORTCUT.by - SHORTCUT.ay) * t;
    coins.push({ x: cx, y: cy, hx: cx, hy: cy, taken: 0, phase: i * 1.3 });
  }
  return coins;
}

// Boost pads: one on the start straight, one launching off the bridge bend,
// one at the shortcut exit to reward the brave line.
export function makeBoostPads() {
  const pads = [165, 285, 700].map((row) => {
    const p = pointAt(track.startIndex + row, 0);
    return { x: p.x, y: p.y, angle: p.angle };
  });
  const exit = pointAt(track.startIndex + 398, 0);
  pads.push({ x: exit.x, y: exit.y, angle: exit.angle });
  return pads;
}

// --- Scenery (seeded, kept off the road) ---------------------------------
export function makeScenery() {
  const rng = seededRng(20261223);
  const trees = [], rocks = [], flowers = [], patches = [], tents = [];
  const clearOfRoad = (x, y, margin) => {
    if (x > 240 && x < 1020 && y > 1700) return false;   // grandstand plot
    for (const lake of LAKES) {
      if (((x - lake.x) / (lake.rx + margin)) ** 2 +
          ((y - lake.y) / (lake.ry + margin)) ** 2 < 1) return false;
    }
    for (let i = 0; i < SAMPLES; i += 6) {
      const s = track.samples[i];
      if ((s.x - x) ** 2 + (s.y - y) ** 2 < (ROAD_HALF + margin) ** 2) return false;
    }
    return distToSegment(x, y, SHORTCUT) > SHORTCUT.half + margin * 0.7;
  };
  let guard = 0;
  while (trees.length < 240 && guard++ < 6000) {
    const x = 60 + rng() * (WORLD_W - 120), y = 60 + rng() * (WORLD_H - 120);
    if (clearOfRoad(x, y, 46)) trees.push({ x, y, r: 17 + rng() * 22, hue: rng() });
  }
  guard = 0;
  while (rocks.length < 70 && guard++ < 3000) {
    const x = 60 + rng() * (WORLD_W - 120), y = 60 + rng() * (WORLD_H - 120);
    if (clearOfRoad(x, y, 26)) rocks.push({ x, y, r: 8 + rng() * 17, rot: rng() * 6.28 });
  }
  for (let i = 0; i < 420; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    if (clearOfRoad(x, y, 8)) flowers.push({ x, y, c: rng() });
  }
  for (let i = 0; i < 90; i++) {
    patches.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, r: 90 + rng() * 260, tone: rng() });
  }
  // Spectator tents along the start straight and the meadow S.
  for (const row of [520, 548, 748]) {
    const p = pointAt(track.startIndex + row, 205);
    tents.push({ x: p.x, y: p.y, c: rng() });
  }
  return { trees, rocks, flowers, patches, tents };
}

// The lake the bridge bend crosses, and the meadow pond in the infield.
export const LAKES = [
  { x: 2620, y: 1010, rx: 430, ry: 560 },
  { x: 1420, y: 1010, rx: 330, ry: 240 },
];
export const inLake = (x, y) => LAKES.some((l) =>
  ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 < 1);
