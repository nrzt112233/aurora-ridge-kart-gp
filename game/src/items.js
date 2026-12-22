// items.js — item boxes, coins, boost pads, snowball projectiles and the
// particle effects that sell every hit, drift and boost. Effects are pure
// presentation; the race rules that use them live in main.js.

import { rollItem, clamp } from './config.js';

export function makeEffects() {
  return { particles: [], projectiles: [], floaters: [], shake: 0 };
}

function spawn(fx, p) {
  if (fx.particles.length < 900) fx.particles.push(p);
}

export const fxApi = (fx) => ({
  driftSparks(kart) {
    const tier = kart.driftCharge > 1.05 ? '#ff9f2e'
      : kart.driftCharge > 0.45 ? '#53c7ff' : '#dfe9ff';
    for (let i = 0; i < 3; i++) {
      const back = kart.angle + Math.PI + (Math.random() - 0.5) * 0.9;
      spawn(fx, {
        x: kart.x + Math.cos(back) * 20, y: kart.y + Math.sin(back) * 20,
        vx: Math.cos(back) * (60 + Math.random() * 130),
        vy: Math.sin(back) * (60 + Math.random() * 130),
        life: 0.32, max: 0.32, r: 2.6, color: tier, grav: 0, kind: 'spark',
      });
    }
  },
  dust(kart) {
    spawn(fx, {
      x: kart.x - Math.cos(kart.angle) * 22, y: kart.y - Math.sin(kart.angle) * 22,
      vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 50,
      vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 50,
      life: 0.7, max: 0.7, r: 7 + Math.random() * 8,
      color: 'rgba(196,170,120,0.5)', grav: -14, kind: 'puff',
    });
  },
  boostFlames(kart) {
    const comet = kart.comet > 0;
    for (let i = 0; i < 2; i++) {
      const back = kart.angle + Math.PI + (Math.random() - 0.5) * 0.35;
      spawn(fx, {
        x: kart.x + Math.cos(back) * 26, y: kart.y + Math.sin(back) * 26,
        vx: Math.cos(back) * (190 + Math.random() * 160),
        vy: Math.sin(back) * (190 + Math.random() * 160),
        life: 0.3, max: 0.3, r: 6 + Math.random() * 7,
        color: comet ? (Math.random() < 0.5 ? '#7dffce' : '#c792ff')
          : (Math.random() < 0.5 ? '#ffb02e' : '#ff6a2e'),
        grav: 0, kind: 'flame',
      });
    }
  },
  miniTurbo(kart) {
    fx.floaters.push({ x: kart.x, y: kart.y - 46, text: 'MINI-TURBO!', life: 0.9, color: '#53c7ff' });
  },
  bump(a, b) {
    for (let i = 0; i < 6; i++) {
      spawn(fx, {
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240,
        life: 0.3, max: 0.3, r: 3, color: '#fff3b0', grav: 0, kind: 'spark',
      });
    }
  },
  burst(x, y, colors, n = 26, speed = 300) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      spawn(fx, {
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.8, max: 0.8, r: 4.8,
        color: colors[i % colors.length], grav: 340, kind: 'confetti',
        rot: Math.random() * 6.28,
      });
    }
  },
  ring(x, y, color) {
    spawn(fx, { x, y, vx: 0, vy: 0, life: 0.45, max: 0.45, r: 8, color, grav: 0, kind: 'ring' });
  },
});

export function updateEffects(fx, dt) {
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
    if (p.kind === 'ring') p.r += 190 * dt;
    if (p.rot !== undefined) p.rot += dt * 9;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  for (const f of fx.floaters) { f.life -= dt; f.y -= 42 * dt; }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  fx.shake = Math.max(0, fx.shake - dt * 26);
}

// --- Pickups ---------------------------------------------------------------
export function collectPickups(race, kart, events) {
  for (const box of race.boxes) {
    if (box.taken > 0 || kart.item) continue;
    if (Math.hypot(box.x - kart.x, box.y - kart.y) < 42) {
      box.taken = 6;
      kart.item = rollItem(kart.position);
      kart.itemTimer = 0.65;               // roulette spin before it lands
      events.onItem(kart);
    }
  }
  for (const coin of race.coins) {
    if (coin.taken > 0) continue;
    const d = Math.hypot(coin.x - kart.x, coin.y - kart.y);
    const reach = kart.magnet > 0 ? 150 : 34;
    if (d < reach) {
      if (kart.magnet > 0 && d > 36) {
        coin.x += (kart.x - coin.x) * 0.22;
        coin.y += (kart.y - coin.y) * 0.22;
        continue;
      }
      coin.taken = 14;
      kart.coins++;
      events.onCoin(kart, coin);
      if (kart.coins % 5 === 0) {
        kart.boost = Math.max(kart.boost, 0.8);
        events.onCoinBoost(kart);
      }
    }
  }
  for (const pad of race.pads) {
    if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 52 && kart.boost < 0.55) {
      kart.boost = 1.15;
      events.onPad(kart, pad);
    }
  }
}

// --- Using items -----------------------------------------------------------
export function useItem(race, kart, events) {
  if (!kart.item || kart.itemTimer > 0 || kart.spin > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') kart.boost = Math.max(kart.boost, 2.1);
  if (item === 'bubble') kart.shield = 7;
  if (item === 'magnet') { kart.magnet = 6; kart.boost = Math.max(kart.boost, 0.7); }
  if (item === 'comet') { kart.comet = 4.2; kart.boost = Math.max(kart.boost, 4.2); }
  if (item === 'snow') {
    race.fx.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 36,
      y: kart.y + Math.sin(kart.angle) * 36,
      vx: Math.cos(kart.angle) * 760 + kart.vx * 0.4,
      vy: Math.sin(kart.angle) * 760 + kart.vy * 0.4,
      owner: kart, life: 1.6,
    });
  }
  events.onUse(kart, item);
  return true;
}

// A hit spins a kart exactly once — unless a bubble or comet eats it.
export function hitKart(race, victim, attacker, events) {
  if (victim.spin > 0 || victim.finished) return;
  if (victim.comet > 0) return;
  if (victim.shield > 0) {
    victim.shield = 0;
    events.onShieldBlock(victim);
    return;
  }
  victim.spin = 1.15;
  victim.spinDir = Math.random() < 0.5 ? -1 : 1;
  victim.drifting = false;
  victim.driftCharge = 0;
  events.onSpin(victim, attacker);
}

export function updateProjectiles(race, dt, events) {
  const fx = race.fx;
  for (const p of fx.projectiles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    spawn(fx, {
      x: p.x, y: p.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
      life: 0.35, max: 0.35, r: 4, color: 'rgba(230,245,255,0.8)', grav: 0, kind: 'puff',
    });
    for (const kart of race.karts) {
      if (kart === p.owner || p.life <= 0) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 38) {
        p.life = 0;
        hitKart(race, kart, p.owner, events);
        fxApi(fx).burst(p.x, p.y, ['#ffffff', '#bfe6ff', '#7fc4ff'], 18, 240);
      }
    }
  }
  fx.projectiles = fx.projectiles.filter((p) => p.life > 0);
}

export function tickKartTimers(kart, dt) {
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.magnet = Math.max(0, kart.magnet - dt);
  kart.comet = Math.max(0, kart.comet - dt);
  kart.spin = Math.max(0, kart.spin - dt);
  kart.itemTimer = Math.max(0, kart.itemTimer - dt);
  kart.squash = Math.max(0, kart.squash - dt);
  kart.offroad = clamp(kart.roadDist ?? 0, 0, 999) > 96;
}
