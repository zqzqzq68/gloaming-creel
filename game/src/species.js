// species.js — the twelve fish of Gloamwater, the baits that tempt them,
// the rods that hold them, and the errands the harbour board posts each dusk.
// Every number the rest of the game balances on lives here and nowhere else.

// Zones are stretches of water, left (the pier) to right (the deep channel).
// A cast lands in one zone; each species haunts the zones it likes.
export const ZONES = [
  { id: 'shallows', name: 'Lantern Shallows', from: 0.30, to: 0.52 },
  { id: 'reeds', name: 'Reed Beds', from: 0.52, to: 0.76 },
  { id: 'channel', name: 'Deep Channel', from: 0.76, to: 1.01 },
];

export function zoneAt(fraction) {
  for (const zone of ZONES) {
    if (fraction >= zone.from && fraction < zone.to) return zone;
  }
  return ZONES[ZONES.length - 1];
}

// phase: which part of the evening the fish feeds in.
//   0 golden hour, 1 dusk, 2 first stars. -1 means it feeds all evening.
// bait: the bait it cannot resist; other baits still work, just slower.
// fight: 0..1 how hard it pulls once hooked. shy: how many false nibbles
// it gives before the real bite, so reading the bobber matters.
export const SPECIES = [
  { id: 'minnow', name: 'Copper Minnow', rarity: 'common', zones: ['shallows'], phase: -1, bait: 'worm',
    kg: [0.05, 0.3], coins: 4, fight: 0.08, shy: 0, body: '#c98a4b', belly: '#f2d8a7', fin: '#a86a33', shape: 'slim' },
  { id: 'perch', name: 'Ember Perch', rarity: 'common', zones: ['shallows', 'reeds'], phase: 0, bait: 'worm',
    kg: [0.2, 0.9], coins: 9, fight: 0.2, shy: 1, body: '#d96f32', belly: '#f7c873', fin: '#8f3d1d', shape: 'deep', stripes: 4 },
  { id: 'dace', name: 'Silver Dace', rarity: 'common', zones: ['reeds'], phase: -1, bait: 'fly',
    kg: [0.15, 0.7], coins: 11, fight: 0.26, shy: 1, body: '#b9c8cc', belly: '#eef4f2', fin: '#7d9296', shape: 'slim' },
  { id: 'bream', name: 'Velvet Bream', rarity: 'uncommon', zones: ['reeds', 'channel'], phase: 1, bait: 'worm',
    kg: [0.6, 2.4], coins: 22, fight: 0.34, shy: 2, body: '#7a6a9e', belly: '#cbb8e8', fin: '#4c3f6e', shape: 'deep' },
  { id: 'pike', name: 'Reed Pike', rarity: 'uncommon', zones: ['reeds'], phase: 0, bait: 'lure',
    kg: [1.0, 4.2], coins: 38, fight: 0.55, shy: 1, body: '#5d7d3c', belly: '#d8e6a3', fin: '#3c5524', shape: 'long', spots: true },
  { id: 'trout', name: 'Gloam Trout', rarity: 'uncommon', zones: ['channel'], phase: 1, bait: 'fly',
    kg: [0.5, 2.0], coins: 44, fight: 0.5, shy: 2, body: '#4f7f8c', belly: '#f2b8c6', fin: '#2e5561', shape: 'slim', spots: true },
  { id: 'catfish', name: 'Mudwhisker', rarity: 'rare', zones: ['channel'], phase: 2, bait: 'worm',
    kg: [2.5, 9.0], coins: 85, fight: 0.72, shy: 3, body: '#5a4a5e', belly: '#a08aa8', fin: '#3a2f3e', shape: 'broad', whiskers: true },
  { id: 'eel', name: 'Glass Eel', rarity: 'rare', zones: ['shallows', 'channel'], phase: 2, bait: 'glow',
    kg: [0.3, 1.4], coins: 96, fight: 0.46, shy: 2, body: '#9fd8d2', belly: '#e6fffa', fin: '#5fa8a0', shape: 'eel' },
  { id: 'koi', name: 'Lantern Koi', rarity: 'rare', zones: ['shallows'], phase: 1, bait: 'glow',
    kg: [0.8, 3.0], coins: 130, fight: 0.42, shy: 3, body: '#f4ede1', belly: '#ffffff', fin: '#e8643c', shape: 'deep', patches: '#e8643c' },
  { id: 'sturgeon', name: 'Old Sturgeon', rarity: 'epic', zones: ['channel'], phase: 2, bait: 'lure',
    kg: [6.0, 18.0], coins: 240, fight: 0.88, shy: 2, body: '#6b7280', belly: '#d1d5db', fin: '#454b54', shape: 'long', scutes: true },
  { id: 'moonfish', name: 'Moonfish', rarity: 'epic', zones: ['channel', 'reeds'], phase: 2, bait: 'glow',
    kg: [1.2, 4.5], coins: 320, fight: 0.66, shy: 4, body: '#c7d2fe', belly: '#eef2ff', fin: '#818cf8', shape: 'round', glow: true },
  { id: 'leviathan', name: 'The Gloaming Leviathan', rarity: 'legendary', zones: ['channel'], phase: 2, bait: 'glow',
    kg: [14.0, 30.0], coins: 900, fight: 1.0, shy: 5, body: '#134e4a', belly: '#99f6e4', fin: '#0b3532', shape: 'long', glow: true, spots: true },
];

