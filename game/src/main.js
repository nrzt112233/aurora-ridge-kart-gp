// main.js — Aurora Ridge Kart GP: race state machine (title, countdown,
// racing, finished), standings and lap/finish rules, AI item use, camera,
// and the frame loop that ties track, karts, items, render and HUD together.

import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, ordinal, clamp, lerp } from './config.js';
import { SAMPLES, makeItemBoxes, makeCoins, makeBoostPads, makeScenery, pointAt, track } from './track.js';
import { makeKarts, drivePlayer, driveAI, updateProgress, collideKarts } from './karts.js';
import {
  makeEffects, fxApi, updateEffects, collectPickups, useItem,
  hitKart, updateProjectiles, tickKartTimers,
} from './items.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawCountdown, drawFinish, drawPause } from './hud.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = makeAudio();
const params = new URLSearchParams(location.search);

function newRace() {
  const karts = makeKarts();
  const player = karts.find((k) => k.player);
  const start = pointAt(track.startIndex - 26, 0);
  return {
    state: 'title',           // title | countdown | racing | finished
    paused: false,
    time: 0,
    raceTime: 0,
    countdown: 3.2,
    lastCount: 4,
    goTimer: 0,
    karts,
    player,
    boxes: makeItemBoxes(),
    coins: makeCoins(),
    pads: makeBoostPads(),
    scenery: makeScenery(),
    fx: makeEffects(),
    banner: null,
    finishCount: 0,
    muted: false,
    camera: { x: start.x + 60, y: start.y - 46, zoom: 0.74 },
  };
}

let race = newRace();
const fx = () => fxApi(race.fx);

function banner(text, sub = '', color = '#ffd23e', seconds = 2.2) {
  race.banner = { text, sub, color, until: race.time + seconds };
}

const events = {
  onItem(kart) {
    if (kart.player) audio.pickup();
  },
  onCoin(kart) {
    if (kart.player) audio.coin();
  },
  onCoinBoost(kart) {
    race.fx.floaters.push({
      x: kart.x, y: kart.y - 48, text: 'COIN BOOST!', life: 0.9, color: '#ffcf3e',
    });
    if (kart.player) audio.boost();
  },
  onPad(kart) {
    fx().ring(kart.x, kart.y, '#ffb02e');
    if (kart.player) audio.boost();
  },
  onUse(kart, item) {
    if (item === 'snow') {
      if (kart.player) audio.throwSnow();
    } else if (item === 'bubble') {
      if (kart.player) audio.shield();
      fx().ring(kart.x, kart.y, '#8fe3ff');
    } else {
      if (kart.player) audio.boost();
      if (item === 'comet') {
        race.fx.floaters.push({
          x: kart.x, y: kart.y - 52, text: 'AURORA COMET!', life: 1.1, color: '#7dffce',
        });
        if (kart.player) banner('AURORA COMET!', 'Invincible — barge through the pack!', '#7dffce');
      }
    }
  },
  onSpin(victim, attacker) {
    fx().burst(victim.x, victim.y, ['#ffffff', '#ffd23e', '#ff8a2e'], 16, 230);
    if (victim.player) {
      race.fx.shake = 13;
      audio.splat();
      banner('SPUN OUT!', attacker ? `${attacker.name} got you — recover!` : 'Recover!', '#ff8a8a', 1.6);
    } else if (attacker && attacker.player) {
      audio.splat();
      banner('DIRECT HIT!', `${victim.name} spins out!`, '#8fe3ff', 1.6);
    }
  },
  onShieldBlock(victim) {
    fx().ring(victim.x, victim.y, '#8fe3ff');
    race.fx.floaters.push({
      x: victim.x, y: victim.y - 48, text: 'BLOCKED!', life: 0.9, color: '#8fe3ff',
    });
    if (victim.player) audio.shield();
  },
};

function updateStandings() {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishPlace - b.finishPlace;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
}

