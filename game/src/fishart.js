// fishart.js — every species drawn from its own silhouette recipe: a slim
// dace, a deep bream, a long pike, a round moonfish, a whiskered mudwhisker.
// Fish are drawn facing right, centred on (x, y); `size` is body length in
// pixels and `wiggle` bends the tail so a hooked fish thrashes and a free
// one swims. No images anywhere: shapes, gradients and a steady hand.

const SHAPES = {
  slim: { depth: 0.30, tail: 0.30, snout: 0.06 },
  deep: { depth: 0.52, tail: 0.26, snout: 0.10 },
  long: { depth: 0.24, tail: 0.24, snout: -0.04 },
  broad: { depth: 0.44, tail: 0.22, snout: 0.16 },
  round: { depth: 0.78, tail: 0.20, snout: 0.12 },
  eel: { depth: 0.16, tail: 0.10, snout: 0.02 },
};

function bodyPath(ctx, len, depth, snout, bend) {
  const half = len / 2;
  const tall = (len * depth) / 2;
  ctx.beginPath();
  ctx.moveTo(half, bend * 0.2);
  ctx.bezierCurveTo(half * 0.55, -tall - snout * len * 0.2, -half * 0.35, -tall * 0.92, -half, bend);
  ctx.bezierCurveTo(-half * 0.35, tall * 0.92, half * 0.55, tall, half, bend * 0.2);
  ctx.closePath();
}

export function drawFish(ctx, fish, x, y, size, angle, flip, wiggle, alpha) {
  const shape = SHAPES[fish.shape] || SHAPES.slim;
  const bend = Math.sin(wiggle) * size * 0.07;
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.translate(x, y);
  ctx.rotate(angle || 0);
  if (flip) ctx.scale(-1, 1);

  if (fish.glow) {
    const halo = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.85);
    halo.addColorStop(0, 'rgba(165,243,252,0.35)');
    halo.addColorStop(1, 'rgba(165,243,252,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail fin, forked, sweeping with the wiggle.
  const tailLen = size * shape.tail;
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.moveTo(-size * 0.44, bend * 0.8);
  ctx.quadraticCurveTo(-size * 0.44 - tailLen, bend - size * shape.depth * 0.55,
    -size * 0.44 - tailLen * 0.82, bend - size * shape.depth * 0.18);
  ctx.quadraticCurveTo(-size * 0.52, bend, -size * 0.44 - tailLen * 0.82, bend + size * shape.depth * 0.18);
  ctx.quadraticCurveTo(-size * 0.44 - tailLen, bend + size * shape.depth * 0.55, -size * 0.44, bend * 0.8);
  ctx.fill();

  // Dorsal fin along the back.
  ctx.beginPath();
  ctx.moveTo(size * 0.18, -size * shape.depth * 0.42);
  ctx.quadraticCurveTo(-size * 0.08, -size * shape.depth * 0.78, -size * 0.34, -size * shape.depth * 0.34);
  ctx.quadraticCurveTo(-size * 0.05, -size * shape.depth * 0.30, size * 0.18, -size * shape.depth * 0.42);
  ctx.fill();

  // Body with a dusk gradient: dark back, pale belly.
  const grad = ctx.createLinearGradient(0, -size * shape.depth / 2, 0, size * shape.depth / 2);
  grad.addColorStop(0, fish.body);
  grad.addColorStop(0.62, fish.body);
  grad.addColorStop(1, fish.belly);
  ctx.fillStyle = grad;
  bodyPath(ctx, size, shape.depth, shape.snout, bend);
  ctx.fill();

  // Markings, clipped to the body so they never spill into the water.
  ctx.save();
  bodyPath(ctx, size, shape.depth, shape.snout, bend);
  ctx.clip();
  if (fish.stripes) {
    ctx.fillStyle = 'rgba(60,30,20,0.35)';
    for (let i = 0; i < fish.stripes; i++) {
      const sx = size * 0.28 - i * size * 0.17;
      ctx.beginPath();
      ctx.ellipse(sx, 0, size * 0.045, size * shape.depth * 0.55, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fish.spots) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let i = 0; i < 16; i++) {
      const sx = size * 0.36 - (i % 6) * size * 0.14;
      const sy = ((i * 37) % 10 - 5) * size * shape.depth * 0.07;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fish.patches) {
    ctx.fillStyle = fish.patches;
    ctx.beginPath();
    ctx.ellipse(size * 0.12, -size * 0.08, size * 0.17, size * 0.13, 0.4, 0, Math.PI * 2);
    ctx.ellipse(-size * 0.24, size * 0.06, size * 0.13, size * 0.10, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (fish.scutes) {
    ctx.strokeStyle = 'rgba(240,240,230,0.55)';
    ctx.lineWidth = Math.max(1, size * 0.012);
    for (let i = 0; i < 7; i++) {
      const sx = size * 0.34 - i * size * 0.12;
      ctx.beginPath();
      ctx.moveTo(sx, -size * shape.depth * 0.30);
      ctx.lineTo(sx - size * 0.04, 0);
      ctx.lineTo(sx, size * shape.depth * 0.30);
      ctx.stroke();
    }
  }
  // Gill curve and a soft sheen along the flank.
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = Math.max(1, size * 0.014);
  ctx.beginPath();
  ctx.arc(size * 0.30, 0, size * shape.depth * 0.34, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -size * shape.depth * 0.22, size * 0.36, size * shape.depth * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pectoral fin, eye, mouth.
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.ellipse(size * 0.16, size * shape.depth * 0.22, size * 0.11, size * 0.045, 0.7 + Math.sin(wiggle) * 0.2, 0, Math.PI * 2);
  ctx.fill();
  const eyeX = size * 0.37;
  const eyeY = -size * shape.depth * 0.14;
  const eyeR = Math.min(9, Math.max(2.6, size * 0.038));
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14202b';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.3, eyeY, eyeR * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,32,43,0.65)';
  ctx.lineWidth = Math.max(1, size * 0.012);
  ctx.beginPath();
  ctx.arc(size * 0.46, size * 0.02, size * 0.05, 0.4, 2.2);
  ctx.stroke();

  if (fish.whiskers) {
    ctx.strokeStyle = fish.belly;
    ctx.lineWidth = Math.max(1, size * 0.012);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(size * 0.47, side * size * 0.03);
      ctx.quadraticCurveTo(size * 0.62, side * size * 0.10, size * 0.58, side * size * 0.24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(size * 0.45, side * size * 0.06);
      ctx.quadraticCurveTo(size * 0.56, side * size * 0.20, size * 0.46, side * size * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A free-swimming shadow: the same silhouette, dark and translucent, so the
// player can read what is circling the bobber without being told its name.
export function drawFishShadow(ctx, fish, x, y, size, flip, wiggle) {
  const ghost = { ...fish, body: '#0b2531', belly: '#0b2531', fin: '#0b2531',
    stripes: 0, spots: false, patches: null, scutes: false, whiskers: false, glow: false };
  drawFish(ctx, ghost, x, y, size, 0, flip, wiggle, 0.42);
}
