// main.js — The Gloaming Creel: one evening on the pier at Gloamwater.
// Aim the cast into a zone, read the bobber through false nibbles, strike
// on the real bite, then play the fish against line tension until it tires.
// Sell the creel, buy better bait and rods, chase the harbour errand, and
// be home before the stars finish coming out.

import {
  SPECIES, BAITS, RODS, ERRANDS, PHASES, RARITY_COLOUR,
  zoneAt, rollSpecies, rollWeight, fishValue,
} from './species.js';
import { LAYOUT, drawSky, drawWater, drawReeds, drawFireflies, drawPierAndAngler } from './scenery.js';
import { drawFish, drawFishShadow } from './fishart.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';
import {
  INK, INK_DIM, GOLD, panel, label, coinIcon, meter, chip, button, inside,
  roundRect, Floaters, WaterFx,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = LAYOUT.width;
const H = LAYOUT.height;
const WATER_Y = LAYOUT.waterY;

// A tiny seeded random so screenshot staging is reproducible; live play
// reseeds from the clock, so no two evenings fish the same.
let seed = (Date.now() % 2147483647) || 12345;
function rand() {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
}
function randRange(lo, hi) {
  return lo + rand() * (hi - lo);
}

const game = {
  state: 'aim', // aim | charging | casting | waiting | fight | caught | evening-over
  panel: null, // null | 'market'  (creel log + shop share one harbour board)
  time: 0,
  evening: 0.04, // 0..1 across golden hour -> dusk -> first stars
  coins: 30,
  creel: [],
  log: {}, // speciesId -> { count, bestKg }
  totalCaught: 0,
  totalEarned: 0,
  streak: 0,
  bestStreak: 0,
  baitId: 'worm',
  ownedBaits: new Set(['worm']),
  rodIndex: 0,
  ownedRods: new Set([0]),
  errandIndex: 0,
  errandProgress: 0,
  errandsDone: 0,
  power: 0,
  powerDir: 1,
  castFrom: null,
  bobber: null,
  hooked: null,
  catchCard: null,
  message: 'Hold SPACE or the mouse to charge your cast. Release to let it fly.',
  messageAge: 0,
  shake: 0,
  buttons: [],
};

const floaters = new Floaters();
const fx = new WaterFx();
let held = false;
let mouseX = W * 0.62;
let mouseY = H * 0.5;

function phaseIndex() {
  return Math.min(2, Math.floor(game.evening * 3));
}
function phaseFloat() {
  return Math.min(2, game.evening * 2.15);
}
function darkness() {
  return phaseFloat() / 2;
}
function rod() {
  return RODS[game.rodIndex];
}
function bait() {
  return BAITS.find((b) => b.id === game.baitId);
}
function creelValue() {
  return game.creel.reduce((sum, entry) => sum + entry.value, 0);
}
function say(text) {
  game.message = text;
  game.messageAge = 0;
}

// ---------------------------------------------------------------- casting
function landingX(power) {
  return 372 + power * 852 * rod().reach;
}

function startCharge() {
  if (game.state !== 'aim' || game.panel) return;
  ensureAudio();
  game.state = 'charging';
  game.power = 0;
  game.powerDir = 1;
  sfx.castCharge();
}

function releaseCast(rodTip) {
  if (game.state !== 'charging') return;
  const targetX = Math.min(1246, landingX(game.power));
  game.bobber = {
    x: rodTip.x, y: rodTip.y,
    fromX: rodTip.x, fromY: rodTip.y,
    targetX, targetY: WATER_Y + 26,
    flight: 0,
  };
  game.state = 'casting';
  sfx.cast();
  say('Away it goes…');
}

function landBobber() {
  const b = game.bobber;
  b.x = b.targetX;
  b.y = b.targetY;
  const zone = zoneAt(b.x / W);
  const fish = rollSpecies(zone.id, phaseIndex(), game.baitId, rand);
  const favourite = fish.bait === game.baitId;
  game.hooked = {
    fish,
    zone,
    stage: 'approach',
    timer: randRange(1.6, 3.4) * (favourite ? 0.55 : 1),
    nibblesLeft: fish.shy + (rand() < 0.5 ? 1 : 0),
    dip: 0,
    shadowX: b.x + (rand() < 0.5 ? -1 : 1) * randRange(180, 300),
    shadowDir: 1,
    biteWindow: 0,
    biteTotal: Math.max(0.42, 0.78 - fish.fight * 0.3),
  };
  game.hooked.shadowDir = game.hooked.shadowX < b.x ? 1 : -1;
  game.state = 'waiting';
  fx.splash(b.x, b.y, 16, 0.8);
  sfx.splash(false);
  say(`Down in the ${zone.name}. Watch the bobber — nibbles lie, the plunge does not.`);
}

// ---------------------------------------------------------------- waiting
function updateWaiting(dt) {
  const h = game.hooked;
  const b = game.bobber;
  h.dip = Math.max(0, h.dip - dt * 3.2);
  // The shadow circles in, closer with every nibble.
  const orbit = 46 + h.nibblesLeft * 26;
  const wantX = b.x + Math.sin(game.time * 0.55) * orbit;
  h.shadowX += (wantX - h.shadowX) * Math.min(1, dt * 1.4);
  h.shadowDir = Math.cos(game.time * 0.55) >= 0 ? 1 : -1;
  if (rand() < dt * 0.5) fx.ripple(b.x + randRange(-30, 30), b.y + randRange(-4, 8), false);

  h.timer -= dt;
  if (h.stage === 'approach' && h.timer <= 0) {
    if (h.nibblesLeft > 0) {
      h.nibblesLeft -= 1;
      h.dip = 0.45;
      h.timer = randRange(0.9, 2.1);
      fx.ripple(b.x, b.y, false);
      sfx.nibble();
      say('A nibble… not yet. Let it commit.');
    } else {
      h.stage = 'bite';
      h.biteWindow = h.biteTotal;
      h.dip = 1;
      fx.splash(b.x, b.y, 20, 1);
      sfx.bite();
      say('IT PLUNGES — strike now!');
    }
  } else if (h.stage === 'bite') {
    h.biteWindow -= dt;
    h.dip = 1;
    if (h.biteWindow <= 0) {
      game.streak = 0;
      floaters.add('Too late — it spat the hook', b.x, b.y - 70, '#fca5a5', 24);
      sfx.escape();
      endCast('Gone. The water closes over the lesson.');
    }
  }
}

function strike() {
  const h = game.hooked;
  if (!h) return;
  if (h.stage === 'bite') {
    const used = h.biteTotal - h.biteWindow;
    const perfect = used < 0.24;
    beginFight(perfect);
  } else {
    // Struck at a nibble: the fish usually bolts, sometimes stays curious.
    if (rand() < 0.62) {
      game.streak = 0;
      floaters.add('Struck at a nibble!', game.bobber.x, game.bobber.y - 70, '#fca5a5', 24);
      sfx.splash(true);
      endCast('You pulled the bait from its lips. Read the bobber longer.');
    } else {
      h.nibblesLeft = Math.max(0, h.nibblesLeft - 1);
      h.timer = randRange(0.5, 1.1);
      say('It flinched but stayed. Patience…');
    }
  }
}

function endCast(text) {
  game.state = 'aim';
  game.bobber = null;
  game.hooked = null;
  say(text);
}

// ------------------------------------------------------------------ fight
function beginFight(perfect) {
  const h = game.hooked;
  const kg = rollWeight(h.fish, rand);
  game.hooked = {
    ...h,
    kg,
    perfect,
    dist: 1,
    tension: 0.34,
    stamina: 0.45 + h.fish.fight * 0.85 + kg / 26,
    mood: 'run',
    moodTimer: randRange(0.8, 1.6),
    strainTime: 0,
    slackTime: 0,
    leap: 0,
    fishX: game.bobber.x,
    fishY: WATER_Y + 74,
  };
  game.state = 'fight';
  if (perfect) {
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    floaters.add(`PERFECT HOOK!  streak ×${game.streak}`, game.bobber.x, WATER_Y - 66, GOLD, 30);
  } else {
    game.streak = 0;
    floaters.add('Hooked!', game.bobber.x, WATER_Y - 66, '#a7f3d0', 28);
  }
  fx.splash(game.bobber.x, game.bobber.y, 26, 1.15);
  sfx.hook(perfect);
  say('Hold to reel. Ease off when the line sings — red tension snaps it.');
}

function updateFight(dt) {
  const h = game.hooked;
  const fish = h.fish;
  h.moodTimer -= dt;
  if (h.moodTimer <= 0) {
    const tired = h.stamina < 0.25;
    const roll = rand();
    h.mood = tired ? 'tired' : roll < 0.42 ? 'run' : roll < 0.72 ? 'dive' : roll < 0.88 ? 'rest' : 'leap';
    h.moodTimer = h.mood === 'leap' ? 0.62 : randRange(0.8, 1.9);
    if (h.mood === 'leap') {
      h.leap = 1;
      fx.splash(h.fishX, WATER_Y + 30, 22, 1.1);
      sfx.splash(true);
    }
  }
  const surge = h.mood === 'run' || h.mood === 'leap' ? 1 : h.mood === 'dive' ? 0.72 : 0.3;
  const limit = Math.min(0.98, 0.78 * rod().line);
  h.limit = limit;

  if (held) {
    h.tension += dt * (0.42 + fish.fight * 0.55) * (0.55 + surge * 0.75);
    const windRate = 0.085 * rod().reel * (h.tension > limit ? 0.3 : 1) * (h.mood === 'tired' ? 1.5 : 1);
    h.dist -= windRate * dt * (surge > 0.9 && h.stamina > 0.4 ? 0.45 : 1);
    if (rand() < dt * 9) sfx.reelClick(h.tension);
  } else {
    h.tension -= dt * 1.15;
    h.dist += dt * (surge > 0.9 ? 0.045 : 0.010) * (h.stamina > 0.3 ? 1 : 0.3);
  }
  h.tension = Math.max(0, Math.min(1.15, h.tension));
  h.dist = Math.max(0, Math.min(1.12, h.dist));

  // Playing a fish well — tension held in the green — is what tires it.
  if (h.tension > 0.32 && h.tension <= limit) {
    h.stamina -= dt * (0.10 + h.tension * 0.10);
  } else if (h.tension <= 0.32) {
    h.stamina -= dt * 0.025;
  }
  h.stamina = Math.max(0, h.stamina);

  if (h.tension > limit) {
    h.strainTime += dt;
    if (rand() < dt * 3) sfx.lineStrain();
    game.shake = Math.min(5, game.shake + dt * 9);
    if (h.strainTime > 0.75) {
      game.streak = 0;
      floaters.add('THE LINE SNAPPED!', h.fishX, WATER_Y - 80, '#fca5a5', 32);
      sfx.snap();
      game.shake = 7;
      endCast('Snap. Ease off when the meter reddens — the fish will tire.');
      return;
    }
  } else {
    h.strainTime = Math.max(0, h.strainTime - dt * 1.6);
  }
  if (h.tension < 0.07 && surge > 0.9 && h.stamina > 0.35) {
    h.slackTime += dt;
    if (h.slackTime > 1.1) {
      game.streak = 0;
      floaters.add('It shook the hook!', h.fishX, WATER_Y - 80, '#fca5a5', 30);
      sfx.escape();
      endCast('Slack line, free fish. Keep gentle pressure on.');
      return;
    }
  } else {
    h.slackTime = 0;
  }

  // Where the fish is: dist maps bobber -> pier, mood sets its depth.
  const homeX = LAYOUT.pierEnd + 96;
  h.fishX = homeX + (game.bobber.x - homeX) * h.dist + Math.sin(game.time * 2.2) * 9 * surge;
  const depth = h.mood === 'dive' ? 168 : h.mood === 'tired' ? 52 : 96;
  h.leap = Math.max(0, h.leap - dt * 1.55);
  const leapArc = h.leap > 0 ? Math.sin((1 - h.leap) * Math.PI) : 0;
  h.fishY = WATER_Y + depth - leapArc * 178;
  if (h.leap > 0 && h.leap < dt * 1.7) fx.splash(h.fishX, WATER_Y + 30, 24, 1.2);
  if (rand() < dt * 2.2) fx.ripple(h.fishX, WATER_Y + 30, surge > 0.9);

  if (h.dist <= 0.015) landFish();
}

function landFish() {
  const h = game.hooked;
  const streakBonus = h.perfect ? 1 + Math.min(5, game.streak) * 0.1 : 1;
  const value = Math.round(fishValue(h.fish, h.kg) * streakBonus);
  const entry = { fish: h.fish, kg: h.kg, value, perfect: h.perfect, phase: PHASES[phaseIndex()].name };
  game.creel.push(entry);
  game.totalCaught += 1;
  const record = game.log[h.fish.id] || { count: 0, bestKg: 0 };
  record.count += 1;
  record.bestKg = Math.max(record.bestKg, h.kg);
  game.log[h.fish.id] = record;
  game.catchCard = { ...entry, age: 0, isNew: record.count === 1 };
  game.state = 'caught';
  game.evening = Math.min(1, game.evening + 0.012);
  fx.splash(LAYOUT.pierEnd + 60, WATER_Y + 34, 34, 1.3);
  sfx.catchJingle(h.fish.rarity);
  checkErrand(entry);
  say('Into the creel. Press SPACE to cast again, or open the harbour board (B).');
}

function checkErrand(entry) {
  const errand = ERRANDS[game.errandIndex % ERRANDS.length];
  let gained = 0;
  if (errand.kind === 'count') gained = 1;
  if (errand.kind === 'weight' && entry.kg >= errand.need) gained = errand.need;
  if (errand.kind === 'rare' && ['rare', 'epic', 'legendary'].includes(entry.fish.rarity)) gained = 1;
  if (errand.kind === 'coins') gained = entry.value;
  game.errandProgress += gained;
  if (game.errandProgress >= errand.need) {
    game.coins += errand.pay;
    game.totalEarned += errand.pay;
    game.errandsDone += 1;
    floaters.add(`Errand done! +${errand.pay}c`, W / 2, 150, GOLD, 30);
    sfx.errand();
    game.errandIndex += 1;
    game.errandProgress = 0;
  }
}

// ------------------------------------------------------------------ market
function sellCreel() {
  if (!game.creel.length) return;
  const sum = creelValue();
  game.coins += sum;
  game.totalEarned += sum;
  game.creel = [];
  floaters.add(`Creel sold  +${sum}c`, W / 2, 150, GOLD, 30);
  sfx.coin();
  say('The market scales sing. Coins in pocket, creel empty, evening young.');
}

function buyBait(id) {
  const item = BAITS.find((b) => b.id === id);
  if (game.ownedBaits.has(id)) {
    game.baitId = id;
    return;
  }
  if (game.coins < item.cost) {
    sfx.deny();
    say(`${item.name} costs ${item.cost}c — the creel has not earned it yet.`);
    return;
  }
  game.coins -= item.cost;
  game.ownedBaits.add(id);
  game.baitId = id;
  sfx.buy();
  say(`${item.name} tied on. ${item.blurb}`);
}

function buyRod(index) {
  const item = RODS[index];
  if (game.ownedRods.has(index)) {
    game.rodIndex = index;
    return;
  }
  if (game.coins < item.cost) {
    sfx.deny();
    say(`${item.name} costs ${item.cost}c. A few more fish, perhaps a bigger one.`);
    return;
  }
  game.coins -= item.cost;
  game.ownedRods.add(index);
  game.rodIndex = index;
  sfx.buy();
  say(`${item.name} in hand. ${item.blurb}`);
}

function newEvening() {
  game.evening = 0.04;
  game.state = 'aim';
  game.creel = [];
  game.streak = 0;
  say('A new evening. The lanterns are lit and the water is listening.');
}

// ------------------------------------------------------------------- input
function press() {
  ensureAudio();
  if (game.panel) return;
  if (game.state === 'aim') startCharge();
  else if (game.state === 'waiting') strike();
  else if (game.state === 'caught') {
    game.state = 'aim';
    game.bobber = null;
    game.hooked = null;
    say('Hold SPACE or the mouse to charge your cast.');
  } else if (game.state === 'evening-over') newEvening();
}

function release(rodTip) {
  if (game.state === 'charging') releaseCast(rodTip);
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    held = true;
    press();
  } else if (key >= '1' && key <= '4') {
    const item = BAITS[Number(key) - 1];
    if (item) buyBait(item.id);
  } else if (key === 'b' || key === 'l' || key === 'tab') {
    event.preventDefault();
    ensureAudio();
    game.panel = game.panel ? null : 'market';
  } else if (key === 'escape') {
    game.panel = null;
  } else if (key === 'm') {
    ensureAudio();
    say(toggleMute() ? 'Sound off. The water keeps its own counsel.' : 'Sound on.');
  } else if (key === 's' && game.panel) {
    sellCreel();
  }
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    held = false;
    release(lastRodTip);
  }
});

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}
canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(event);
  mouseX = point.x;
  mouseY = point.y;
});
canvas.addEventListener('mousedown', (event) => {
  const point = canvasPoint(event);
  ensureAudio();
  for (const btn of game.buttons) {
    if (inside(btn, point.x, point.y)) {
      btn.action();
      return;
    }
  }
  held = true;
  press();
});
window.addEventListener('mouseup', () => {
  if (held) release(lastRodTip);
  held = false;
});

