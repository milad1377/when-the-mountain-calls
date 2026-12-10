// config.js — every tuning number, name and colour for When the Mountain Calls.
// The pass is a 56x28 character grid: nine regions in a 3x3 layout, joined by
// one-tile-wide corridors (the choke points the tactics are built around).
export const COLS = 56;
export const ROWS = 28;

// Logical canvas size; the renderer scales it to the window, so no rule here
// depends on the screen size.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const CELL_W = 15;
export const CELL_H = 26;
export const MAP_X = 14;
export const MAP_Y = 14;
export const HUD_X = 878;
export const HUD_W = 388;

// Regions are numbered row-major, 1 to 9, the way the HUD names them.
export const REGIONS = [
  { name: 'Pine Gate', note: 'trailhead — the way home' },
  { name: 'Wolf Hollow', note: 'wolves den here' },
  { name: 'Old Shrine', note: 'cold stone, old rope' },
  { name: "Climber's Rest", note: 'the clue tablet waits here' },
  { name: 'Dark Hollow', note: 'pitch dark — needs a torch' },
  { name: 'Rope Cliff', note: 'a chasm cuts the room' },
  { name: 'Icefall', note: 'slick ice — needs crampons' },
  { name: 'Blizzard Ridge', note: 'biting wind — needs a warm cloak' },
  { name: 'The Summit', note: 'the quest ends here' },
];

// Exactly one quest per seed, picked by seed % 3.
export const QUESTS = [
  {
    id: 'relic', verb: 'Recover the Sun Relic', targetGlyph: '$',
    clue: 'The Sun Relic sleeps in the Summit shrine, past the ice. Bring crampons.',
    done: 'Relic recovered! Now climb back down to the Pine Gate.',
  },
  {
    id: 'curse', verb: 'Break the Mountain Curse', targetGlyph: '%',
    clue: 'A cursed idol stands on the Summit. Ring the silver bell beside it.',
    done: 'The curse is broken! Now climb back down to the Pine Gate.',
  },
  {
    id: 'beast', verb: 'Drive Out the Mountain Beast', targetGlyph: 'B',
    clue: 'The beast nests on the Summit. Daggers barely scratch its hide — bring the axe or oil.',
    done: 'The beast is driven out! Now climb back down to the Pine Gate.',
  },
];

export const PLAYER = {
  maxHp: 24,
  daggerDmg: 2,
  axeDmg: 5,
  oilDmg: 6,
  burnDmg: 2,
  herbHeal: 8,
  startOil: 2,
  startHerbs: 2,
};

export const FOES = {
  wolf: { glyph: 'w', hp: 4, dmg: 2, name: 'wolf', notice: 4 },
  bandit: { glyph: 'b', hp: 7, dmg: 2, name: 'bandit', notice: 4 },
  wraith: { glyph: 'W', hp: 9, dmg: 2, name: 'ice wraith', notice: 4, needsLight: true },
  beast: { glyph: 'B', hp: 14, dmg: 4, name: 'mountain beast', notice: 6 },
};

export const SIGHT = { dark: 5, torch: 8, stormPenalty: 2 };

export const PALETTE = {
  bg: '#0d0f14',
  wall: '#5a6272',
  floor: '#9aa3b2',
  snow: '#c8d2e0',
  tree: '#4e8a4e',
  ice: '#7fd4e8',
  chasm: '#3a2f4a',
  trail: '#f2c94c',
  player: '#ffd94a',
  wolf: '#e5534b',
  bandit: '#ff8a5c',
  wraith: '#9fd8ff',
  beast: '#ff4d6d',
  item: '#7de3a8',
  clue: '#e8b4ff',
  quest: '#ffd94a',
  hudBg: '#141824',
  hudBorder: '#3a4358',
  text: '#eef1f5',
  muted: '#8b93a3',
  dim: '#3d4454',
  warn: '#ff6b5e',
  good: '#7de3a8',
};
