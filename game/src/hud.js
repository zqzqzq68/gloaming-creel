// hud.js — the interface that stays out of the water: rounded harbour-sign
// panels, coin and creel counters, tension and power bars, and the catch
// card. Pure drawing helpers; main.js owns the state they display.

export const INK = '#f4ead8';
export const INK_DIM = 'rgba(244,234,216,0.72)';
export const PANEL = 'rgba(16,28,42,0.86)';
export const PANEL_EDGE = 'rgba(232,201,106,0.55)';
export const GOLD = '#e8c96a';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, r || 14);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, r || 14);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function label(ctx, text, x, y, size, colour, align, weight) {
  ctx.font = `${weight || 600} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour || INK;
  ctx.fillText(text, x, y);
}

export function coinIcon(ctx, x, y, r) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#d9a83c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a87c1e';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#8a6414';
  ctx.font = `700 ${r * 1.15}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('c', x, y + 1);
}

// A horizontal meter with a safe band painted behind the fill, used for
// line tension (green band) and cast power (zone bands drawn by caller).
export function meter(ctx, x, y, w, h, fraction, fillColour, bandFrom, bandTo) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(8,16,26,0.72)';
  ctx.fill();
  if (bandFrom !== undefined) {
    ctx.fillStyle = 'rgba(110,231,183,0.35)';
    const bx = x + w * bandFrom;
    ctx.fillRect(bx, y + 2, w * (bandTo - bandFrom), h - 4);
  }
  const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (fw > 2) {
    roundRect(ctx, x + 2, y + 2, fw, h - 4, (h - 4) / 2);
    ctx.fillStyle = fillColour;
    ctx.fill();
  }
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.strokeStyle = 'rgba(244,234,216,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

export function chip(ctx, x, y, w, h, text, active, dim) {
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = active ? 'rgba(232,201,106,0.92)' : 'rgba(16,28,42,0.78)';
  ctx.fill();
  ctx.strokeStyle = active ? '#fff3cf' : 'rgba(244,234,216,0.35)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, 14, active ? '#2b2110' : (dim ? INK_DIM : INK), 'center', 700);
}

export function button(ctx, x, y, w, h, text, enabled, primary) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = !enabled ? 'rgba(70,80,92,0.8)' : primary ? '#c96f3b' : 'rgba(38,58,78,0.95)';
  ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,240,210,0.65)' : 'rgba(244,234,216,0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 + 1, 15, enabled ? '#fff7e6' : INK_DIM, 'center', 700);
  return { x, y, w, h };
}

export function inside(rect, px, py) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

// Floating announcements ("PERFECT HOOK!", "+42c") that rise and fade.
export class Floaters {
  constructor() {
    this.items = [];
  }

  add(text, x, y, colour, size) {
    this.items.push({ text, x, y, colour: colour || GOLD, size: size || 26, age: 0 });
  }

  update(dt) {
    for (const item of this.items) item.age += dt;
    this.items = this.items.filter((item) => item.age < 1.9);
  }

  draw(ctx) {
    for (const item of this.items) {
      const fade = item.age < 1.3 ? 1 : 1 - (item.age - 1.3) / 0.6;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.font = `700 ${item.size}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10,20,32,0.85)';
      const y = item.y - item.age * 42;
      ctx.strokeText(item.text, item.x, y);
      ctx.fillStyle = item.colour;
      ctx.fillText(item.text, item.x, y);
      ctx.restore();
    }
  }
}

// Ripples and splash droplets, pooled in one small particle system.
export class WaterFx {
  constructor() {
    this.ripples = [];
    this.drops = [];
  }

  ripple(x, y, big) {
    this.ripples.push({ x, y, age: 0, big: !!big });
  }

  splash(x, y, count, power) {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const speed = (90 + Math.random() * 190) * (power || 1);
      this.drops.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
      });
    }
    this.ripple(x, y, count > 22);
  }

  update(dt) {
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < 1.6);
    for (const d of this.drops) {
      d.age += dt;
      d.vy += 640 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.drops = this.drops.filter((d) => d.age < 0.9);
  }

  draw(ctx) {
    for (const r of this.ripples) {
      const t = r.age / 1.6;
      ctx.strokeStyle = `rgba(205,238,248,${(1 - t) * 0.55})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 8 + t * (r.big ? 86 : 46), 2.5 + t * (r.big ? 15 : 8), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(220,244,252,0.9)';
    for (const d of this.drops) {
      ctx.globalAlpha = Math.max(0, 1 - d.age / 0.9);
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