// ------------------------------------------------------------------ update
let lastRodTip = { x: 430, y: 300 };

function update(dt) {
  game.time += dt;
  game.messageAge += dt;
  game.shake = Math.max(0, game.shake - dt * 14);
  floaters.update(dt);
  fx.update(dt);

  if (!game.panel && game.state !== 'evening-over') {
    game.evening = Math.min(1, game.evening + dt / 420);
    if (game.evening >= 1 && game.state === 'aim') {
      game.state = 'evening-over';
      say('The stars are out and the pier lamps dim. Press SPACE for tomorrow evening.');
    }
  }

  if (game.state === 'charging') {
    game.power += game.powerDir * dt * 0.85;
    if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  } else if (game.state === 'casting') {
    const b = game.bobber;
    b.flight += dt * 1.15;
    const t = Math.min(1, b.flight);
    b.x = b.fromX + (b.targetX - b.fromX) * t;
    b.y = b.fromY + (b.targetY - b.fromY) * t - Math.sin(t * Math.PI) * 150;
    if (t >= 1) landBobber();
  } else if (game.state === 'waiting' && !game.panel) {
    updateWaiting(dt);
  } else if (game.state === 'fight' && !game.panel) {
    updateFight(dt);
  } else if (game.state === 'caught' && game.catchCard) {
    game.catchCard.age += dt;
  }
}

