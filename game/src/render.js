// render.js — draws the whole sunset circuit on one canvas: meadow and
// lakes, the kerbed asphalt ribbon, the dirt shortcut, bridge rails,
// grandstand and start gantry, item boxes and coins, eight distinct karts
// with drivers, and every particle the items throw off.

import { VIEW_W, VIEW_H, seededRng, clamp } from './config.js';
import {
  track, SAMPLES, ROAD_HALF, WORLD_W, WORLD_H, SHORTCUT, LAKES, pointAt,
} from './track.js';
import { gridSlot } from './karts.js';

const speckle = (() => {
  const rng = seededRng(777);
  const dots = [];
  for (let i = 0; i < 900; i++) {
    const s = track.samples[Math.floor(rng() * SAMPLES)];
    const lane = (rng() - 0.5) * ROAD_HALF * 1.8;
    dots.push({ x: s.x + s.nx * lane, y: s.y + s.ny * lane, r: 1 + rng() * 2.4, a: rng() });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ribbon(ctx, width, style, dash = null, from = 0, to = SAMPLES, lane = 0) {
  ctx.beginPath();
  for (let i = from; i <= to; i += 2) {
    const s = track.samples[((i % SAMPLES) + SAMPLES) % SAMPLES];
    const x = s.x + s.nx * lane, y = s.y + s.ny * lane;
    if (i === from) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

const inView = (cam, x, y, m = 90) =>
  x > cam.x - VIEW_W / cam.zoom / 2 - m && x < cam.x + VIEW_W / cam.zoom / 2 + m &&
  y > cam.y - VIEW_H / cam.zoom / 2 - m && y < cam.y + VIEW_H / cam.zoom / 2 + m;

function drawTerrain(ctx, race, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, '#4d8f57');
  grad.addColorStop(0.55, '#5da05e');
  grad.addColorStop(1, '#477f4e');
  ctx.fillStyle = grad;
  ctx.fillRect(-400, -400, WORLD_W + 800, WORLD_H + 800);
  // Mow patches and meadow tones.
  for (const p of race.scenery.patches) {
    if (!inView(cam, p.x, p.y, p.r)) continue;
    ctx.fillStyle = p.tone < 0.5 ? 'rgba(255,240,170,0.07)' : 'rgba(20,70,35,0.10)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, p.tone * 3, 0, 6.29); ctx.fill();
  }
  // Snow-capped ridge along the north edge.
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 340, h = 128 + (i % 3) * 42;
    if (!inView(cam, x, 120, 320)) continue;
    ctx.fillStyle = i % 2 ? '#5b6b8c' : '#68799c';
    ctx.beginPath();
    ctx.moveTo(x - 230, 158); ctx.lineTo(x, 158 - h); ctx.lineTo(x + 230, 158);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(x - 40, 158 - h + 44); ctx.lineTo(x, 158 - h); ctx.lineTo(x + 40, 158 - h + 44);
    ctx.lineTo(x + 16, 158 - h + 30); ctx.lineTo(x, 158 - h + 47); ctx.lineTo(x - 18, 158 - h + 29);
    ctx.closePath(); ctx.fill();
  }
  // Lakes with a sandy shore and sunset sparkle.
  for (const lake of LAKES) {
    if (!inView(cam, lake.x, lake.y, lake.rx)) continue;
    ctx.fillStyle = '#e8d29a';
    ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 26, lake.ry + 26, 0, 0, 6.29); ctx.fill();
    const water = ctx.createLinearGradient(lake.x, lake.y - lake.ry, lake.x, lake.y + lake.ry);
    water.addColorStop(0, '#3f8fd2'); water.addColorStop(0.6, '#2b6fb4'); water.addColorStop(1, '#1f5490');
    ctx.fillStyle = water;
    ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const y = lake.y - lake.ry * 0.6 + i * lake.ry * 0.18;
      const w = lake.rx * (0.35 + 0.1 * Math.sin(i * 2.3 + race.time));
      ctx.beginPath();
      ctx.moveTo(lake.x - w, y + Math.sin(race.time * 1.4 + i) * 4);
      ctx.lineTo(lake.x + w * 0.7, y);
      ctx.stroke();
    }
  }
  // Flowers.
  const flowerColors = ['#ffd6e8', '#fff3a6', '#ffffff', '#ffb3ba'];
  for (const f of race.scenery.flowers) {
    if (!inView(cam, f.x, f.y, 10)) continue;
    ctx.fillStyle = flowerColors[Math.floor(f.c * 4) % 4];
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.2, 0, 6.29); ctx.fill();
  }
}

