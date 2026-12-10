// world.js — the mountain itself: seeded generation of nine connected regions,
// keyboard turns, combat, gear gates, the one quest and its clue, and the pass
// changing behind the climber on the way back. No drawing and no browser here.
import { COLS, ROWS, REGIONS, QUESTS, FOES, PLAYER, SIGHT } from './config.js';
import { createRandom } from './random.js';

// Room geometry: three columns of 17-wide rooms, three rows of 8-tall rooms,
// one tile of wall between neighbours, one tile of wall around the outside.
const ROOM_W = 17;
const ROOM_H = 8;
function roomOrigin(index) {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: 1 + col * 18, y: 1 + row * 9 };
}
function roomCentre(index) {
  const o = roomOrigin(index);
  return { x: o.x + 8, y: o.y + 4 };
}

/** Region index (0..8) of a tile, from the 3x3 block it sits in. */
export function regionAt(x, y) {
  const col = x < 18 ? 0 : x < 36 ? 1 : 2;
  const row = y < 9 ? 0 : y < 18 ? 1 : 2;
  return row * 3 + col;
}

const GEAR_NAMES = {
  torch: 'torch', rope: 'climbing rope', crampons: 'crampons', cloak: 'warm cloak',
  bell: 'silver bell', axe: "climber's axe",
};

