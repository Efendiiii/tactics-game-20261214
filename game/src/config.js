// ASHFALL LEGION — config.js
// Every number, class, enemy and mission definition. One job: the data.
// No logic lives here; grid.js / units.js / ai.js / campaign.js read it.

'use strict';

// ---- canvas + board geometry ----
const CFG = {
  canvasW: 1280,
  canvasH: 800,
  cols: 12,
  rows: 9,
  tile: 64,
  gridX: 36,
  gridY: 96,
  panelX: 836,
  panelW: 408,
  topBarH: 84,
};

// ---- palette: ash grey + ember orange on a dark burnt city ----
const PAL = {
  bg: '#17130f',
  bg2: '#211a14',
  gridA: '#3a2f24',
  gridB: '#33291f',
  gridLine: '#57473a',
  high: '#6b5433',
  rubble: '#4a4038',
  vent: '#2c2118',
  oil: '#241a10',
  fire: '#ff7a1a',
  move: 'rgba(64, 156, 255, 0.42)',
  moveEdge: '#4da3ff',
  attack: 'rgba(255, 64, 48, 0.45)',
  attackEdge: '#ff5040',
  hover: 'rgba(255, 214, 120, 0.35)',
  player: '#ffd166',
  playerRing: '#ffe9a8',
  enemy: '#ff5a3c',
  text: '#f2e8d5',
  dim: '#b8a98f',
  faint: '#8a7a63',
  panel: '#241c15',
  panelEdge: '#4a3a28',
  accent: '#ffb347',
  good: '#7ddc8a',
  bad: '#ff6b5e',
  shield: '#7ec8ff',
};

// ---- player classes (original names, original silhouettes) ----
const CLASSES = {
  blade: {
    key: 'blade', name: 'Blade', title: 'Lantern Blade',
    hp: 34, move: 4, range: 1, dmgMin: 10, dmgMax: 14,
    speed: 6, color: '#ffd166', glyph: 'B',
    desc: 'Heavy sword. Ember Slash ignites oil and burning tiles.',
    ability: { key: 'ember', name: 'Ember Slash', cost: 0, desc: 'Fire attack: 12 dmg, ignites oil / burning ground.' },
  },
  longbow: {
    key: 'longbow', name: 'Longbow', title: 'Ash Longbow',
    hp: 24, move: 3, range: 4, dmgMin: 8, dmgMax: 11,
    speed: 7, color: '#9fd8ff', glyph: 'L',
    desc: 'Long shots from the rooftops. Pin Shot roots a foe.',
    ability: { key: 'pin', name: 'Pin Shot', cost: 0, desc: 'Shot that pins: target cannot move next turn.' },
  },
  mendicant: {
    key: 'mendicant', name: 'Mendicant', title: 'Lantern Mendicant',
    hp: 26, move: 3, range: 3, dmgMin: 6, dmgMax: 8,
    speed: 5, color: '#b8f0c0', glyph: 'M',
    desc: 'Keeps the lanterns lit. Ward shields an ally; mends wounds.',
    ability: { key: 'ward', name: 'Lantern Ward', cost: 0, desc: 'Shield an ally: absorbs the next 8 damage.' },
  },
  sapper: {
    key: 'sapper', name: 'Sapper', title: 'Oil Sapper',
    hp: 28, move: 3, range: 2, dmgMin: 7, dmgMax: 10,
    speed: 5, color: '#e8a2ff', glyph: 'S',
    desc: 'Carries the oil. Spill it, then let the Blade light it.',
    ability: { key: 'oil', name: 'Oil Spill', cost: 0, desc: 'Splash oil on a tile: burns 2 turns once ignited.' },
  },
};

