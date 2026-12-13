// scenery.js — Gloamwater at evening: a sky that deepens through three
// phases, a pier with paper lanterns, reeds, fireflies, and water that
// holds the sunset. Everything is drawn each frame from gradients and
// paths, so the light can move as the evening wears on.

import { PHASES } from './species.js';

export const LAYOUT = {
  width: 1280,
  height: 720,
  waterY: 438,
  deckY: 478,
  pierEnd: 312,
  anglerX: 228,
};

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

export function mixColour(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const mixed = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `rgb(${mixed[0]},${mixed[1]},${mixed[2]})`;
}

// phaseFloat runs 0..2 across the evening; colours blend between phases so
// golden hour melts into dusk and dusk into first stars without a cut.
function phaseColours(phaseFloat) {
  const clamped = Math.max(0, Math.min(2, phaseFloat));
  const lo = Math.floor(clamped);
  const hi = Math.min(2, lo + 1);
  const t = clamped - lo;
  const a = PHASES[lo];
  const b = PHASES[hi];
  return {
    sky: a.sky.map((c, i) => mixColour(c, b.sky[i], t)),
    water: a.water.map((c, i) => mixColour(c, b.water[i], t)),
    sun: a.sun + (b.sun - a.sun) * t,
    darkness: clamped / 2,
  };
}

const STARS = [];
for (let i = 0; i < 130; i++) {
  STARS.push({ x: (i * 197.3) % 1280, y: (i * 89.7) % 330, r: 0.7 + (i % 3) * 0.5, tw: i * 1.7 });
}

const FIREFLIES = [];
for (let i = 0; i < 26; i++) {
  FIREFLIES.push({ seed: i * 2.39, x: 340 + ((i * 173) % 900), y: 400 + ((i * 61) % 130) });
}

export function drawSky(ctx, t, phaseFloat) {
  const { sky, sun, darkness } = phaseColours(phaseFloat);
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.waterY);
  grad.addColorStop(0, sky[2]);
  grad.addColorStop(0.55, sky[1]);
  grad.addColorStop(1, sky[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.waterY + 2);

  if (darkness > 0.25) {
    for (const star of STARS) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.7 + star.tw));
      ctx.globalAlpha = (darkness - 0.25) * 1.3 * twinkle;
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // The sun sinks as the phase advances; the moon climbs the other side.
  const sunX = 980;
  const sunY = 120 + sun * 300;
  if (sunY < LAYOUT.waterY + 30) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,214,150,0.85)');
    glow.addColorStop(0.25, 'rgba(255,170,110,0.35)');
    glow.addColorStop(1, 'rgba(255,150,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffe3ae';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  const moonX = 180;
  const moonY = 330 - darkness * 220;
  if (darkness > 0.3) {
    ctx.globalAlpha = Math.min(1, (darkness - 0.3) * 2);
    const glow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 110);
    glow.addColorStop(0, 'rgba(226,232,255,0.5)');
    glow.addColorStop(1, 'rgba(226,232,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 120, moonY - 120, 240, 240);
    ctx.fillStyle = '#f1f5ff';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,195,230,0.5)';
    ctx.beginPath();
    ctx.arc(moonX - 8, moonY - 5, 5, 0, Math.PI * 2);
    ctx.arc(moonX + 9, moonY + 8, 4, 0, Math.PI * 2);
    ctx.arc(moonX + 4, moonY - 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Two ridges of hills, nearer one darker, with a lighthouse on the point.
  ctx.fillStyle = mixColour('#6b4a6e', '#1c2748', darkness);
  ridge(ctx, 0.62, 46, 3.1);
  ctx.fillStyle = mixColour('#4a3555', '#141f3a', darkness);
  ridge(ctx, 0.78, 30, 7.7);
  drawLighthouse(ctx, t, darkness);

  // Slow clouds catching the last light.
  ctx.fillStyle = `rgba(255,205,180,${0.13 - darkness * 0.08})`;
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 330 + t * (4 + i)) % 1500) - 120;
    const cy = 70 + i * 42;
    cloud(ctx, cx, cy, 90 + i * 22);
  }
}

