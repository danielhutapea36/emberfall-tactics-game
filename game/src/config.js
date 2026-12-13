// Emberfall Tactics — constants, unit types and the five missions.
// A turn-based tactics game: two squads on a grid, each unit moves once
// and acts once per round. Forest shelters (+1 defence), rock blocks,
// ember tiles scorch any unit that stops on them (2 damage).

export const TILE = 64;
export const COLS = 12;
export const ROWS = 9;

// Canvas layout: the board sits left, the side panel right.
export const BOARD_X = 32;
export const BOARD_Y = 96;
export const PANEL_X = BOARD_X + COLS * TILE + 24;
export const PANEL_W = 1280 - PANEL_X - 32;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const TERRAIN_PLAIN = '.';
export const TERRAIN_FOREST = 'F';
export const TERRAIN_ROCK = 'R';
export const TERRAIN_EMBER = 'L';

export const FOREST_DEFENCE = 1;
export const EMBER_DAMAGE = 2;

// Every unit kind: name, glyph drawn on its token, hit points, how far it
// walks, how far it strikes, damage, and innate defence. Clerics heal
// allies instead of attacking (heal is their act, range 3).
export const UNIT_TYPES = {
  knight: { name: 'Knight', glyph: 'K', side: 'player', hp: 16, move: 3, range: 1, dmg: 5, def: 1, color: '#f0b429', heal: 0 },
  archer: { name: 'Archer', glyph: 'A', side: 'player', hp: 9, move: 3, range: 4, dmg: 4, def: 0, color: '#38bdf8', heal: 0 },
  mage: { name: 'Mage', glyph: 'M', side: 'player', hp: 8, move: 2, range: 3, dmg: 6, def: 0, color: '#c084fc', heal: 0, splash: true },
  cleric: { name: 'Cleric', glyph: 'C', side: 'player', hp: 9, move: 2, range: 3, dmg: 2, def: 0, color: '#34d399', heal: 5 },
  grunt: { name: 'Grunt', glyph: 'G', side: 'enemy', hp: 11, move: 3, range: 1, dmg: 4, def: 0, color: '#ef4444', heal: 0 },
  bowman: { name: 'Bowman', glyph: 'B', side: 'enemy', hp: 9, move: 2, range: 3, dmg: 3, def: 0, color: '#f97316', heal: 0 },
  brute: { name: 'Brute', glyph: 'R', side: 'enemy', hp: 20, move: 2, range: 1, dmg: 6, def: 1, color: '#dc2626', heal: 0 },
  hexer: { name: 'Hexer', glyph: 'H', side: 'enemy', hp: 9, move: 2, range: 3, dmg: 5, def: 0, color: '#a855f7', heal: 0 },
};

// A mission: its name, a one-line brief, the terrain rows ('.' plain,
// 'F' forest, 'R' rock, 'L' ember), and where each side deploys.
export const MISSIONS = [
  {
    name: 'First Embers',
    brief: 'Three grunts hold the crossing. Drive them off the field.',
    terrain: [
      '............',
      '..R.........',
      '............',
      '.....F......',
      '............',
      '......F.....',
      '............',
      '.........R..',
      '............',
    ],
    player: [['knight', 2, 7], ['archer', 4, 8], ['mage', 6, 7], ['cleric', 8, 8]],
    enemy: [['grunt', 3, 1], ['grunt', 6, 0], ['grunt', 9, 1]],
  },
  {
    name: 'The Pinewood',
    brief: 'Bowmen shoot from the trees. Use the forest for cover.',
    terrain: [
      '............',
      '...F....F...',
      '..F........',
      '......R.....',
      '....F...F...',
      '............',
      '.....F......',
      '..F......F..',
      '............',
    ],
    player: [['knight', 2, 7], ['archer', 4, 8], ['mage', 6, 7], ['cleric', 8, 8]],
    enemy: [['grunt', 2, 1], ['grunt', 7, 0], ['bowman', 5, 1], ['bowman', 10, 2]],
  },
  {
    name: 'Ember Crossing',
    brief: 'The ground itself burns. A brute guards the far bank.',
    terrain: [
      '............',
      '.....R......',
      '............',
      '...L....L...',
      '....L..L....',
      '............',
      '..R......R..',
      '............',
      '............',
    ],
    player: [['knight', 2, 7], ['archer', 4, 8], ['mage', 6, 7], ['cleric', 8, 8]],
    enemy: [['grunt', 3, 1], ['grunt', 8, 1], ['bowman', 6, 0], ['bowman', 10, 1], ['brute', 5, 2]],
  },
  {
    name: 'Hexwood Ambush',
    brief: 'A hexer leads the ambush from the dark wood. Watch your flanks.',
    terrain: [
      '............',
      '..F.....F...',
      '............',
      '......R.....',
      '...F....F...',
      '.....L......',
      '............',
      '..F......F..',
      '............',
    ],
    player: [['knight', 2, 7], ['archer', 4, 8], ['mage', 6, 7], ['cleric', 8, 8]],
    enemy: [['grunt', 2, 0], ['grunt', 5, 1], ['grunt', 9, 0], ['bowman', 4, 2], ['bowman', 10, 1], ['brute', 7, 1], ['hexer', 6, 0]],
  },
  {
    name: 'The Ember Lord',
    brief: 'The last stand. Two brutes, two hexers, and no way back.',
    terrain: [
      '............',
      '...R....R...',
      '............',
      '....F..F....',
      '.....L......',
      '............',
      '..R......R..',
      '............',
      '............',
    ],
    player: [['knight', 2, 7], ['archer', 4, 8], ['mage', 6, 7], ['cleric', 8, 8]],
    enemy: [['grunt', 2, 1], ['grunt', 9, 1], ['bowman', 4, 0], ['bowman', 7, 0], ['brute', 3, 2], ['brute', 8, 2], ['hexer', 5, 1], ['hexer', 6, 2]],
  },
];

export const BEST_KEY = 'emberfall-tactics-best-v1';
export const STEP = 1 / 60;