// ---- enemy kinds (original) ----
const FOES = {
  crawler: {
    key: 'crawler', name: 'Ash Crawler', hp: 16, move: 3, range: 1,
    dmgMin: 5, dmgMax: 7, speed: 4, color: '#c9a27a', glyph: 'C',
    dodge: 0, behavior: 'chase', desc: 'Shambles forward and claws.',
  },
  hound: {
    key: 'hound', name: 'Cinder Hound', hp: 20, move: 4, range: 1,
    dmgMin: 6, dmgMax: 9, speed: 8, color: '#ff8a5c', glyph: 'H',
    dodge: 0, behavior: 'chase', desc: 'Fast. Circles wide, then lunges.',
  },
  wraith: {
    key: 'wraith', name: 'Smoke Wraith', hp: 18, move: 3, range: 3,
    dmgMin: 6, dmgMax: 8, speed: 7, color: '#b9b3e8', glyph: 'W',
    dodge: 10, behavior: 'skirmish', desc: 'Drifts at range; hard to hit in smoke.',
  },
  brute: {
    key: 'brute', name: 'Ember Brute', hp: 32, move: 2, range: 1,
    dmgMin: 9, dmgMax: 12, speed: 3, color: '#ff6b4a', glyph: 'E',
    dodge: 0, behavior: 'chase', desc: 'Slow, armoured, hits like a falling beam.',
  },
  king: {
    key: 'king', name: 'Ashen King', hp: 64, move: 3, range: 2,
    dmgMin: 10, dmgMax: 14, speed: 6, color: '#ff3d2e', glyph: 'K',
    dodge: 0, behavior: 'commander', desc: 'The throne\'s last ember. Kill him to end it.',
  },
};

// ---- combat rules ----
const RULES = {
  baseHit: 90,      // base hit %
  coverHitPenalty: 15, // defender next to rubble
  wraithDodge: 10,  // smoke wraith dodge
  minHit: 55,
  maxHit: 95,
  flankBonus: 0.25, // +25% damage when flanked
  coverDamageCut: 2, // rubble cover absorbs 2 damage
  highGroundRange: 1, // +1 range when attacking from high ground
  burnPerTurn: 4,   // burning tile damage per turn
  burnTurns: 2,     // how long a tile burns
  oilTurns: 3,      // oil stays before it dries
  ventDamage: 3,    // ash vent damage at turn start
  wardAbsorb: 8,    // Lantern Ward shield
  pinTurns: 1,      // Pin Shot root duration
};

// ---- terrain legend (single letters in mission maps) ----
// '.' floor   '#' rubble (blocks movement, gives cover next to it)
// '^' high ground (stairs / rooftop)   'v' ash vent (3 dmg at turn start)
// '~' narrow bridge floor (chokepoint)  'o' oil (from Sapper)  '*' fire
const TERRAIN = {
  '.': { name: 'Burnt street', pass: true, cover: false, high: false },
  '#': { name: 'Rubble', pass: false, cover: true, high: false },
  '^': { name: 'High ground', pass: true, cover: false, high: true },
  v: { name: 'Ash vent', pass: true, cover: false, high: false, vent: true },
  '~': { name: 'Narrow bridge', pass: true, cover: false, high: false },
  o: { name: 'Oil slick', pass: true, cover: false, high: false, oil: true },
  '*': { name: 'Burning', pass: true, cover: false, high: false, fire: true },
};