export function createWorld(seed) {
  const rng = createRandom(seed);
  const quest = QUESTS[((seed % 3) + 3) % 3];

  // ---- generation: walls, rooms, corridors, terrain -----------------------
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill('#'));
  const used = new Set();
  const key = (x, y) => `${x},${y}`;
  function carve(x, y, glyph) {
    grid[y][x] = glyph;
    used.add(key(x, y));
  }
  for (let region = 0; region < 9; region += 1) {
    const o = roomOrigin(region);
    for (let y = o.y; y < o.y + ROOM_H; y += 1) {
      for (let x = o.x; x < o.x + ROOM_W; x += 1) {
        let glyph = '.';
        if (region === 6 && rng.next() < 0.25) glyph = '~'; // Icefall: slick ice
        else if (rng.next() < 0.12) glyph = ','; // snow-drifted floor
        grid[y][x] = glyph;
      }
    }
    // Pine Gate and Wolf Hollow grow blocking pines.
    if (region === 0 || region === 1) {
      for (let i = 0; i < 9; i += 1) {
        const x = o.x + rng.int(1, ROOM_W - 1);
        const y = o.y + rng.int(1, ROOM_H - 1);
        if (grid[y][x] === '.' || grid[y][x] === ',') grid[y][x] = 'T';
      }
    }
  }
  // One-tile corridors between neighbouring rooms: the choke points.
  for (let row = 0; row < 3; row += 1) {
    const y = 1 + row * 9 + 4;
    carve(18, y, '.');
    carve(36, y, '.');
  }
  for (let col = 0; col < 3; col += 1) {
    const x = 1 + col * 18 + 8;
    carve(x, 9, '.');
    carve(x, 18, '.');
  }
  // Rope Cliff (region 6): a chasm band across the room, crossed only with rope.
  {
    const o = roomOrigin(5);
    for (let x = o.x; x < o.x + ROOM_W; x += 1) grid[o.y + 3][x] = '=';
  }

  // ---- placement ----------------------------------------------------------
  function freeFloor(region, glyphs) {
    const o = roomOrigin(region);
    for (let tries = 0; tries < 300; tries += 1) {
      const x = o.x + rng.int(0, ROOM_W);
      const y = o.y + rng.int(0, ROOM_H);
      if (!glyphs.includes(grid[y][x])) continue;
      if (used.has(key(x, y))) continue;
      return { x, y };
    }
    return { x: o.x + 1, y: o.y + 1 };
  }

  const spawn = { x: 3, y: 3 };
  carve(spawn.x, spawn.y, '>');
  const trailhead = { x: spawn.x, y: spawn.y };

  const cluePos = freeFloor(3, ['.', ',']);
  carve(cluePos.x, cluePos.y, '?');

  const summit = roomCentre(8);
  if (quest.id !== 'beast') carve(summit.x, summit.y, quest.targetGlyph);

  const items = [];
  function placeItem(region, kind) {
    const at = freeFloor(region, ['.', ',', '~']);
    items.push({ x: at.x, y: at.y, kind });
    used.add(key(at.x, at.y));
  }
  placeItem(1, 'torch');
  placeItem(2, 'rope');
  placeItem(3, 'axe');
  placeItem(5, 'crampons');
  placeItem(6, 'cloak');
  placeItem(6, 'bell');
  placeItem(1, 'herb');
  placeItem(3, 'herb');
  placeItem(6, 'herb');
  placeItem(2, 'oil');
  placeItem(5, 'oil');
  placeItem(7, 'oil');

  const foes = [];
  function placeFoe(region, kind) {
    const at = freeFloor(region, ['.', ',', '~']);
    foes.push({ x: at.x, y: at.y, kind, hp: FOES[kind].hp, burn: 0 });
    used.add(key(at.x, at.y));
  }
  placeFoe(1, 'wolf');
  placeFoe(1, 'wolf');
  placeFoe(2, 'wolf');
  placeFoe(2, 'wolf');
  placeFoe(3, 'bandit');
  placeFoe(3, 'bandit');
  placeFoe(4, 'wraith');
  placeFoe(4, 'wraith');
  placeFoe(4, 'wraith');
  placeFoe(5, 'bandit');
  placeFoe(5, 'bandit');
  placeFoe(7, 'wolf');
  placeFoe(7, 'wolf');
  if (quest.id === 'beast') {
    foes.push({ x: summit.x, y: summit.y, kind: 'beast', hp: FOES.beast.hp, burn: 0 });
  } else {
    placeFoe(8, 'wraith');
    placeFoe(8, 'wraith');
  }

  // ---- state ---------------------------------------------------------------
  const state = {
    seed,
    quest,
    grid,
    player: {
      x: spawn.x, y: spawn.y, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
      weapon: 'dagger', torch: false, oil: PLAYER.startOil, herbs: PLAYER.startHerbs,
      windup: false, facing: { x: 0, y: 1 },
    },
    foes,
    items,
    clue: { x: cluePos.x, y: cluePos.y, found: false },
    gear: [],
    questDone: false,
    returning: false,
    changed: false,
    storm: false,
    turns: 0,
    kills: 0,
    log: ['You stand at the Pine Gate. The mountain calls.'],
    over: false,
    won: false,
    deathCause: '',
    visited: [0],
    seen: new Set(),
  };

  // Tiles the climber has ever seen stay on the map as a dim memory.
  function updateSeen() {
    const r = sightRadius();
    const p = state.player;
    for (let y = Math.max(0, p.y - r); y <= Math.min(ROWS - 1, p.y + r); y += 1) {
      for (let x = Math.max(0, p.x - r); x <= Math.min(COLS - 1, p.x + r); x += 1) {
        if (Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= r) state.seen.add(`${x},${y}`);
      }
    }
  }

  // ---- helpers -------------------------------------------------------------
  function log(message) {
    state.log.unshift(message);
    if (state.log.length > 6) state.log.length = 6;
  }
  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
    return grid[y][x];
  }
  function foeAt(x, y) {
    return state.foes.find((f) => f.x === x && f.y === y) ?? null;
  }
  function itemAt(x, y) {
    return state.items.find((i) => i.x === x && i.y === y) ?? null;
  }
  function hasGear(kind) {
    return state.gear.includes(kind);
  }
  function sightRadius() {
    let r = state.player.torch ? SIGHT.torch : SIGHT.dark;
    if (state.storm) r -= SIGHT.stormPenalty;
    return Math.max(3, r);
  }
  function currentRegion() {
    return regionAt(state.player.x, state.player.y);
  }
  function markVisited() {
    const r = currentRegion();
    if (!state.visited.includes(r)) state.visited.push(r);
  }
  function die(cause) {
    state.over = true;
    state.won = false;
    state.deathCause = cause;
    log(`You died — ${cause}. The mountain keeps its silence.`);
  }
  function checkDeath(cause) {
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      die(cause);
    }
  }

  // ---- the pass changes ----------------------------------------------------
  function changePass() {
    state.returning = true;
    state.changed = true;
    state.storm = true;
    // Rockfall seals two corridors: the Summit's own way down and the Pine
    // Gate's east trail. The way back must go around.
    const falls = [
      { x: 45, y: 18 },
      { x: 18, y: 4 },
    ];
    for (const f of falls) grid[f.y][f.x] = '#';
    // Rubble litters the corridors.
    for (let i = 0; i < 7; i += 1) {
      const x = rng.int(1, COLS - 1);
      const y = rng.int(1, ROWS - 1);
      if (grid[y][x] === '.') grid[y][x] = 'x';
    }
    // Fresh wolves move into the regions already walked.
    for (let i = 0; i < 3; i += 1) {
      const region = rng.pick(state.visited.filter((r) => r !== 0));
      if (region === undefined) break;
      const at = freeFloor(region, ['.', ',', '~', 'x']);
      const d = Math.abs(at.x - state.player.x) + Math.abs(at.y - state.player.y);
      if (d < 6) continue;
      state.foes.push({ x: at.x, y: at.y, kind: 'wolf', hp: FOES.wolf.hp, burn: 0 });
    }
    log('The mountain answers: ROCKFALL seals the old trail! The pass has CHANGED.');
  }

  function completeQuest() {
    if (state.questDone) return;
    state.questDone = true;
    log(state.quest.done);
    changePass();
  }

  // ---- pickups, clue, quest tiles ------------------------------------------
  function stepOnTile() {
    const p = state.player;
    const glyph = tileAt(p.x, p.y);
    if (glyph === '?') {
      state.clue.found = true;
      grid[p.y][p.x] = '.';
      log(`CLUE: ${state.quest.clue}`);
    } else if (glyph === '$' && state.quest.id === 'relic') {
      grid[p.y][p.x] = '.';
      log('You lift the Sun Relic from its shrine. It is warm as a coal.');
      completeQuest();
    } else if (glyph === '>' && state.returning) {
      state.over = true;
      state.won = true;
      log('You step back onto the trailhead. You made it down.');
      return;
    }
    const item = itemAt(p.x, p.y);
    if (item) {
      state.items.splice(state.items.indexOf(item), 1);
      if (item.kind === 'herb') {
        state.player.herbs += 1;
        log('Picked up: healing herbs (+1). Press H to use one.');
      } else if (item.kind === 'oil') {
        state.player.oil += 1;
        log('Picked up: a flask of oil (+1). Press F to throw it at a foe.');
      } else {
        state.gear.push(item.kind);
        if (item.kind === 'axe') log("Picked up: the climber's axe. Press 2 to wield it (5 dmg, slow).");
        else if (item.kind === 'torch') log('Picked up: a torch. Press T to light it — wraiths fear light.');
        else if (item.kind === 'rope') log('Picked up: climbing rope. You can cross the chasm now.');
        else if (item.kind === 'crampons') log('Picked up: crampons. The ice will hold you now.');
        else if (item.kind === 'cloak') log('Picked up: a warm cloak. The blizzard cannot bite you now.');
        else if (item.kind === 'bell') log('Picked up: a silver bell. It rings against curses.');
      }
    }
  }

  // ---- combat ---------------------------------------------------------------
  function foeWalkable(x, y) {
    const t = tileAt(x, y);
    return t !== '#' && t !== 'T';
  }
  function killFoe(foe) {
    state.foes.splice(state.foes.indexOf(foe), 1);
    state.kills += 1;
    log(`You slew the ${FOES[foe.kind].name}.`);
    if (foe.kind === 'beast' && state.quest.id === 'beast') {
      log('The beast flees howling into the snow. The pass is safe — for now.');
      completeQuest();
    }
  }
  function attackFoe(foe) {
    const p = state.player;
    if (p.windup) {
      p.windup = false;
      log('You recover your balance after the heavy axe swing.');
      return;
    }
    const def = FOES[foe.kind];
    if (def.needsLight && !p.torch) {
      log('Your blade passes through the wraith — light a torch (T) to hurt it!');
      return;
    }
    let dmg = p.weapon === 'axe' ? PLAYER.axeDmg : PLAYER.daggerDmg;
    if (foe.kind === 'beast' && p.weapon === 'dagger') dmg = 1;
    if (p.weapon === 'axe') p.windup = true;
    foe.hp -= dmg;
    // A hit staggers the foe: it reels for a turn instead of striking back.
    // That is what makes standing your ground in a choke point work, and
    // what makes focusing one foe down beat swinging at everything.
    foe.stagger = 1;
    log(
      foe.hp > 0
        ? `You hit the ${def.name} with your ${p.weapon} (-${dmg}). It has ${foe.hp} HP left.`
        : `You hit the ${def.name} with your ${p.weapon} (-${dmg}).`,
    );
    if (foe.hp <= 0) killFoe(foe);
  }

  function enemiesAct() {
    const p = state.player;
    for (const foe of [...state.foes]) {
      if (state.over) break;
      if (foe.burn > 0) {
        foe.hp -= PLAYER.burnDmg;
        foe.burn -= 1;
        log(`The ${FOES[foe.kind].name} burns (-${PLAYER.burnDmg}).`);
        if (foe.hp <= 0) {
          killFoe(foe);
          continue;
        }
      }
      if (foe.stagger > 0) {
        foe.stagger -= 1;
        continue;
      }
      const dx = p.x - foe.x;
      const dy = p.y - foe.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist <= 1) {
        p.hp -= FOES[foe.kind].dmg;
        log(`The ${FOES[foe.kind].name} hits you (-${FOES[foe.kind].dmg}). HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
        checkDeath(`slain by a ${FOES[foe.kind].name} in ${REGIONS[currentRegion()].name}`);
        continue;
      }
      const notice = p.torch ? FOES[foe.kind].notice : foe.kind === 'wraith' ? 5 : 2;
      let step = null;
      // Foes are territorial: they hunt only inside their own region. Step
      // across a border — or into a corridor — and they break off, which is
      // what makes retreat a real tactic instead of a slower death.
      if (dist <= notice && regionAt(foe.x, foe.y) === regionAt(p.x, p.y)) {
        // Foes are a step slower than the climber when they chase, so a
        // steady retreat outruns them.
        if (rng.next() < 0.75) {
        // Chase: step along the axis with the greater gap, else the other.
        const options =
          Math.abs(dx) >= Math.abs(dy)
            ? [{ x: Math.sign(dx), y: 0 }, { x: 0, y: Math.sign(dy) }]
            : [{ x: 0, y: Math.sign(dy) }, { x: Math.sign(dx), y: 0 }];
        for (const o of options) {
          if (o.x === 0 && o.y === 0) continue;
          const nx = foe.x + o.x;
          const ny = foe.y + o.y;
          if (foeWalkable(nx, ny) && !foeAt(nx, ny) && !(nx === p.x && ny === p.y)) {
            step = o;
            break;
          }
        }
        }
      } else if (rng.next() < 0.4) {
        const options = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        const o = rng.pick(options);
        if (foeWalkable(foe.x + o.x, foe.y + o.y) && !foeAt(foe.x + o.x, foe.y + o.y)) step = o;
      }
      if (step) {
        foe.x += step.x;
        foe.y += step.y;
      }
    }
    // The blizzard bites the uncloaked, one HP a turn.
    if (!state.over && currentRegion() === 7 && !hasGear('cloak')) {
      state.player.hp -= 1;
      log('The blizzard bites you (-1 HP). You need a warm cloak.');
      checkDeath('frozen on Blizzard Ridge');
    }
  }

  function endPlayerTurn() {
    if (state.over) return;
    state.turns += 1;
    markVisited();
    updateSeen();
    enemiesAct();
  }

  // ---- player actions --------------------------------------------------------
  function blockedReason(x, y) {
    const t = tileAt(x, y);
    if (t === '#' || t === 'T') return t === 'T' ? 'A pine blocks the way.' : null;
    if (t === '=' && !hasGear('rope')) return 'A chasm gapes here — you need climbing rope.';
    if (t === '~' && !hasGear('crampons')) return 'The ice is too slick — you need crampons.';
    if (regionAt(x, y) === 4 && !hasGear('torch')) return 'Too dark to enter Dark Hollow — you need a torch.';
    return null;
  }
  function playerMove(dx, dy) {
    if (state.over) return false;
    const p = state.player;
    p.facing = { x: dx, y: dy };
    const nx = p.x + dx;
    const ny = p.y + dy;
    const foe = foeAt(nx, ny);
    if (foe) {
      attackFoe(foe);
      endPlayerTurn();
      return true;
    }
    const reason = blockedReason(nx, ny);
    if (reason) {
      log(reason);
      return false;
    }
    if (tileAt(nx, ny) === '#') return false;
    p.x = nx;
    p.y = ny;
    stepOnTile();
    endPlayerTurn();
    return true;
  }
  function playerWait() {
    if (state.over) return;
    // Catching your breath out of a fight mends a little: waiting is how a
    // careful climber recovers between encounters.
    const nearFoe = state.foes.some(
      (f) => Math.max(Math.abs(f.x - state.player.x), Math.abs(f.y - state.player.y)) <= 3,
    );
    if (!nearFoe && state.player.hp < state.player.maxHp) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 1);
      log('You wait, still as stone, and catch your breath (+1 HP).');
    } else {
      log('You wait, still as stone, and listen.');
    }
    endPlayerTurn();
  }
  function toggleTorch() {
    if (state.over) return;
    if (!hasGear('torch')) {
      log('You have no torch to light.');
      return;
    }
    state.player.torch = !state.player.torch;
    log(
      state.player.torch
        ? 'You light the torch. The dark pulls back — but wolves smell the flame.'
        : 'You douse the torch. Darkness closes in; foes lose your trail.',
    );
    endPlayerTurn();
  }
  function adjacentFoe() {
    const p = state.player;
    let best = null;
    let bestDist = 99;
    for (const foe of state.foes) {
      const d = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
      if (d <= 1 && d < bestDist) {
        best = foe;
        bestDist = d;
      }
    }
    return best;
  }
  function throwOil() {
    if (state.over) return;
    const p = state.player;
    const foe = adjacentFoe();
    if (p.oil <= 0) {
      log('You have no oil flasks left.');
      return;
    }
    if (!foe) {
      log('No foe close enough to hit with oil. Lure one in first.');
      return;
    }
    p.oil -= 1;
    foe.hp -= PLAYER.oilDmg;
    foe.burn = 1;
    foe.stagger = 1;
    log(`You hurl burning oil at the ${FOES[foe.kind].name} (-${PLAYER.oilDmg}, and it burns).`);
    if (foe.hp <= 0) killFoe(foe);
    endPlayerTurn();
  }
  function useHerb() {
    if (state.over) return;
    const p = state.player;
    if (p.herbs <= 0) {
      log('You have no healing herbs left.');
      return;
    }
    if (p.hp >= p.maxHp) {
      log('You are already at full health. Save the herbs.');
      return;
    }
    p.herbs -= 1;
    p.hp = Math.min(p.maxHp, p.hp + PLAYER.herbHeal);
    log(`You chew the bitter herbs (+${PLAYER.herbHeal} HP).`);
    endPlayerTurn();
  }
  function switchWeapon(name) {
    if (state.over) return;
    const p = state.player;
    if (name === 'axe' && !hasGear('axe')) {
      log("You have no axe. One lies in Climber's Rest.");
      return;
    }
    if (p.weapon === name) return;
    p.weapon = name;
    p.windup = false;
    log(name === 'axe' ? 'You heft the axe: 5 damage, but slow — every swing needs a breath after.' : 'You draw the dagger: quick, 2 damage, no pause.');
  }
  function useBell() {
    if (state.over) return;
    const p = state.player;
    const nearIdol =
      Math.max(Math.abs(summit.x - p.x), Math.abs(summit.y - p.y)) <= 1 && tileAt(summit.x, summit.y) === '%';
    if (state.quest.id !== 'curse') {
      log('Nothing here answers a bell.');
      return;
    }
    if (!nearIdol) {
      log('The idol is not close. Climb to the Summit shrine.');
      return;
    }
    if (!hasGear('bell')) {
      log('The idol hums with cold. You need the silver bell to break it.');
      return;
    }
    grid[summit.y][summit.x] = '.';
    log('You ring the silver bell. The idol cracks like thin ice — the curse lifts!');
    completeQuest();
    endPlayerTurn();
  }

  // ---- pathfinding (for the screenshot autopilot) ----------------------------
  function findPath(sx, sy, tx, ty) {
    const prev = new Map();
    const seen = new Set([key(sx, sy)]);
    const queue = [{ x: sx, y: sy }];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === tx && cur.y === ty) {
        const path = [];
        let at = key(tx, ty);
        while (at !== key(sx, sy)) {
          const [x, y] = at.split(',').map(Number);
          path.unshift({ x, y });
          at = prev.get(at);
        }
        return path;
      }
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const nx = cur.x + d.x;
        const ny = cur.y + d.y;
        if (seen.has(key(nx, ny))) continue;
        const t = tileAt(nx, ny);
        if (t === '#' || t === 'T') continue;
        seen.add(key(nx, ny));
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  // ---- screenshot staging: real state, driven through the real rules --------
  // Give the climber every piece of gear and the clue, walk them to the
  // Summit, finish the quest the real way, then take a few steps home. The
  // frame this leaves behind is a real return journey through a changed pass.
  function stageReturn() {
    for (const g of ['torch', 'rope', 'crampons', 'cloak', 'bell', 'axe']) {
      if (!state.gear.includes(g)) state.gear.push(g);
    }
    state.visited = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    state.clue.found = true;
    state.player.torch = true;
    state.player.oil = 2;
    state.player.herbs = 2;
    state.player.x = summit.x;
    state.player.y = summit.y - 1;
    if (state.quest.id === 'relic') {
      grid[summit.y][summit.x] = '.';
      completeQuest();
    } else if (state.quest.id === 'curse') {
      grid[summit.y][summit.x] = '.';
      completeQuest();
    } else {
      const beast = state.foes.find((f) => f.kind === 'beast');
      if (beast) killFoe(beast);
    }
    // Walk a few real steps back toward the Pine Gate.
    for (const step of [{ x: -1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }]) {
      if (state.over) break;
      playerMove(step.x, step.y);
    }
  }
  // Put the climber one hit from death beside a wolf and let the wolf finish
  // the run through the real combat rules.
  function stageDeath() {
    state.player.hp = 2;
    state.clue.found = true;
    let wolf = state.foes.find((f) => f.kind === 'wolf');
    if (!wolf) {
      state.foes.push({ x: state.player.x + 1, y: state.player.y, kind: 'wolf', hp: 4, burn: 0 });
    } else {
      wolf.x = state.player.x + 1;
      wolf.y = state.player.y;
    }
    enemiesAct();
    if (!state.over) {
      // The wolf was not adjacent after the move (wall in the way): force the
      // honest outcome through a second real enemy turn.
      state.player.hp = 1;
      const w = state.foes.find((f) => f.kind === 'wolf');
      if (w) {
        w.x = state.player.x + 1;
        w.y = state.player.y;
        enemiesAct();
      }
    }
  }

  updateSeen();

  return {
    state,
    tileAt,
    foeAt,
    itemAt,
    regionAt,
    sightRadius,
    currentRegion,
    adjacentFoe,
    playerMove,
    playerWait,
    toggleTorch,
    throwOil,
    useHerb,
    switchWeapon,
    useBell,
    findPath,
    stageReturn,
    stageDeath,
  };
}