// -------------------------------------------------------------------- draw
function drawLine(rodTip) {
  const b = game.bobber;
  if (!b) return;
  const h = game.hooked;
  const endX = game.state === 'fight' && h ? h.fishX : b.x;
  const endY = game.state === 'fight' && h ? h.fishY : b.y - (h ? h.dip * 13 : 0);
  const tension = game.state === 'fight' && h ? h.tension : 0.15;
  const sag = Math.max(2, 46 * (1 - tension));
  ctx.strokeStyle = tension > 0.85 ? 'rgba(252,165,165,0.95)' : 'rgba(240,246,250,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo((rodTip.x + endX) / 2, Math.max(rodTip.y, endY) + sag, endX, endY);
  ctx.stroke();
}

function drawBobber() {
  const b = game.bobber;
  if (!b || game.state === 'fight') return;
  const dip = game.hooked ? game.hooked.dip * 13 : 0;
  const bob = Math.sin(game.time * 2.1) * 2.2;
  const y = b.y + bob + dip;
  if (game.state === 'waiting') {
    ctx.strokeStyle = 'rgba(205,238,248,0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 3, 20 + Math.sin(game.time * 2.4) * 4, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(b.x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(b.x, y, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,32,43,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(b.x, y, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(b.x, y - 7);
  ctx.lineTo(b.x, y - 19 - dip * 0.4);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(b.x, y - 21 - dip * 0.4, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // The bite reads in the frame: a plunging bobber, a ring, and a shout.
  if (game.hooked && game.hooked.stage === 'bite') {
    const frac = game.hooked.biteWindow / game.hooked.biteTotal;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x, y - 8, 30, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(10,20,32,0.9)';
    ctx.strokeText('!', b.x, y - 58);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('!', b.x, y - 58);
  }
}

function drawWaitingFish() {
  const h = game.hooked;
  if (!h || game.state !== 'waiting') return;
  const size = 54 + h.fish.fight * 130;
  drawFishShadow(ctx, h.fish, h.shadowX, WATER_Y + 66 + Math.sin(game.time * 1.3) * 8,
    size, h.shadowDir < 0, game.time * 6);
}

function drawFightFish() {
  const h = game.hooked;
  if (!h || game.state !== 'fight') return;
  const size = 84 + h.fish.fight * 170 + h.kg * 2.2;
  const leaping = h.leap > 0;
  const angle = leaping ? Math.cos((1 - h.leap) * Math.PI) * -0.65 : Math.sin(game.time * 3) * 0.08;
  drawFish(ctx, h.fish, h.fishX, h.fishY, size, angle, true, game.time * (leaping ? 16 : 9));
}

function drawHud() {
  game.buttons = [];
  // Top harbour sign: coins, creel, evening phase, errand.
  panel(ctx, 14, 12, 548, 54, 13);
  coinIcon(ctx, 42, 39, 13);
  label(ctx, `${game.coins}c`, 62, 40, 23, GOLD, 'left', 700);
  label(ctx, `Creel ${game.creel.length} fish · ${creelValue()}c`, 168, 40, 19, INK, 'left', 600);
  if (game.streak > 1) label(ctx, `streak ×${game.streak}`, 420, 40, 18, '#fca5a5', 'left', 700);

  panel(ctx, 718, 12, 548, 54, 13);
  label(ctx, PHASES[phaseIndex()].name, 738, 31, 19, INK, 'left', 700);
  meter(ctx, 738, 46, 210, 10, game.evening, GOLD, undefined, undefined);
  const errand = ERRANDS[game.errandIndex % ERRANDS.length];
  label(ctx, `Errand: ${errand.text}`, 968, 31, 16.5, INK, 'left', 600);
  label(ctx, `${Math.min(game.errandProgress, errand.need)}/${errand.need} · pays ${errand.pay}c`,
    968, 51, 15, INK_DIM, 'left', 600);

  label(ctx, 'THE GLOAMING CREEL', 24, 92, 25, 'rgba(244,234,216,0.92)', 'left', 700);
  label(ctx, 'one evening · twelve species · read the bobber', 25, 114, 14.5, INK_DIM, 'left', 600);

  // Bottom: bait chips, rod, and the harbour-board button.
  BAITS.forEach((item, i) => {
    const x = 318 + i * 150;
    const owned = game.ownedBaits.has(item.id);
    const text = owned ? `${item.key} ${item.name}` : `${item.name} ${item.cost}c`;
    chip(ctx, x, H - 52, 142, 38, text, game.baitId === item.id, !owned);
    game.buttons.push({ x, y: H - 52, w: 142, h: 38, action: () => buyBait(item.id) });
  });
  chip(ctx, 14, H - 52, 292, 38, `${rod().name} · B: creel & market`, false, false);
  game.buttons.push({
    x: 14, y: H - 52, w: 292, h: 38,
    action: () => { game.panel = game.panel ? null : 'market'; },
  });

  if (game.message) {
    const alpha = game.messageAge > 7 ? Math.max(0, 1 - (game.messageAge - 7)) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    panel(ctx, W / 2 - 430, H - 104, 860, 40, 12);
    label(ctx, game.message, W / 2, H - 83, 17.5, INK, 'center', 600);
    ctx.restore();
  }
  if (isMuted()) label(ctx, 'muted (M)', W - 18, 86, 14, INK_DIM, 'right', 600);
}

function drawPowerBar() {
  if (game.state !== 'charging' && game.state !== 'aim') return;
  const x = 1010;
  const y = 150;
  const w = 238;
  const h = 22;
  label(ctx, game.state === 'charging' ? 'CAST POWER — release!' : 'hold to charge a cast',
    x + w / 2, y - 18, 15, INK, 'center', 700);
  // Zone bands behind the fill, so power is a choice of water, not a guess.
  const bands = [
    { to: 0.34, colour: 'rgba(125,211,252,0.5)', name: 'shallows' },
    { to: 0.68, colour: 'rgba(110,231,183,0.5)', name: 'reeds' },
    { to: 1.0, colour: 'rgba(196,181,253,0.55)', name: 'channel' },
  ];
  roundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = 'rgba(8,16,26,0.72)';
  ctx.fill();
  let from = 0;
  for (const band of bands) {
    ctx.fillStyle = band.colour;
    ctx.fillRect(x + from * w, y + 3, (band.to - from) * w, h - 6);
    label(ctx, band.name, x + ((from + band.to) / 2) * w, y + h + 14, 12.5, INK_DIM, 'center', 600);
    from = band.to;
  }
  if (game.state === 'charging') {
    const px = x + game.power * w;
    ctx.fillStyle = '#fff7e6';
    ctx.fillRect(px - 2.5, y - 5, 5, h + 10);
    const targetX = Math.min(1246, landingX(game.power));
    ctx.strokeStyle = 'rgba(255,247,230,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(targetX, WATER_Y + 28, 26, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    label(ctx, zoneAt(targetX / W).name, targetX, WATER_Y + 2, 15, '#fff7e6', 'center', 700);
  }
}

function drawFightHud() {
  const h = game.hooked;
  if (!h || game.state !== 'fight') return;
  const x = W / 2 - 270;
  const y = 86;
  panel(ctx, x - 18, y - 34, 576, 108, 14);
  label(ctx, `${h.fish.name} — ${h.kg.toFixed(2)} kg`, W / 2, y - 12, 21,
    RARITY_COLOUR[h.fish.rarity], 'center', 700);
  label(ctx, 'LINE TENSION', x, y + 16, 13, INK_DIM, 'left', 700);
  const danger = h.tension > (h.limit || 0.8);
  meter(ctx, x + 118, y + 7, 404, 18, h.tension / 1.15,
    danger ? '#ef4444' : h.tension > 0.32 ? '#6ee7b7' : '#7dd3fc',
    0.32 / 1.15, (h.limit || 0.8) / 1.15);
  label(ctx, 'DISTANCE', x, y + 44, 13, INK_DIM, 'left', 700);
  meter(ctx, x + 118, y + 35, 404, 14, h.dist, '#e8c96a', undefined, undefined);
  const moodText = {
    run: 'It runs! Ease off or the line snaps.',
    dive: 'It dives for the deep water.',
    rest: 'It rests — reel now, steady and sure.',
    leap: 'It leaps! Keep the line taut, not tight.',
    tired: 'It is tiring. Bring it home.',
  }[h.mood];
  label(ctx, held ? 'Reeling…' : moodText, W / 2, y + 66, 16, danger ? '#fca5a5' : INK, 'center', 600);
}

function drawCatchCard() {
  const card = game.catchCard;
  if (!card || game.state !== 'caught') return;
  const rise = Math.min(1, card.age * 2.4);
  const cx = W / 2;
  const cy = 318 - (1 - rise) * 46;
  ctx.save();
  ctx.globalAlpha = rise;
  panel(ctx, cx - 300, cy - 168, 600, 336, 20);
  label(ctx, card.isNew ? 'NEW SPECIES FOR THE LOG!' : 'CAUGHT!', cx, cy - 132, 21, GOLD, 'center', 700);
  const size = 200 + card.fish.fight * 150;
  drawFish(ctx, card.fish, cx, cy - 48, size, Math.sin(game.time * 2) * 0.05, false, game.time * 7);
  label(ctx, card.fish.name, cx, cy + 44, 34, RARITY_COLOUR[card.fish.rarity], 'center', 700);
  label(ctx, `${card.fish.rarity} · ${card.kg.toFixed(2)} kg · caught at ${card.phase.toLowerCase()}`,
    cx, cy + 78, 18, INK, 'center', 600);
  coinIcon(ctx, cx - 128, cy + 112, 12);
  label(ctx, `worth ${card.value}c${card.perfect ? '  (perfect hook bonus)' : ''}`,
    cx + 14, cy + 113, 20, GOLD, 'center', 700);
  label(ctx, `Creel: ${game.creel.length} fish worth ${creelValue()}c — SPACE to cast again, B to sell & shop`,
    cx, cy + 146, 15.5, INK_DIM, 'center', 600);
  ctx.restore();
}

function drawMarketPanel() {
  if (!game.panel) return;
  ctx.fillStyle = 'rgba(6,12,20,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 92;
  const y = 76;
  const w = W - 184;
  const h = H - 152;
  panel(ctx, x, y, w, h, 18);
  label(ctx, 'THE HARBOUR BOARD — creel log & market', x + 30, y + 36, 25, GOLD, 'left', 700);
  coinIcon(ctx, x + w - 196, y + 36, 13);
  label(ctx, `${game.coins}c`, x + w - 174, y + 37, 23, GOLD, 'left', 700);
  label(ctx, 'B / Esc to return to the pier', x + w - 30, y + 66, 14, INK_DIM, 'right', 600);

  // Left: the species log. Undiscovered fish are silhouettes and rumours.
  label(ctx, `Species log — ${Object.keys(game.log).length} of ${SPECIES.length} found · ${game.totalCaught} fish landed`,
    x + 30, y + 78, 17, INK, 'left', 700);
  SPECIES.forEach((fish, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = x + 108 + col * 196;
    const cy = y + 138 + row * 92;
    const record = game.log[fish.id];
    roundRect(ctx, cx - 92, cy - 42, 184, 84, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(244,234,216,0.16)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    const logSize = fish.shape === 'round' ? 72 : fish.shape === 'deep' ? 92 : 104;
    if (record) {
      drawFish(ctx, fish, cx, cy - 12, logSize, 0, false, 1.2);
      label(ctx, fish.name, cx, cy + 22, 13.5, RARITY_COLOUR[fish.rarity], 'center', 700);
      label(ctx, `×${record.count} · best ${record.bestKg.toFixed(2)} kg`, cx, cy + 37, 12, INK_DIM, 'center', 600);
    } else {
      const ghost = { ...fish, body: '#22344a', belly: '#22344a', fin: '#22344a', glow: false, spots: false, stripes: 0, patches: null, scutes: false, whiskers: false };
      drawFish(ctx, ghost, cx, cy - 12, logSize, 0, false, 1.2);
      label(ctx, '???', cx, cy + 22, 14, INK_DIM, 'center', 700);
      label(ctx, `${fish.rarity} · ${fish.zones.join(' / ')}`, cx, cy + 37, 11.5, INK_DIM, 'center', 600);
    }
  });

  // Right: tonight's creel, the sell button, bait and rods.
  const rx = x + 648;
  label(ctx, `Tonight's creel — ${game.creel.length} fish, ${creelValue()}c`, rx, y + 78, 17, INK, 'left', 700);
  const shown = game.creel.slice(-5);
  if (!shown.length) label(ctx, 'Empty. The water owes you nothing yet.', rx, y + 106, 14.5, INK_DIM, 'left', 600);
  shown.forEach((entry, i) => {
    label(ctx, `${entry.fish.name} · ${entry.kg.toFixed(2)} kg`, rx, y + 106 + i * 24, 14.5,
      RARITY_COLOUR[entry.fish.rarity], 'left', 600);
    label(ctx, `${entry.value}c`, rx + 330, y + 106 + i * 24, 14.5, GOLD, 'right', 700);
  });
  const sellBtn = button(ctx, rx, y + 232, 330, 42,
    game.creel.length ? `Sell the creel for ${creelValue()}c  (S)` : 'Creel is empty',
    game.creel.length > 0, true);
  game.buttons.push({ ...sellBtn, action: sellCreel });

  label(ctx, 'Bait — what you tie on decides who comes', rx, y + 304, 16, INK, 'left', 700);
  BAITS.forEach((item, i) => {
    const by = y + 326 + i * 46;
    const owned = game.ownedBaits.has(item.id);
    const text = owned
      ? `${game.baitId === item.id ? '●' : '○'} ${item.name}`
      : `${item.name} — ${item.cost}c`;
    const btn = button(ctx, rx, by, 330, 38, text, owned || game.coins >= item.cost, false);
    game.buttons.push({ ...btn, action: () => buyBait(item.id) });
  });
  // Rod rows sit along the foot of the board, under the species log:
  // reach, line strength and reel speed are what a better rod buys.
  RODS.forEach((item, i) => {
    const bx = x + 30 + i * 204;
    const by = y + h - 58;
    const owned = game.ownedRods.has(i);
    const text = owned
      ? `${game.rodIndex === i ? '●' : '○'} ${item.name}`
      : `${item.name} — ${item.cost}c`;
    const btn = button(ctx, bx, by, 196, 40, text, owned || game.coins >= item.cost, false);
    game.buttons.push({ ...btn, action: () => buyRod(i) });
  });
  label(ctx, `Errands done: ${game.errandsDone} · best perfect streak ×${game.bestStreak} · earned ${game.totalEarned}c all told`,
    x + 30, y + h - 84, 14.5, INK_DIM, 'left', 600);
}

function drawEveningOver() {
  if (game.state !== 'evening-over') return;
  ctx.fillStyle = 'rgba(6,12,20,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 196, 660, 320, 20);
  label(ctx, 'THE STARS ARE OUT', W / 2, 248, 34, GOLD, 'center', 700);
  label(ctx, `You landed ${game.totalCaught} fish and found ${Object.keys(game.log).length} of ${SPECIES.length} species.`,
    W / 2, 296, 19, INK, 'center', 600);
  label(ctx, `Creel holds ${game.creel.length} fish worth ${creelValue()}c · purse ${game.coins}c · errands done ${game.errandsDone}`,
    W / 2, 330, 17, INK, 'center', 600);
  label(ctx, 'Sell at the harbour board (B), then press SPACE', W / 2, 386, 18, INK, 'center', 600);
  label(ctx, 'for tomorrow evening — same pier, new light.', W / 2, 414, 18, INK, 'center', 600);
}

function draw() {
  ctx.save();
  if (game.shake > 0.2) {
    ctx.translate((rand() - 0.5) * game.shake, (rand() - 0.5) * game.shake);
  }
  drawSky(ctx, game.time, phaseFloat());
  drawWater(ctx, game.time, phaseFloat());
  drawReeds(ctx, game.time);
  drawWaitingFish();
  if (game.state === 'fight') drawFightFish();
  fx.draw(ctx);
  const rodBend = game.state === 'fight' && game.hooked
    ? Math.min(1, game.hooked.tension)
    : game.state === 'charging' ? game.power * 0.55 : 0.12;
  const pose = game.state === 'charging' ? game.power : game.state === 'casting' ? 0.4 : 0;
  lastRodTip = drawPierAndAngler(ctx, game.time, rodBend, pose, darkness());
  drawLine(lastRodTip);
  drawBobber();
  drawFireflies(ctx, game.time, darkness());
  ctx.restore();

  drawHud();
  drawPowerBar();
  drawFightHud();
  drawCatchCard();
  drawMarketPanel();
  drawEveningOver();
  floaters.draw(ctx);
}

// ------------------------------------------------------- screenshot staging
// ?shot=cover|bite|caught|market stages a real moment of the game with a
// fixed seed, so the entry's screenshots are honest renders of this code.
function stageShot(name) {
  seed = 987654321;
  game.evening = 0.62;
  game.coins = 486;
  game.streak = 3;
  game.bestStreak = 3;
  game.ownedBaits = new Set(['worm', 'fly', 'lure', 'glow']);
  game.baitId = 'glow';
  game.ownedRods = new Set([0, 1]);
  game.rodIndex = 1;
  const seedCreel = [
    ['perch', 0.72], ['trout', 1.44], ['koi', 2.1], ['pike', 2.86], ['bream', 1.62], ['eel', 0.94],
  ];
  for (const [id, kg] of seedCreel) {
    const fish = SPECIES.find((f) => f.id === id);
    game.creel.push({ fish, kg, value: fishValue(fish, kg), perfect: false, phase: 'Dusk' });
    game.log[id] = { count: 2, bestKg: kg };
    game.totalCaught += 2;
  }
  game.errandIndex = 2;
  game.errandProgress = 0;

  if (name === 'cover' || name === 'fight') {
    const fish = SPECIES.find((f) => f.id === 'moonfish');
    game.bobber = { x: 1010, y: WATER_Y + 26, targetX: 1010, targetY: WATER_Y + 26, flight: 1 };
    game.hooked = {
      fish, zone: zoneAt(0.79), stage: 'bite', kg: 3.42, perfect: true,
      dist: 0.52, tension: 0.62, limit: 0.95, stamina: 0.55,
      mood: 'leap', moodTimer: 9, strainTime: 0, slackTime: 0,
      leap: 0.55, fishX: 760, fishY: WATER_Y - 92, dip: 1,
      shadowX: 1010, shadowDir: -1, nibblesLeft: 0, timer: 9, biteWindow: 0.5, biteTotal: 0.6,
    };
    game.state = 'fight';
    held = true;
    fx.splash(760, WATER_Y + 30, 30, 1.25);
    fx.ripple(1010, WATER_Y + 28, true);
    say('It leaps! Keep the line taut, not tight.');
  } else if (name === 'bite') {
    const fish = SPECIES.find((f) => f.id === 'koi');
    game.evening = 0.45;
    game.bobber = { x: 620, y: WATER_Y + 26, targetX: 620, targetY: WATER_Y + 26, flight: 1 };
    game.hooked = {
      fish, zone: zoneAt(0.48), stage: 'bite', dip: 1, nibblesLeft: 0, timer: 9,
      shadowX: 566, shadowDir: 1, biteWindow: 0.46, biteTotal: 0.62,
    };
    game.state = 'waiting';
    fx.ripple(620, WATER_Y + 28, true);
    fx.ripple(566, WATER_Y + 34, false);
    say('IT PLUNGES — strike now!');
  } else if (name === 'caught') {
    const fish = SPECIES.find((f) => f.id === 'sturgeon');
    game.evening = 0.85;
    game.catchCard = { fish, kg: 11.84, value: 438, perfect: true, phase: 'First Stars', age: 1, isNew: true };
    game.state = 'caught';
    say('Into the creel. Press SPACE to cast again, or open the harbour board (B).');
  } else if (name === 'market') {
    for (const id of ['minnow', 'dace', 'catfish', 'moonfish']) {
      const fish = SPECIES.find((f) => f.id === id);
      game.log[id] = { count: 1, bestKg: fish.kg[1] * 0.6 };
    }
    game.state = 'aim';
    game.panel = 'market';
    say('The market scales sing.');
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

// -------------------------------------------------------------------- loop
let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!shot) update(dt);
  else {
    game.time += dt;
    floaters.update(dt);
    fx.update(dt);
    if (game.catchCard) game.catchCard.age += dt;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