function checkFinish(kart) {
  if (kart.finished || kart.progress < SAMPLES * TOTAL_LAPS) return;
  kart.finished = true;
  kart.finishPlace = ++race.finishCount;
  kart.finishTime = race.raceTime;
  fx().burst(kart.x, kart.y - 30, ['#ffd23e', '#ef476f', '#4cc9f0', '#90e0a8'], 36, 340);
  if (kart.player) {
    race.state = 'finished';
    audio.fanfare();
    banner(kart.finishPlace === 1 ? 'YOU WIN!' : `${ordinal(kart.finishPlace)} PLACE`,
      'What a race!', '#ffd23e', 3);
    statusEl.textContent = `Finished ${ordinal(kart.finishPlace)} of 8.`;
  }
}

function aiUseItem(kart, dt) {
  if (!kart.item || kart.itemTimer > 0 || kart.spin > 0) return;
  let chance = 0.55 * dt;
  if (kart.item === 'snow') {
    const ahead = race.karts.some((other) =>
      other !== kart && !other.finished &&
      other.progress - kart.progress > 4 && other.progress - kart.progress < 42);
    chance = ahead ? 1.6 * dt : 0.05 * dt;
  }
  if (kart.item === 'bubble') chance = 0.8 * dt;
  if (kart.item === 'comet') chance = 1.2 * dt;
  if (Math.random() < chance) useItem(race, kart, events);
}

const autopilot = params.has('demo') || params.has('selftest');

function step(dt) {
  race.time += dt;
  updateEffects(race.fx, dt);
  for (const box of race.boxes) box.taken = Math.max(0, box.taken - dt);
  for (const coin of race.coins) {
    if (coin.taken > 0) {
      coin.taken -= dt;
      if (coin.taken <= 0) { coin.x = coin.hx; coin.y = coin.hy; }
    }
  }

  if (race.state === 'title') {
    const start = pointAt(track.startIndex - 26, 0);
    race.camera.x = start.x + 60 + Math.sin(race.time * 0.16) * 46;
    race.camera.y = start.y - 46 + Math.cos(race.time * 0.11) * 22;
    race.camera.zoom = 0.74;
    return;
  }

  if (race.state === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n !== race.lastCount && n >= 1 && n <= 3) {
      race.lastCount = n;
      audio.countBeep(false);
    }
    // Karts rev on the grid, wheels twitching.
    for (const kart of race.karts) kart.wheelSpin += dt * 3;
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.goTimer = 0.75;
      audio.countBeep(true);
      banner('GO!', 'Three laps — good luck!', '#37d67a', 1.1);
    }
    updateCamera(dt);
    return;
  }

  // racing | finished (karts keep rolling home behind the results)
  race.raceTime += dt;
  race.goTimer = Math.max(0, race.goTimer - dt);
  const input = inputCtl.poll();
  const playerLapBefore = race.player.lap;
  const playerItemBefore = race.player.itemTimer;

  for (const kart of race.karts) {
    tickKartTimers(kart, dt);
    if (kart.player && !autopilot && race.state === 'racing') {
      drivePlayer(kart, input, dt, fx());
    } else if (kart.player && race.state === 'finished') {
      driveAI(kart, dt, race, fx());        // victory lap autopilot
    } else {
      driveAI(kart, dt, race, fx());
      if (!kart.player) aiUseItem(kart, dt);
      else if (autopilot && kart.item && kart.itemTimer <= 0 && Math.random() < dt * 0.8) {
        useItem(race, kart, events);
      }
    }
    updateProgress(kart);
    if (race.state === 'racing' || !kart.finished) collectPickups(race, kart, events);
    checkFinish(kart);
  }
  collideKarts(race.karts, fx(), (victim, attacker) => hitKart(race, victim, attacker, events));
  updateProjectiles(race, dt, events);
  updateStandings();

  if (race.player.item && playerItemBefore > 0 && race.player.itemTimer <= 0) {
    banner(ITEMS[race.player.item].label.toUpperCase() + '!',
      ITEMS[race.player.item].blurb + ' — SPACE', '#8fe3ff', 1.5);
  }
  if (race.state === 'racing' && race.player.lap > playerLapBefore &&
      race.player.lap <= TOTAL_LAPS) {
    if (race.player.lap === TOTAL_LAPS) {
      banner('FINAL LAP!', `You are ${ordinal(race.player.position)} — bring it home!`, '#ff9f2e', 2.4);
      audio.lap(true);
    } else {
      banner(`LAP ${race.player.lap}`, `Position ${ordinal(race.player.position)} of 8`, '#ffd23e', 1.8);
      audio.lap(false);
    }
    statusEl.textContent =
      `Lap ${race.player.lap} of ${TOTAL_LAPS}, position ${race.player.position} of 8.`;
  }
  updateCamera(dt);
  audio.engine(clamp(Math.abs(race.player.speed) / 580, 0, 1), race.state === 'racing');
}