function drawShortcut(ctx) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = SHORTCUT.half * 2 + 22;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.strokeStyle = '#c49a63'; ctx.lineWidth = SHORTCUT.half * 2;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  // Twin tyre tracks down the dirt.
  const dx = SHORTCUT.bx - SHORTCUT.ax, dy = SHORTCUT.by - SHORTCUT.ay;
  const len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  ctx.strokeStyle = 'rgba(90,64,36,0.55)'; ctx.lineWidth = 13;
  for (const lane of [-30, 30]) {
    ctx.beginPath();
    ctx.moveTo(SHORTCUT.ax + nx * lane, SHORTCUT.ay + ny * lane);
    ctx.lineTo(SHORTCUT.bx + nx * lane, SHORTCUT.by + ny * lane);
    ctx.stroke();
  }
  // A hand-painted sign at the entry: brave drivers only.
  ctx.save();
  ctx.translate(SHORTCUT.ax + 26, SHORTCUT.ay + 96);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-5, 0, 10, 44);
  ctx.fillStyle = '#f7e8c3'; roundRect(ctx, -86, -42, 172, 46, 8); ctx.fill();
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#7a3b12';
  ctx.font = '900 25px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -18);
  ctx.restore();
}

function drawRoad(ctx, cam) {
  // Bridge deck under the lakeside bend.
  const bridgeFrom = track.startIndex + 202, bridgeTo = track.startIndex + 252;
  ribbon(ctx, ROAD_HALF * 2 + 46, '#7c5a36', null, bridgeFrom, bridgeTo);
  ribbon(ctx, ROAD_HALF * 2 + 34, '#9a7448', null, bridgeFrom, bridgeTo);
  // Kerbs: white ribbon, red dashes, asphalt over the middle.
  ribbon(ctx, ROAD_HALF * 2 + 30, '#f2f2ee');
  ribbon(ctx, ROAD_HALF * 2 + 30, '#d63a3a', [52, 52]);
  ribbon(ctx, ROAD_HALF * 2 + 8, '#2e3444');
  const asphalt = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  asphalt.addColorStop(0, '#454e63'); asphalt.addColorStop(1, '#39415a');
  ribbon(ctx, ROAD_HALF * 2, asphalt);
  for (const d of speckle) {
    if (!inView(cam, d.x, d.y, 8)) continue;
    ctx.fillStyle = d.a < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.29); ctx.fill();
  }
  ribbon(ctx, 6, 'rgba(255,255,255,0.75)', null, 0, SAMPLES, ROAD_HALF - 9);
  ribbon(ctx, 6, 'rgba(255,255,255,0.75)', null, 0, SAMPLES, -ROAD_HALF + 9);
  ribbon(ctx, 7, 'rgba(255,225,130,0.5)', [36, 44]);
  // Bridge rails.
  ribbon(ctx, 9, '#e8eef7', null, bridgeFrom, bridgeTo, ROAD_HALF + 20);
  ribbon(ctx, 9, '#e8eef7', null, bridgeFrom, bridgeTo, -ROAD_HALF - 20);
  ribbon(ctx, 5, '#b8452e', null, bridgeFrom, bridgeTo, ROAD_HALF + 20);
  ribbon(ctx, 5, '#b8452e', null, bridgeFrom, bridgeTo, -ROAD_HALF - 20);
  drawStartLine(ctx);
}