export const RARITY_COLOUR = {
  common: '#cbd5e1', uncommon: '#6ee7b7', rare: '#7dd3fc', epic: '#c4b5fd', legendary: '#fbbf24',
};

// Baits change which fish come and how fast. Glow grubs cost coins per cast
// once bought, so a legendary hunt is a real wager, not a free reroll.
export const BAITS = [
  { id: 'worm', name: 'Garden Worm', key: '1', cost: 0, blurb: 'Honest. Everything nibbles, nothing hurries.' },
  { id: 'fly', name: 'Dusk Fly', key: '2', cost: 60, blurb: 'Skims the surface. Trout and dace rise to it.' },
  { id: 'lure', name: 'Brass Lure', key: '3', cost: 160, blurb: 'Flashes in deep water. Pike and sturgeon strike.' },
  { id: 'glow', name: 'Glow Grub', key: '4', cost: 420, blurb: 'Shines after dark. Moonfish, koi, and worse.' },
];

// Rods change the cast and the fight: reach opens the channel without a
// perfect power bar, line strength widens the safe tension band, and the
// reel winds faster so a tired fish comes home sooner.
export const RODS = [
  { id: 'twig', name: 'Hazel Twig Rod', cost: 0, reach: 0.82, line: 1.0, reel: 1.0,
    blurb: 'Your grandfather\'s. It has opinions.' },
  { id: 'willow', name: 'Willow Rod', cost: 180, reach: 0.94, line: 1.25, reel: 1.2,
    blurb: 'Bends instead of breaking.' },
  { id: 'carbon', name: 'Carbon Night Rod', cost: 520, reach: 1.0, line: 1.55, reel: 1.45,
    blurb: 'Built for whatever lives in the channel.' },
];

// Harbour-board errands. One is posted at a time; finishing it pays a bonus
// on top of the fish themselves, so the evening always has a direction.
export const ERRANDS = [
  { text: 'Catch 3 fish before the stars', kind: 'count', need: 3, pay: 40 },
  { text: 'Land a fish over 2 kg', kind: 'weight', need: 2, pay: 60 },
  { text: 'Catch a rare-or-better fish', kind: 'rare', need: 1, pay: 90 },
  { text: 'Earn 150 coins from the creel', kind: 'coins', need: 150, pay: 80 },
  { text: 'Catch 5 fish in one evening', kind: 'count', need: 5, pay: 110 },
  { text: 'Land a fish over 5 kg', kind: 'weight', need: 5, pay: 160 },
];

export const PHASES = [
  { name: 'Golden Hour', sky: ['#f7b267', '#f4845f', '#7a4a63'], water: ['#2e6f79', '#173f4d'], sun: 0.72 },
  { name: 'Dusk', sky: ['#5b4a8a', '#b0526b', '#e88ca0'], water: ['#27536b', '#122c3d'], sun: 0.9 },
  { name: 'First Stars', sky: ['#101a3a', '#24356e', '#4a3a6e'], water: ['#16324a', '#0a1e30'], sun: 1.12 },
];

// Which species could take this bait, in this zone, at this hour — weighted
// so commons stay common and the Leviathan stays a story you tell.
export function rollSpecies(zoneId, phase, baitId, rand) {
  const pool = [];
  for (const fish of SPECIES) {
    if (!fish.zones.includes(zoneId)) continue;
    if (fish.phase !== -1 && fish.phase !== phase) continue;
    let weight = { common: 46, uncommon: 26, rare: 11, epic: 4, legendary: 0.7 }[fish.rarity];
    if (fish.bait === baitId) weight *= 2.6;
    if (baitId === 'worm' && fish.rarity === 'legendary') weight = 0;
    pool.push({ fish, weight });
  }
  if (!pool.length) return SPECIES[0];
  let total = 0;
  for (const entry of pool) total += entry.weight;
  let pick = rand() * total;
  for (const entry of pool) {
    pick -= entry.weight;
    if (pick <= 0) return entry.fish;
  }
  return pool[pool.length - 1].fish;
}

export function rollWeight(fish, rand) {
  const [lo, hi] = fish.kg;
  // Skew small: a fish near its ceiling should feel like an event.
  const t = Math.pow(rand(), 1.6);
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

export function fishValue(fish, kg) {
  const sizeBonus = 1 + (kg - fish.kg[0]) / Math.max(0.1, fish.kg[1] - fish.kg[0]);
  return Math.max(1, Math.round(fish.coins * sizeBonus));
}
