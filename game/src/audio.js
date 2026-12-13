// audio.js — every sound is synthesised with WebAudio: no files, no network.
// A cast whooshes, a bobber ticks on a nibble, the bite chimes, the reel
// clicks under strain, and a landed fish gets a small harbour-bell arpeggio.
// The context is created on the first user gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startAmbience();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  amp.gain.setValueAtTime(gain || 0.15, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp).connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(dur, filterFreq, gain, sweepTo) {
  if (!ctx || muted) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.9;
  const now = ctx.currentTime;
  filter.frequency.setValueAtTime(filterFreq, now);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(master);
  src.start(now);
}

// A slow wash of filtered noise under everything: water against the pier.
function startAmbience() {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const amp = ctx.createGain();
  amp.gain.value = 0.05;
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.09;
  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.02;
  swell.connect(swellGain).connect(amp.gain);
  src.connect(filter).connect(amp).connect(master);
  src.start();
  swell.start();
}

export const sfx = {
  castCharge() { tone(180, 0.25, 'sine', 0.04, 320); },
  cast() { noiseBurst(0.35, 900, 0.12, 2400); },
  splash(big) {
    noiseBurst(big ? 0.5 : 0.28, 700, big ? 0.3 : 0.16, 180);
    tone(big ? 140 : 220, 0.18, 'sine', 0.08, 70);
  },
  nibble() { tone(880, 0.07, 'triangle', 0.07); },
  bite() {
    tone(1175, 0.16, 'triangle', 0.16);
    setTimeout(() => tone(1568, 0.22, 'triangle', 0.16), 90);
  },
  hook(perfect) {
    noiseBurst(0.2, 1600, 0.18, 500);
    if (perfect) tone(2093, 0.3, 'sine', 0.14);
  },
  reelClick(strain) { tone(240 + strain * 500, 0.03, 'square', 0.025); },
  lineStrain() { tone(96, 0.4, 'sawtooth', 0.05, 130); },
  snap() {
    noiseBurst(0.16, 3200, 0.25, 300);
    tone(320, 0.4, 'sine', 0.1, 80);
  },
  escape() { tone(520, 0.35, 'sine', 0.1, 240); },
  coin() {
    tone(1568, 0.1, 'square', 0.05);
    setTimeout(() => tone(2093, 0.18, 'square', 0.05), 70);
  },
  catchJingle(rarity) {
    const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] || 523;
    [1, 1.25, 1.5, 2].forEach((step, i) => {
      setTimeout(() => tone(base * step, 0.42, 'triangle', 0.13), i * 110);
    });
    if (rarity === 'legendary' || rarity === 'epic') {
      setTimeout(() => tone(base * 2.5, 0.7, 'sine', 0.12), 480);
    }
  },
  buy() { sfx.coin(); },
  deny() { tone(196, 0.2, 'square', 0.06, 147); },
  errand() {
    [659, 880, 1319].forEach((freq, i) => setTimeout(() => tone(freq, 0.35, 'triangle', 0.11), i * 120));
  },
};