function drawStartLine(ctx) {
  const s = track.samples[track.startIndex];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  // Checkered band across the road.
  const cell = (ROAD_HALF * 2) / 8;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#15181f' : '#f7f7f2';
      ctx.fillRect(-cell * 1.5 + row * cell, -ROAD_HALF + col * cell, cell, cell);
    }
  }
  ctx.restore();
  // Painted grid slots with numbers.
  for (let i = 0; i < 8; i++) {
    const slot = gridSlot(i);
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-34, -30, 68, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '900 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), -52, 0);
    ctx.restore();
  }
}

function drawGantryAndStands(ctx, race) {
  const s = track.samples[track.startIndex];
  const angle = Math.atan2(s.ty, s.tx);
  // Grandstand south of the start straight, crowd included.
  ctx.save();
  ctx.translate(630, 1848);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, -330, -58, 680, 150, 18); ctx.fill();
  ctx.fillStyle = '#31456e'; roundRect(ctx, -340, -78, 680, 150, 18); ctx.fill();
  const rng = seededRng(4242);
  const crowd = ['#ffd166', '#ef476f', '#8ecae6', '#f4f1de', '#90e0a8', '#ffb703'];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = crowd[Math.floor(rng() * crowd.length)];
      ctx.beginPath();
      ctx.arc(-318 + i * 14.2 + rng() * 5, -52 + row * 24 + Math.sin(race.time * 3 + i) * 1.6, 5.4, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e5484d'; roundRect(ctx, -352, -104, 704, 34, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ AURORA RIDGE GRAND PRIX ★', 0, -86);
  ctx.restore();

  // Start gantry with bunting.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(angle);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#22293c';
    roundRect(ctx, -13, side * (ROAD_HALF + 42) - 13, 26, 26, 6); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, side * (ROAD_HALF + 42), 8, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#1d2a4d';
  roundRect(ctx, -23, -ROAD_HALF - 44, 46, (ROAD_HALF + 44) * 2, 12); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.stroke();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('AURORA RIDGE GP', 0, 1);
  ctx.restore();
  ctx.restore();
}

