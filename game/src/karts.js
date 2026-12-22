// karts.js — kart state, player physics (grip, drift, mini-turbo) and the
// seven AI rivals who follow the racing line, brake for curvature, squabble
// for position and occasionally fire their items at each other.

import { RACERS, PHYSICS, clamp, angleWrap } from './config.js';
import {
  track, SAMPLES, ROAD_HALF, pointAt, nearestIndex, indexDelta, onShortcut, inLake,
} from './track.js';

// Grid slots: two columns behind the start line, staggered like a real GP.
export function gridSlot(i) {
  const row = Math.floor(i / 2);
  const lane = i % 2 === 0 ? -46 : 46;
  const index = track.startIndex - 14 - row * 15;
  const p = pointAt(index, lane);
  return { ...p, index, lane, progress: -14 - row * 15 };
}

export function makeKarts() {
  return RACERS.map((racer, i) => {
    const slot = gridSlot(i);
    return {
      ...racer,
      grid: i,
      x: slot.x, y: slot.y, angle: slot.angle,
      vx: 0, vy: 0, speed: 0,
      index: ((slot.index % SAMPLES) + SAMPLES) % SAMPLES,
      progress: slot.progress,      // samples travelled past the start line
      lap: 1, position: i + 1,
      item: null, itemTimer: 0,
      boost: 0, shield: 0, magnet: 0, comet: 0, spin: 0, spinDir: 1,
      drift: 0, driftCharge: 0, drifting: false,
      coins: 0, finished: false, finishTime: Infinity, finishPlace: 0,
      laneBias: (i % 3 - 1) * 34,
      wobble: i * 1.7,
      offroad: false, wrongWay: false,
      wheelSpin: 0, squash: 0,
    };
  });
}

// Where a kart is in the race, in samples: lap * lap length + progress.
// progress already accumulates across laps, so this is just progress —
// the helper exists so standings code reads clearly.
export const raceDistance = (kart) => kart.progress;

export function updateProgress(kart) {
  const near = nearestIndex(kart.x, kart.y, kart.index, kart.player ? 130 : 90);
  const delta = indexDelta(kart.index, near.index);
  // Ignore impossible jumps (a spin near a parallel straight); real
  // movement is at most a handful of samples per frame.
  if (Math.abs(delta) <= 26) kart.progress += delta;
  kart.index = near.index;
  kart.roadDist = near.dist;
  kart.lap = clamp(Math.floor(kart.progress / SAMPLES) + 1, 1, 99);
  return near;
}

export function surfaceFactor(kart) {
  if (kart.roadDist <= ROAD_HALF) return 1;
  if (onShortcut(kart.x, kart.y)) return PHYSICS.shortcutFactor;
  if (inLake(kart.x, kart.y)) return 0.34;   // splashy and slow
  return PHYSICS.offroadFactor;
}

// --- Player ---------------------------------------------------------------
// input: { throttle: -1..1, steer: -1..1, drift: bool }
export function drivePlayer(kart, input, dt, fx) {
  const fwdX = Math.cos(kart.angle), fwdY = Math.sin(kart.angle);
  const rightX = -fwdY, rightY = fwdX;
  let fwdSpeed = kart.vx * fwdX + kart.vy * fwdY;
  let latSpeed = kart.vx * rightX + kart.vy * rightY;
  const surface = surfaceFactor(kart);
  kart.offroad = surface < 1;

  const boosting = kart.boost > 0 || kart.comet > 0;
  const topSpeed = (boosting ? PHYSICS.boostSpeed : PHYSICS.maxSpeed) * surface;

  if (kart.spin > 0) {
    kart.angle += kart.spinDir * 11 * dt;
    fwdSpeed *= Math.max(0, 1 - 2.6 * dt);
    latSpeed *= Math.max(0, 1 - 3 * dt);
  } else {
    // Steering bites harder with speed, and drifting adds lock.
    const speedFactor = clamp(Math.abs(fwdSpeed) / 190, 0, 1);
    const lock = PHYSICS.steerRate * (kart.drifting ? 1.45 : 1);
    kart.angle += input.steer * lock * speedFactor * dt * (fwdSpeed < 0 ? -1 : 1);

    if (input.throttle > 0) {
      const headroom = clamp(1 - fwdSpeed / (topSpeed * 1.12), 0.06, 1);
      fwdSpeed += PHYSICS.accel * headroom * dt * (boosting ? 1.7 : 1);
    } else if (input.throttle < 0) {
      if (fwdSpeed > 24) fwdSpeed -= PHYSICS.brake * dt;
      else fwdSpeed = Math.max(-PHYSICS.reverseSpeed, fwdSpeed - 210 * dt);
    }
    if (boosting && fwdSpeed < topSpeed) fwdSpeed += 620 * dt;
  }

  // Drag and the soft top-speed wall (boosts punch through it briefly).
  fwdSpeed -= fwdSpeed * (kart.offroad ? 0.85 : 0.32) * dt;
  if (fwdSpeed > topSpeed) fwdSpeed -= (fwdSpeed - topSpeed) * 2.4 * dt;

  // Drift: hold Shift while steering at speed. Charge builds blue, then
  // orange; releasing pays out a mini-turbo scaled by the charge.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 &&
    fwdSpeed > 215 && kart.spin <= 0 && !kart.offroad;
  if (wantDrift) {
    if (!kart.drifting) kart.driftDir = Math.sign(input.steer);
    kart.drifting = true;
    kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
    fx.driftSparks(kart);
  } else {
    if (kart.drifting && kart.driftCharge > 0.45) {
      kart.boost = Math.max(kart.boost, 0.45 + kart.driftCharge * 0.55);
      fx.miniTurbo(kart);
    }
    kart.drifting = false;
    kart.driftCharge = 0;
  }
  const grip = kart.drifting ? PHYSICS.driftGrip : PHYSICS.grip;
  latSpeed *= Math.exp(-grip * dt);
  if (kart.drifting) latSpeed += kart.driftDir * 120 * dt;

  const nfX = Math.cos(kart.angle), nfY = Math.sin(kart.angle);
  kart.vx = nfX * fwdSpeed + -nfY * latSpeed;
  kart.vy = nfY * fwdSpeed + nfX * latSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwdSpeed;
  kart.wheelSpin += fwdSpeed * dt * 0.09;
  kart.wrongWay = fwdSpeed > 90 &&
    Math.cos(angleWrap(kart.angle - Math.atan2(
      track.samples[kart.index].ty, track.samples[kart.index].tx))) < -0.35;
  if (kart.offroad && Math.abs(fwdSpeed) > 120) fx.dust(kart);
  if (boosting) fx.boostFlames(kart);
}