function ridge(ctx, base, amp, seed) {
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.waterY);
  for (let x = 0; x <= LAYOUT.width; x += 32) {
    const y = LAYOUT.waterY - base * 150 - Math.sin(x * 0.004 + seed) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.35;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(LAYOUT.width, LAYOUT.waterY);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, size) {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.20, 0, 0, Math.PI * 2);
  ctx.ellipse(x - size * 0.45, y + 5, size * 0.55, size * 0.15, 0, 0, Math.PI * 2);
  ctx.ellipse(x + size * 0.5, y + 6, size * 0.6, size * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLighthouse(ctx, t, darkness) {
  const x = 1176;
  const baseY = 344;
  ctx.fillStyle = '#2b2340';
  ctx.beginPath();
  ctx.moveTo(x - 34, baseY);
  ctx.lineTo(x - 12, baseY - 44);
  ctx.lineTo(x + 16, baseY - 44);
  ctx.lineTo(x + 38, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(x - 7, baseY - 104, 14, 62);
  ctx.fillStyle = '#c14b4b';
  ctx.fillRect(x - 7, baseY - 92, 14, 12);
  ctx.fillRect(x - 7, baseY - 66, 14, 12);
  ctx.fillStyle = '#2b2340';
  ctx.fillRect(x - 10, baseY - 116, 20, 13);
  const lamp = 0.55 + 0.45 * Math.sin(t * 1.4);
  ctx.fillStyle = `rgba(255,230,160,${0.35 + darkness * 0.6})`;
  ctx.beginPath();
  ctx.arc(x, baseY - 109, 5.5, 0, Math.PI * 2);
  ctx.fill();
  if (darkness > 0.2) {
    const sweep = Math.sin(t * 0.35) * 0.5;
    ctx.save();
    ctx.translate(x, baseY - 109);
    ctx.rotate(2.75 + sweep);
    const beam = ctx.createLinearGradient(0, 0, 430, 0);
    beam.addColorStop(0, `rgba(255,236,180,${0.20 * lamp * darkness})`);
    beam.addColorStop(1, 'rgba(255,236,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(430, -34);
    ctx.lineTo(430, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawWater(ctx, t, phaseFloat) {
  const { water, darkness } = phaseColours(phaseFloat);
  const grad = ctx.createLinearGradient(0, LAYOUT.waterY, 0, LAYOUT.height);
  grad.addColorStop(0, water[0]);
  grad.addColorStop(1, water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, LAYOUT.waterY, LAYOUT.width, LAYOUT.height - LAYOUT.waterY);

  // Sunset glitter path under the sun, moon glitter under the moon.
  glitter(ctx, t, 980, `rgba(255,190,120,${0.34 - darkness * 0.22})`);
  if (darkness > 0.35) glitter(ctx, t * 0.8, 180, `rgba(200,215,255,${(darkness - 0.35) * 0.4})`);

  // Drifting wavelets: short strokes whose phase follows the wind.
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = LAYOUT.waterY + 18 + row * 30;
    ctx.strokeStyle = `rgba(190,230,240,${0.10 + row * 0.012})`;
    ctx.beginPath();
    for (let x = 0; x <= LAYOUT.width; x += 26) {
      const yy = y + Math.sin(x * 0.02 + t * 1.3 + row * 1.7) * 2.4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Zone labels sit on the water like painted harbour signs, faint enough
  // to stay scenery, clear enough to aim by.
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(235,245,250,0.4)';
  ctx.fillText('· LANTERN SHALLOWS ·', 528, LAYOUT.height - 122);
  ctx.fillText('· REED BEDS ·', 822, LAYOUT.height - 122);
  ctx.fillText('· DEEP CHANNEL ·', 1132, LAYOUT.height - 122);
}

function glitter(ctx, t, centreX, colour) {
  ctx.fillStyle = colour;
  for (let i = 0; i < 46; i++) {
    const depth = (i * 53) % 250;
    const y = LAYOUT.waterY + 8 + depth;
    const spread = 26 + depth * 0.55;
    const x = centreX + Math.sin(i * 12.9 + t * (1 + (i % 5) * 0.22)) * spread;
    const w = 12 + (i % 4) * 9 + depth * 0.05;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i * 2.4));
    ctx.fillRect(x - w / 2, y, w, 2.4);
  }
  ctx.globalAlpha = 1;
}

export function drawReeds(ctx, t) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const x = 690 + ((i * 37) % 300) + Math.sin(i * 3.3) * 8;
    const h = 64 + ((i * 53) % 70);
    const sway = Math.sin(t * 0.9 + i * 1.3) * 5;
    ctx.strokeStyle = i % 3 ? 'rgba(38,84,58,0.85)' : 'rgba(56,110,70,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, LAYOUT.waterY + 42);
    ctx.quadraticCurveTo(x + sway * 0.4, LAYOUT.waterY + 42 - h * 0.6, x + sway, LAYOUT.waterY + 42 - h);
    ctx.stroke();
    if (i % 4 === 0) {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.ellipse(x + sway, LAYOUT.waterY + 34 - h, 3.4, 10, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawFireflies(ctx, t, darkness) {
  if (darkness < 0.3) return;
  for (const fly of FIREFLIES) {
    const x = fly.x + Math.sin(t * 0.5 + fly.seed) * 26;
    const y = fly.y + Math.cos(t * 0.7 + fly.seed * 2) * 14;
    const pulse = Math.max(0, Math.sin(t * 1.6 + fly.seed * 3));
    ctx.fillStyle = `rgba(255,240,170,${pulse * 0.75 * darkness})`;
    ctx.beginPath();
    ctx.arc(x, y, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The pier, its lanterns, the creel basket, and the angler. `rodBend` 0..1
// curves the rod under load; `pose` lifts the rod for a cast. Returns the
// rod tip so the line can be drawn from exactly where the rod ends.
export function drawPierAndAngler(ctx, t, rodBend, pose, darkness) {
  const { deckY, pierEnd, anglerX } = LAYOUT;

  // Posts going down into the water, with a ripple at each waterline.
  ctx.fillStyle = '#3d2c22';
  for (const px of [36, 128, 220, 296]) {
    ctx.fillRect(px, deckY, 14, 190);
    ctx.strokeStyle = 'rgba(200,235,245,0.25)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(px + 7, LAYOUT.waterY + 52, 22 + Math.sin(t * 1.6 + px) * 3, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Deck planks.
  ctx.fillStyle = '#6e4f36';
  ctx.fillRect(0, deckY, pierEnd, 16);
  ctx.fillStyle = '#7d5a3e';
  for (let x = 4; x < pierEnd - 8; x += 34) ctx.fillRect(x, deckY + 2, 28, 5);
  ctx.fillStyle = '#543c28';
  ctx.fillRect(0, deckY + 16, pierEnd, 7);

  // Lantern posts: the shallows earn their name.
  for (const lx of [52, 288]) {
    ctx.fillStyle = '#3d2c22';
    ctx.fillRect(lx, deckY - 118, 7, 118);
    ctx.fillRect(lx - 4, deckY - 128, 15, 6);
    const flicker = 0.82 + 0.18 * Math.sin(t * 9 + lx);
    const glow = ctx.createRadialGradient(lx + 3, deckY - 104, 4, lx + 3, deckY - 104, 74);
    glow.addColorStop(0, `rgba(255,205,120,${0.55 * flicker * (0.35 + darkness * 0.65)})`);
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 74, deckY - 178, 150, 150);
    ctx.fillStyle = '#f7c873';
    ctx.beginPath();
    ctx.ellipse(lx + 3, deckY - 104, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(lx + 3, deckY - 104, 10, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The creel basket waiting by the angler's feet.
  ctx.fillStyle = '#a87c4f';
  ctx.beginPath();
  ctx.moveTo(anglerX - 74, deckY);
  ctx.lineTo(anglerX - 66, deckY - 30);
  ctx.lineTo(anglerX - 30, deckY - 30);
  ctx.lineTo(anglerX - 24, deckY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,0.7)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(anglerX - 72 + i * 2, deckY - 7 - i * 7);
    ctx.lineTo(anglerX - 26 - i * 2, deckY - 7 - i * 7);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(anglerX - 49, deckY - 30, 17, Math.PI, 0);
  ctx.stroke();

  // The angler: oilskin coat, flat cap, boots. A silhouette with warm edges,
  // so the eye goes to the water and the line, where the game is.
  const bob = Math.sin(t * 1.1) * 1.2;
  const hipY = deckY - 62 + bob;
  ctx.strokeStyle = '#26313d';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(anglerX - 4, hipY);
  ctx.lineTo(anglerX - 12, deckY - 4);
  ctx.moveTo(anglerX + 8, hipY);
  ctx.lineTo(anglerX + 18, deckY - 4);
  ctx.stroke();
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(anglerX - 20, deckY - 8, 20, 8);
  ctx.fillRect(anglerX + 10, deckY - 8, 22, 8);
  // Coat.
  ctx.fillStyle = '#b3543a';
  ctx.beginPath();
  ctx.moveTo(anglerX - 17, hipY + 8);
  ctx.quadraticCurveTo(anglerX - 20, hipY - 44, anglerX - 6, hipY - 58);
  ctx.lineTo(anglerX + 14, hipY - 58);
  ctx.quadraticCurveTo(anglerX + 24, hipY - 30, anglerX + 19, hipY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#96432c';
  ctx.fillRect(anglerX - 17, hipY - 2, 37, 6);
  // Head and cap.
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath();
  ctx.arc(anglerX + 5, hipY - 72, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#31424f';
  ctx.beginPath();
  ctx.arc(anglerX + 4, hipY - 76, 14, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillRect(anglerX + 8, hipY - 79, 20, 4.5);
  // Scarf.
  ctx.fillStyle = '#e8c96a';
  ctx.fillRect(anglerX - 6, hipY - 62, 24, 8);

  // Arms reach to the rod handle; the rod bends with the load on the line.
  const handX = anglerX + 42;
  const handY = hipY - 34 - pose * 26;
  ctx.strokeStyle = '#a34a32';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(anglerX + 12, hipY - 48);
  ctx.quadraticCurveTo(anglerX + 34, hipY - 40, handX, handY);
  ctx.stroke();
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath();
  ctx.arc(handX, handY, 6, 0, Math.PI * 2);
  ctx.fill();

  const rodLen = 215;
  const baseAngle = -0.72 - pose * 0.55 + rodBend * 0.30;
  const tipX = handX + Math.cos(baseAngle) * rodLen - rodBend * 46;
  const tipY = handY + Math.sin(baseAngle) * rodLen + rodBend * 58;
  const ctrlX = handX + Math.cos(baseAngle) * rodLen * 0.55;
  const ctrlY = handY + Math.sin(baseAngle) * rodLen * 0.55 + rodBend * 16;
  ctx.strokeStyle = '#4a3421';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(handX - 16, handY + 12);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,230,210,0.8)';
  ctx.lineWidth = 1.4;
  for (const f of [0.35, 0.6, 0.85]) {
    const gx = (1 - f) * (1 - f) * handX + 2 * (1 - f) * f * ctrlX + f * f * tipX;
    const gy = (1 - f) * (1 - f) * handY + 2 * (1 - f) * f * ctrlY + f * f * tipY;
    ctx.beginPath();
    ctx.arc(gx, gy, 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#8a8f98';
  ctx.beginPath();
  ctx.arc(handX + 4, handY + 13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#565b63';
  ctx.beginPath();
  ctx.arc(handX + 4, handY + 13, 3.4, 0, Math.PI * 2);
  ctx.fill();

  return { x: tipX, y: tipY };
}
