// shots.js — staged screenshot states (?shot=cover|race|items|finish).
// Each one puts the real game into a real moment — grid, mid-drift battle,
// a snowball hit on the bridge, and the winning finish — so the four
// screenshots in the repo are honest renders of this code.

import { SAMPLES, track, pointAt } from './track.js';
import { fxApi } from './items.js';

function place(kart, relIndex, lane, lap, speed = 360) {
  const index = track.startIndex + relIndex;
  const p = pointAt(index, lane);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.index = ((index % SAMPLES) + SAMPLES) % SAMPLES;
  kart.progress = (lap - 1) * SAMPLES + relIndex;
  kart.lap = lap;
  kart.speed = speed;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.roadDist = Math.abs(lane);
  return kart;
}

function rank(race) {
  [...race.karts]
    .sort((a, b) => b.progress - a.progress)
    .forEach((kart, i) => { kart.position = i + 1; });
}

export function applyShot(race, name) {
  const fx = fxApi(race.fx);
  const [mira, koda, pippa, soren, lulu, player, bram, nix] = race.karts;
  race.time = 42;

  if (name === 'cover') {
    race.state = 'title';
    race.raceTime = 0;
    rank(race);
    const start = pointAt(track.startIndex - 26, 0);
    race.camera = { x: start.x + 60, y: start.y - 46, zoom: 0.74 };
    return true;
  }

  if (name === 'race') {
    // Lap 2 in the meadow S: player third, drifting with orange sparks,
    // mini-turbo about to fire, item boxes dead ahead.
    race.state = 'racing';
    race.raceTime = 38.4;
    place(mira, 548, -30, 2, 395);
    place(koda, 532, 34, 2, 388);
    place(player, 512, -16, 2, 402);
    place(pippa, 498, 40, 2, 380);
    place(soren, 484, -42, 2, 372);
    place(lulu, 468, 18, 2, 366);
    place(bram, 452, -24, 2, 358);
    place(nix, 436, 30, 2, 350);
    player.angle -= 0.42;                    // sideways, mid-drift
    player.drifting = true;
    player.driftCharge = 1.25;
    player.boost = 0.9;
    player.item = 'turbo';
    player.coins = 7;
    rank(race);
    for (let i = 0; i < 22; i++) fx.driftSparks(player);
    for (const p of race.fx.particles) { p.x += p.vx * 0.22; p.y += p.vy * 0.22; }
    race.banner = { text: 'LAP 2', sub: 'Mira leads — hunt her down!', until: race.time + 3 };
    race.camera = { x: player.x + 40, y: player.y - 30, zoom: 0.92 };
    return true;
  }

  if (name === 'items') {
    // On the bridge bend: bubble shield up, snowball already splatted
    // Koda into a spin, another box row waiting past the rails.
    race.state = 'racing';
    race.raceTime = 52.8;
    place(mira, 308, -26, 2, 390);
    place(player, 290, -14, 2, 398);
    place(koda, 279, 50, 2, 120);
    place(pippa, 256, -44, 2, 376);
    place(soren, 240, 30, 2, 368);
    place(lulu, 220, -18, 2, 360);
    place(bram, 200, 42, 2, 352);
    place(nix, 182, -34, 2, 344);
    koda.spin = 0.9; koda.angle += 2.4;
    player.shield = 5.4;
    player.item = 'turbo';
    player.coins = 11;
    rank(race);
    fx.burst(koda.x, koda.y, ['#ffffff', '#bfe6ff', '#7fc4ff'], 30, 260);
    race.banner = { text: 'SNOWBALL HIT!', sub: 'Koda spins — 2nd place is yours', until: race.time + 3, color: '#8fe3ff' };
    race.camera = { x: player.x + 90, y: player.y - 70, zoom: 0.9 };
    return true;
  }

  if (name === 'finish') {
    // Across the line first: confetti, gantry, results board, rivals home.
    race.state = 'finished';
    race.raceTime = 75.6;
    place(player, 24, -18, 3, 410);
    player.progress = SAMPLES * 3 + 24;
    player.finished = true; player.finishPlace = 1; player.finishTime = 72.6;
    player.coins = 16; player.item = null;
    place(mira, 12, 34, 3, 392);
    mira.progress = SAMPLES * 3 + 12;
    mira.finished = true; mira.finishPlace = 2; mira.finishTime = 74.1;
    place(koda, 3, -38, 3, 386);
    koda.progress = SAMPLES * 3 + 3;
    koda.finished = true; koda.finishPlace = 3; koda.finishTime = 75.4;
    place(pippa, -52, 22, 3, 378);
    place(soren, -88, -30, 3, 370);
    place(lulu, -124, 40, 3, 362);
    place(bram, -160, -14, 3, 354);
    place(nix, -198, 28, 3, 346);
    rank(race);
    player.position = 1;
    const colors = ['#ffd23e', '#ef476f', '#4cc9f0', '#90e0a8', '#c792ff'];
    for (let i = 0; i < 5; i++) {
      fx.burst(player.x - 170 + i * 85, player.y - 150 - (i % 2) * 55, colors, 42, 330);
    }
    for (const p of race.fx.particles) {
      p.x += p.vx * 0.34; p.y += p.vy * 0.34 + 26;
    }
    race.camera = { x: player.x + 270, y: player.y - 50, zoom: 0.84 };
    return true;
  }
  return false;
}

export const SHOT_NAMES = ['cover', 'race', 'items', 'finish'];