function updateCamera(dt) {
  const player = race.player;
  const lookX = player.x + player.vx * 0.34;
  const lookY = player.y + player.vy * 0.34;
  const targetZoom = race.state === 'finished' ? 0.86
    : clamp(1.0 - Math.abs(player.speed) / 2600, 0.84, 1.0);
  const k = 1 - Math.exp(-4.2 * dt);
  race.camera.x = lerp(race.camera.x, lookX, k);
  race.camera.y = lerp(race.camera.y, lookY, k);
  race.camera.zoom = lerp(race.camera.zoom, targetZoom, k);
}

function startRace() {
  const muted = race.muted;
  race = newRace();
  race.muted = muted;
  race.state = 'countdown';
  race.countdown = 3.2;
  race.camera = { x: race.player.x + 90, y: race.player.y - 40, zoom: 0.88 };
  statusEl.textContent = 'Countdown. Three laps, eight karts.';
}

const inputCtl = makeInput(canvas, {
  onAnyInput: () => audio.unlock(),
  onItem() {
    if (race.state === 'racing' && !race.paused) useItem(race, race.player, events);
  },
  onConfirm() {
    if (race.state === 'title' || race.state === 'finished') startRace();
  },
  onPointer(x, y) {
    if (race.state === 'title' && y > 0.72) startRace();
    else if (race.state === 'finished' && x > 0.6 && y > 0.72) startRace();
    else if (race.state === 'racing') useItem(race, race.player, events);
  },
  onPause() {
    if (race.state === 'racing' || race.state === 'countdown') race.paused = !race.paused;
  },
  onRestart() {
    if (race.state !== 'title') startRace();
  },
  onMute() {
    race.muted = audio.toggleMute();
  },
});

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, race, race.camera);
  drawHUD(ctx, race);
  if (race.state === 'title') drawTitle(ctx, race);
  if (race.state === 'countdown' || race.goTimer > 0) drawCountdown(ctx, race);
  if (race.state === 'finished') drawFinish(ctx, race);
  if (race.paused) drawPause(ctx);
}

// Screenshot staging and the headless self-test both skip the title.
const shot = params.get('shot');
if (shot && applyShot(race, shot)) {
  render();
} else if (params.has('selftest')) {
  startRace();
  race.state = 'racing';
  race.countdown = 0;
  let steps = 0;
  while (steps < 30 * 300 && !race.player.finished) {
    step(1 / 30);
    steps++;
  }
  // Let the rest of the field come home for the results table.
  let extra = 0;
  while (extra < 30 * 90 && race.karts.some((k) => !k.finished)) {
    step(1 / 30);
    extra++;
  }
  window.__selftest = {
    finished: race.player.finished,
    place: race.player.finishPlace,
    time: race.player.finishTime,
    lap: race.player.lap,
    coins: race.player.coins,
    allFinished: race.karts.every((k) => k.finished),
    simSeconds: steps / 30,
  };
  document.title = `SELFTEST ${JSON.stringify(window.__selftest)}`;
  render();
} else {
  if (params.has('demo')) startRace();
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 1 / 20);
    last = now;
    if (!race.paused) step(dt);
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

window.__race = () => race;