// --- AI rivals ------------------------------------------------------------
// Each rival aims at a point up the racing line, offset by a personal lane
// bias that wanders, brakes for the curvature ahead, and gets a gentle
// rubber-band so the pack stays a pack. Skill sets the base pace; the
// player (top speed equal to the best AI) wins on lines, drifts and items.
export function driveAI(kart, dt, race, fx) {
  const lookAhead = 26 + Math.abs(kart.speed) * 0.055;
  const wobble = Math.sin(race.time * 0.35 + kart.wobble) * 26;
  const target = pointAt(kart.index + lookAhead, kart.laneBias + wobble);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleWrap(want - kart.angle);

  // Braking: scan curvature ahead; sharper corner, lower target speed.
  let curve = 0;
  for (let k = 10; k <= 64; k += 9) {
    curve = Math.max(curve, track.samples[(kart.index + k) % SAMPLES].curve);
  }
  const player = race.karts.find((k) => k.player);
  const gap = player ? kart.progress - player.progress : 0;
  const rubber = clamp(1 - gap * 0.00035, 0.93, 1.07);
  const boosting = kart.boost > 0 || kart.comet > 0;
  let targetSpeed = PHYSICS.maxSpeed * kart.skill * rubber *
    clamp(1.12 - curve * 0.95, 0.42, 1);
  if (boosting) targetSpeed = PHYSICS.boostSpeed * 0.96;
  if (kart.offroad) targetSpeed *= 0.6;

  if (kart.spin > 0) {
    kart.angle += kart.spinDir * 11 * dt;
    kart.speed *= Math.max(0, 1 - 2.6 * dt);
  } else {
    const steer = clamp(diff * 2.4, -1, 1);
    kart.angle += steer * PHYSICS.steerRate * 0.92 *
      clamp(Math.abs(kart.speed) / 190, 0.25, 1) * dt;
    kart.drifting = Math.abs(diff) > 0.55 && kart.speed > 250;
    if (kart.drifting) fx.driftSparks(kart);
    const accel = kart.speed < targetSpeed ? 300 : -430;
    kart.speed += accel * dt * clamp(Math.abs(targetSpeed - kart.speed) / 120, 0.25, 1.4);
    kart.speed = clamp(kart.speed, 0, PHYSICS.boostSpeed);
  }
  kart.vx = Math.cos(kart.angle) * kart.speed;
  kart.vy = Math.sin(kart.angle) * kart.speed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += kart.speed * dt * 0.09;
  if (boosting) fx.boostFlames(kart);
  if (kart.offroad && kart.speed > 120) fx.dust(kart);
}

// Kart-to-kart bumps: soft circles, a little squash, and a comet kart
// barges rivals into a spin instead of bouncing off them.
export function collideKarts(karts, fx, onSpin) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d > 52) continue;
      const push = (52 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      a.squash = b.squash = 0.16;
      const rel = Math.abs(a.speed - b.speed);
      if (rel > 60) fx.bump(a, b);
      if (a.comet > 0 && b.spin <= 0) onSpin(b, a);
      if (b.comet > 0 && a.spin <= 0) onSpin(a, b);
    }
  }
}