function drawScenery(ctx, race, cam) {
  for (const rock of race.scenery.rocks) {
    if (!inView(cam, rock.x, rock.y, 60)) continue;
    ctx.save(); ctx.translate(rock.x, rock.y); ctx.rotate(rock.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(4, 6, rock.r, rock.r * 0.7, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8b93a5';
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.5); ctx.lineTo(-rock.r * 0.4, -rock.r * 0.8);
    ctx.lineTo(rock.r * 0.6, -rock.r * 0.6); ctx.lineTo(rock.r, rock.r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-rock.r * 0.4, -rock.r * 0.8); ctx.lineTo(rock.r * 0.6, -rock.r * 0.6);
    ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const tentColors = ['#ef476f', '#ffd166', '#4cc9f0', '#90e0a8', '#f78c6b'];
  race.scenery.tents.forEach((tent, i) => {
    if (!inView(cam, tent.x, tent.y, 120)) return;
    ctx.save(); ctx.translate(tent.x, tent.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(6, 12, 58, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = tentColors[i % tentColors.length];
    ctx.beginPath(); ctx.moveTo(-56, 26); ctx.lineTo(0, -44); ctx.lineTo(56, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(-19, 26); ctx.lineTo(0, -44); ctx.lineTo(19, 26); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  // Pine trees, drawn after the road so canopies can kiss the kerbs.
  const sorted = [...race.scenery.trees].sort((a, b) => a.y - b.y);
  for (const tree of sorted) {
    if (!inView(cam, tree.x, tree.y, 90)) continue;
    const greens = ['#1e5c3a', '#276b45', '#2f7d4f', '#1a4f33'];
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(tree.x + 7, tree.y + 10, tree.r, tree.r * 0.62, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(tree.x - 3.5, tree.y + tree.r * 0.35, 7, 15);
    for (let layer = 0; layer < 3; layer++) {
      const r = tree.r * (1 - layer * 0.26);
      const y = tree.y - layer * tree.r * 0.52;
      ctx.fillStyle = greens[(Math.floor(tree.hue * 4) + layer) % 4];
      ctx.beginPath();
      ctx.moveTo(tree.x - r, y + r * 0.55);
      ctx.lineTo(tree.x, y - r * 0.95);
      ctx.lineTo(tree.x + r, y + r * 0.55);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,220,150,0.5)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.7, 3.4, 0, 6.29); ctx.fill();
  }
}

function drawPickups(ctx, race, cam) {
  for (const pad of race.pads) {
    if (!inView(cam, pad.x, pad.y, 90)) continue;
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = '#20263a'; roundRect(ctx, -34, -46, 68, 92, 10); ctx.fill();
    ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3; ctx.stroke();
    const pulse = 0.65 + 0.35 * Math.sin(race.time * 6);
    ctx.fillStyle = `rgba(255,150,40,${pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const x = -20 + i * 20;
      ctx.moveTo(x, -30); ctx.lineTo(x + 17, 0); ctx.lineTo(x, 30); ctx.lineTo(x + 9, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const coin of race.coins) {
    if (coin.taken > 0 || !inView(cam, coin.x, coin.y, 40)) continue;
    const squash = Math.abs(Math.cos(race.time * 3.4 + coin.phase));
    ctx.save(); ctx.translate(coin.x, coin.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 9, 11, 4.5, 0, 0, 6.29); ctx.fill();
    ctx.scale(0.35 + squash * 0.65, 1);
    ctx.fillStyle = '#ffcf3e';
    ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#c98a12'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff0b3';
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  for (const box of race.boxes) {
    if (box.taken > 0 || !inView(cam, box.x, box.y, 70)) continue;
    const bob = Math.sin(race.time * 2.6 + box.phase) * 6;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(box.x, box.y + 20, 21, 8, 0, 0, 6.29); ctx.fill();
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(race.time * 1.8 + box.phase) * 0.14);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#6ff3ff'); grad.addColorStop(0.55, '#4f8dff'); grad.addColorStop(1, '#c65dff');
    ctx.shadowColor = 'rgba(110,220,255,0.9)'; ctx.shadowBlur = 18;
    ctx.fillStyle = grad; roundRect(ctx, -24, -24, 48, 48, 11); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow first, unrotated squash from bumps.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(4, 9, 33, 21, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);
  const squash = 1 - clamp(kart.squash, 0, 0.16) * 0.9;
  ctx.scale(2 - squash, squash);
  if (kart.comet > 0) {
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
    aura.addColorStop(0, 'rgba(140,255,210,0.55)');
    aura.addColorStop(1, 'rgba(160,110,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, 6.29); ctx.fill();
  }
  // Wheels with spinning hub marks.
  for (const [wx, wy] of [[19, -21], [19, 21], [-19, -22], [-19, 22]]) {
    ctx.save(); ctx.translate(wx, wy);
    ctx.fillStyle = '#14171f'; roundRect(ctx, -10, -7, 20, 14, 5); ctx.fill();
    ctx.fillStyle = '#cfd8e6';
    ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(kart.wheelSpin) * 4.4, Math.sin(kart.wheelSpin) * 4.4);
    ctx.lineTo(-Math.cos(kart.wheelSpin) * 4.4, -Math.sin(kart.wheelSpin) * 4.4);
    ctx.stroke();
    ctx.restore();
  }
  // Body: nose, side pods, seat and spoiler in the racer's colours.
  ctx.fillStyle = kart.body;
  roundRect(ctx, -27, -19, 56, 38, 13); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -13); ctx.lineTo(42, -5); ctx.lineTo(42, 5); ctx.lineTo(24, 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -27, -19, 56, 9, 5); ctx.fill();
  roundRect(ctx, -27, 10, 56, 9, 5); ctx.fill();
  ctx.fillStyle = '#232a3d'; roundRect(ctx, -16, -13, 30, 26, 8); ctx.fill();
  ctx.fillStyle = kart.trim; roundRect(ctx, -34, -24, 10, 48, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, 8, -15, 20, 7, 4); ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(28, 0, 9.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1d2436';
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.grid + 1), 28, 0.5);
  // Driver: suit, arms to the wheel, helmet with visor.
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.ellipse(-3, 0, 13, 12, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = kart.body; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(13, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, 9); ctx.lineTo(13, 6); ctx.stroke();
  ctx.strokeStyle = '#14171f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(15, 0, 7.5, 0, 6.29); ctx.stroke();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 11.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.arc(-4, 0, 11.5, -0.7, 0.7); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#16233c';
  roundRect(ctx, 1, -7.5, 8, 15, 4); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  roundRect(ctx, 4.5, -6, 3.4, 12, 2); ctx.fill();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    const bubble = ctx.createRadialGradient(-12, -14, 6, 0, 0, 52);
    bubble.addColorStop(0, 'rgba(255,255,255,0.5)');
    bubble.addColorStop(0.7, 'rgba(140,220,255,0.16)');
    bubble.addColorStop(1, 'rgba(140,220,255,0.42)');
    ctx.fillStyle = bubble;
    ctx.beginPath(); ctx.arc(0, 0, 50 + Math.sin(time * 5) * 2.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(220,248,255,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }
  if (kart.magnet > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(255,90,90,0.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const r = 44 + ((time * 90 + i * 46) % 92);
      ctx.globalAlpha = clamp(1.15 - r / 130, 0, 0.6);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.stroke();
    }
    ctx.restore();
  }
  // Name tag.
  ctx.save(); ctx.translate(kart.x, kart.y - 48);
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  const w = ctx.measureText(kart.name).width + 18;
  ctx.fillStyle = kart.player ? '#ffd23e' : 'rgba(16,20,36,0.78)';
  roundRect(ctx, -w / 2, -12, w, 23, 11); ctx.fill();
  ctx.fillStyle = kart.player ? '#173a5e' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(kart.name, 0, 0.5);
  if (kart.player) {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(-7, 13); ctx.lineTo(7, 13); ctx.lineTo(0, 23); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawEffects(ctx, race) {
  for (const p of race.fx.particles) {
    const alpha = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.stroke();
    } else if (p.kind === 'confetti') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.r, -p.r * 0.55, p.r * 2, p.r * 1.1);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (p.kind === 'puff' ? 1.6 - alpha * 0.6 : 1), 0, 6.29); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const p of race.fx.projectiles) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 10, 14, 6, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath(); ctx.arc(p.x - 4, p.y - 5, 6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#8fc7ef'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.29); ctx.stroke();
  }
  for (const f of race.fx.floaters) {
    ctx.globalAlpha = clamp(f.life / 0.9, 0, 1);
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(16,20,36,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, race, cam) {
  ctx.save();
  const shakeX = race.fx.shake ? (Math.random() - 0.5) * race.fx.shake : 0;
  const shakeY = race.fx.shake ? (Math.random() - 0.5) * race.fx.shake : 0;
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, race, cam);
  drawShortcut(ctx);
  drawRoad(ctx, cam);
  drawPickups(ctx, race, cam);
  drawGantryAndStands(ctx, race);
  drawScenery(ctx, race, cam);
  const karts = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of karts) drawKart(ctx, kart, race.time);
  drawEffects(ctx, race);
  ctx.restore();
  // Warm sunset wash + vignette over the whole frame.
  const wash = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  wash.addColorStop(0, 'rgba(255,150,90,0.10)');
  wash.addColorStop(0.5, 'rgba(255,150,90,0)');
  wash.addColorStop(1, 'rgba(30,20,70,0.14)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,8,24,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export { roundRect, pointAt };