// ---- the 5-mission campaign. Maps are 12x9 rows of terrain letters.
// P = player spawn, digits 1-5 = enemy spawn by kind index below.
const MISSIONS = [
  {
    n: 1, name: 'Ember Gate', sub: 'Hold the gate. Burn the crawlers.',
    map: [
      '............',
      '....##......',
      '............',
      '............',
      '............',
      '............',
      '......##....',
      '............',
      '............',
    ],
    players: [{ cls: 'blade', x: 2, y: 7 }, { cls: 'longbow', x: 3, y: 7 }, { cls: 'mendicant', x: 4, y: 7 }, { cls: 'sapper', x: 5, y: 7 }],
    foes: [{ kind: 'crawler', x: 5, y: 2 }, { kind: 'crawler', x: 7, y: 2 }, { kind: 'crawler', x: 9, y: 3 }, { kind: 'hound', x: 8, y: 1 }],
    win: 'all', tip: 'Rubble gives cover: stand next to it and take 2 less damage.',
  },
  {
    n: 2, name: 'Ashen Bridge', sub: 'One bridge. No retreat.',
    map: [
      '#####..#####',
      '#####..#####',
      '#####~~#####',
      '#####~~#####',
      '#####~~#####',
      '#####~~#####',
      '#####~~#####',
      '#####..#####',
      '#####..#####',
    ],
    players: [{ cls: 'blade', x: 5, y: 7 }, { cls: 'longbow', x: 6, y: 7 }, { cls: 'mendicant', x: 5, y: 8 }, { cls: 'sapper', x: 6, y: 8 }],
    foes: [{ kind: 'hound', x: 5, y: 2 }, { kind: 'hound', x: 6, y: 2 }, { kind: 'crawler', x: 5, y: 1 }, { kind: 'crawler', x: 6, y: 1 }, { kind: 'wraith', x: 5, y: 0 }],
    win: 'all', tip: 'The bridge is a chokepoint: hold it with the Blade, shoot over it.',
  },
  {
    n: 3, name: 'The Cinder Market', sub: 'Oil, fire and a crowded square.',
    map: [
      '............',
      '..##....##..',
      '....v....v..',
      '............',
      '..^......^..',
      '............',
      '....v....v..',
      '..##....##..',
      '............',
    ],
    players: [{ cls: 'blade', x: 2, y: 8 }, { cls: 'longbow', x: 9, y: 8 }, { cls: 'mendicant', x: 4, y: 7 }, { cls: 'sapper', x: 7, y: 7 }],
    foes: [
      { kind: 'wraith', x: 4, y: 1 }, { kind: 'wraith', x: 7, y: 1 },
      { kind: 'brute', x: 5, y: 2 }, { kind: 'brute', x: 6, y: 2 },
      { kind: 'crawler', x: 2, y: 2 }, { kind: 'crawler', x: 9, y: 2 },
      { kind: 'hound', x: 5, y: 0 },
    ],
    win: 'all', tip: 'Sapper spills oil, Blade lights it: burning tiles hurt 4 per turn.',
  },
  {
    n: 4, name: 'Rubble of the Lantern Ward', sub: 'The lanterns are out. Take them back.',
    map: [
      '.##.........',
      '...##...##..',
      '..^.........',
      '......v.....',
      '....##......',
      '.........^..',
      '...##.......',
      '.....v...##.',
      '............',
    ],
    players: [{ cls: 'blade', x: 2, y: 7 }, { cls: 'longbow', x: 8, y: 7 }, { cls: 'mendicant', x: 4, y: 8 }, { cls: 'sapper', x: 6, y: 8 }],
    foes: [
      { kind: 'brute', x: 5, y: 1 }, { kind: 'brute', x: 7, y: 1 }, { kind: 'brute', x: 5, y: 2 },
      { kind: 'wraith', x: 2, y: 1 }, { kind: 'wraith', x: 10, y: 1 },
      { kind: 'hound', x: 5, y: 0 }, { kind: 'hound', x: 6, y: 4 },
    ],
    win: 'all', tip: 'High ground adds +1 range. Put the Longbow on the rooftops.',
  },
  {
    n: 5, name: 'Ashen Throne', sub: 'End the campaign. Kill the Ashen King.',
    map: [
      '.....##.....',
      '....####....',
      '............',
      '............',
      '..^......^..',
      '............',
      '....v..v....',
      '............',
      '............',
    ],
    players: [{ cls: 'blade', x: 5, y: 7 }, { cls: 'longbow', x: 3, y: 7 }, { cls: 'mendicant', x: 7, y: 7 }, { cls: 'sapper', x: 5, y: 8 }],
    foes: [
      { kind: 'king', x: 5, y: 2 },
      { kind: 'brute', x: 4, y: 2 }, { kind: 'brute', x: 6, y: 2 },
      { kind: 'wraith', x: 3, y: 1 }, { kind: 'wraith', x: 8, y: 1 },
      { kind: 'hound', x: 5, y: 3 },
    ],
    win: 'king', tip: 'Kill the Ashen King to end it — or wipe the whole court.',
  },
];

const CAMPAIGN_NODES = [
  { n: 1, x: 0.10, y: 0.62, label: 'Ember Gate' },
  { n: 2, x: 0.28, y: 0.34, label: 'Ashen Bridge' },
  { n: 3, x: 0.48, y: 0.60, label: 'Cinder Market' },
  { n: 4, x: 0.68, y: 0.32, label: 'Lantern Ward' },
  { n: 5, x: 0.88, y: 0.58, label: 'ASHEN THRONE' },
];

// How many player units the Legion fields (all four, every mission).
const LEGION_SIZE = 4;
