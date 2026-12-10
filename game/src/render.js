// render.js — drawing only: the world's state and the current screen in,
// pixels out. The 1280x800 logical canvas is scaled to fit the window. The
// map is drawn as coloured ASCII on the left; the HUD panel on the right
// always names the seed, region, quest, clue and gear, and shows the
// tactical choices of any encounter in progress.
import { COLS, ROWS, CELL_W, CELL_H, MAP_X, MAP_Y, HUD_X, HUD_W, VIEW_W, VIEW_H, REGIONS, FOES, PALETTE } from './config.js';
import { regionAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const MAP_FONT = '20px "Courier New", monospace';
const HUD_FONT = '15px "Courier New", monospace';
const HUD_SMALL = '13px "Courier New", monospace';
const TITLE_FONT = '44px "Courier New", monospace';

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length + word.length + 1 > width && line.length > 0) {
      lines.push(line);
      line = word;
    } else {
      line = line.length === 0 ? word : `${line} ${word}`;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    view.x = (canvas.width - VIEW_W * view.scale) / 2;
    view.y = (canvas.height - VIEW_H * view.scale) / 2;
  }

  function text(value, x, y, font, color, align = 'left') {
    context.font = font;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, border) {
    context.fillStyle = PALETTE.hudBg;
    context.fillRect(x, y, w, h);
    context.strokeStyle = border;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function glyphColor(glyph) {
    switch (glyph) {
      case '#': return PALETTE.wall;
      case '.': return PALETTE.floor;
      case ',': return PALETTE.snow;
      case 'T': return PALETTE.tree;
      case '~': return PALETTE.ice;
      case '=': return PALETTE.chasm;
      case '>': return PALETTE.trail;
      case 'x': return PALETTE.dim;
      case '?': return PALETTE.clue;
      case '$':
      case '%': return PALETTE.quest;
      case '*':
      case '+': return PALETTE.item;
      case 'o': return PALETTE.trail;
      default: return PALETTE.floor;
    }
  }

  // The whole mountain is drawn so the map reads at a glance: tiles in
  // sight are full colour, tiles seen before are dim, tiles never seen are
  // a faint silhouette. Foes and pickups only ever show inside sight.
  function drawMap(state, sight) {
    const p = state.player;
    context.font = MAP_FONT;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const dist = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));
        const inSight = dist <= sight;
        const seen = inSight || (state.seen && state.seen.has(`${x},${y}`));
        const px = MAP_X + x * CELL_W + CELL_W / 2;
        const py = MAP_Y + y * CELL_H + CELL_H / 2;
        context.globalAlpha = inSight ? 1 : seen ? 0.45 : 0.16;
        if (inSight) {
          const foe = state.foes.find((f) => f.x === x && f.y === y);
          if (foe) {
            context.fillStyle = PALETTE[foe.kind === 'wolf' ? 'wolf' : foe.kind === 'bandit' ? 'bandit' : foe.kind === 'wraith' ? 'wraith' : 'beast'];
            context.fillText(FOES[foe.kind].glyph, px, py);
            continue;
          }
          if (x === p.x && y === p.y) {
            context.fillStyle = PALETTE.player;
            context.fillText('@', px, py);
            continue;
          }
          const item = state.items.find((i) => i.x === x && i.y === y);
          if (item) {
            const glyph = item.kind === 'herb' ? '+' : item.kind === 'oil' ? 'o' : '*';
            context.fillStyle = glyphColor(glyph);
            context.fillText(glyph, px, py);
            continue;
          }
        }
        if (x === p.x && y === p.y) {
          context.globalAlpha = 1;
          context.fillStyle = PALETTE.player;
          context.fillText('@', px, py);
          continue;
        }
        let glyph = state.grid[y][x];
        // The clue, the relic and the idol are secrets until seen up close.
        if (!inSight && (glyph === '?' || glyph === '$' || glyph === '%')) glyph = '.';
        context.fillStyle = glyphColor(glyph);
        context.fillText(glyph, px, py);
      }
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, sight, encounter) {
    const x = HUD_X;
    const w = HUD_W;
    panel(x, MAP_Y, w, 716, PALETTE.hudBorder);
    let y = MAP_Y + 28;
    const lx = x + 16;
    const lineH = 21;

    text('WHEN THE MOUNTAIN CALLS', lx, y, HUD_FONT, PALETTE.quest);
    y += lineH + 8;
    context.strokeStyle = PALETTE.hudBorder;
    context.beginPath();
    context.moveTo(lx, y);
    context.lineTo(x + w - 16, y);
    context.stroke();
    y += 12;

    const regionIndex = regionAt(state.player.x, state.player.y);
    const regionName = REGIONS[regionIndex].name;
    text(`SEED ${state.seed}`, lx, y, HUD_FONT, PALETTE.text);
    y += lineH;
    text(`REGION ${regionIndex + 1}/9  ${regionName}`, lx, y, HUD_FONT, PALETTE.text);
    y += lineH;
    text(REGIONS[regionIndex].note, lx, y, HUD_SMALL, PALETTE.muted);
    y += lineH + 6;

    text('QUEST', lx, y, HUD_SMALL, PALETTE.muted);
    y += lineH - 4;
    for (const line of wrap(state.quest.verb, 40)) {
      text(line, lx, y, HUD_FONT, PALETTE.text);
      y += lineH;
    }
    y += 4;
    text('CLUE', lx, y, HUD_SMALL, PALETTE.muted);
    y += lineH - 4;
    const clueText = state.clue.found ? state.quest.clue : '??? — a stone tablet waits somewhere in the pass.';
    for (const line of wrap(clueText, 40)) {
      text(line, lx, y, HUD_FONT, state.clue.found ? PALETTE.good : PALETTE.muted);
      y += lineH;
    }
    y += 4;
    text('GEAR', lx, y, HUD_SMALL, PALETTE.muted);
    y += lineH - 4;
    const gearText = state.gear.length === 0 ? 'none yet — search the pass' : state.gear.join(', ');
    for (const line of wrap(gearText, 40)) {
      text(line, lx, y, HUD_FONT, PALETTE.text);
      y += lineH;
    }
    y += 4;

    const p = state.player;
    const hpBar = '█'.repeat(Math.ceil((p.hp / p.maxHp) * 10)) + '░'.repeat(10 - Math.ceil((p.hp / p.maxHp) * 10));
    text(`HP ${p.hp}/${p.maxHp} ${hpBar}`, lx, y, HUD_FONT, p.hp <= 6 ? PALETTE.warn : PALETTE.text);
    y += lineH;
    text(`WEAPON ${p.weapon} (${p.weapon === 'axe' ? '5 dmg, slow' : '2 dmg, quick'})`, lx, y, HUD_FONT, PALETTE.text);
    y += lineH;
    text(`OIL x${p.oil}   HERBS x${p.herbs}   TORCH ${p.torch ? 'LIT' : 'dark'}`, lx, y, HUD_FONT, PALETTE.text);
    y += lineH;
    text(`TURNS ${state.turns}   KILLS ${state.kills}   REGIONS ${state.visited.length}/9`, lx, y, HUD_FONT, PALETTE.text);
    y += lineH + 4;
    text(
      state.returning ? 'PATH: RETURN — get to the Pine Gate (>)' : 'PATH: ASCEND — reach the Summit (region 9)',
      lx, y, HUD_FONT, state.returning ? PALETTE.warn : PALETTE.good,
    );
    y += lineH + 6;

    if (encounter) {
      const boxH = 148;
      panel(x + 10, y, w - 20, boxH, PALETTE.warn);
      let ey = y + 24;
      const def = FOES[encounter.kind];
      text(`ENCOUNTER: ${def.name} (HP ${encounter.hp}) blocks the way!`, x + 22, ey, HUD_FONT, PALETTE.warn);
      ey += lineH + 2;
      text('CHOICE — how do you fight it?', x + 22, ey, HUD_SMALL, PALETTE.text);
      ey += lineH;
      text('bump: strike (dagger 2 / axe 5, slow)', x + 22, ey, HUD_SMALL, PALETTE.text);
      ey += lineH - 2;
      text(`F: throw oil (6 dmg + burn) — ${p.oil} left`, x + 22, ey, HUD_SMALL, PALETTE.text);
      ey += lineH - 2;
      text('T: torch — wraiths fear it, wolves smell it', x + 22, ey, HUD_SMALL, PALETTE.text);
      ey += lineH - 2;
      text('. : wait — lure it into the choke point', x + 22, ey, HUD_SMALL, PALETTE.text);
      ey += lineH - 2;
      text('arrows: step back — retreat, sneak past', x + 22, ey, HUD_SMALL, PALETTE.text);
      y += boxH + 10;
    }

    // Message log, newest first.
    text('THE PASS SPEAKS', lx, y, HUD_SMALL, PALETTE.muted);
    y += lineH - 2;
    for (const message of state.log.slice(0, 4)) {
      for (const line of wrap(message, 40)) {
        text(line, lx, y, HUD_SMALL, PALETTE.muted);
        y += 17;
      }
      y += 2;
    }
  }

  function drawBottomBar() {
    text(
      'Move: arrows / WASD / HJKL · Wait: . · Torch: T · Oil: F · Herbs: H · Weapons: 1 / 2 · Bell: U',
      14, VIEW_H - 10, HUD_SMALL, PALETTE.muted,
    );
    text('Original ASCII art — no external assets', VIEW_W - 14, VIEW_H - 10, HUD_SMALL, PALETTE.muted, 'right');
  }

  const MOUNTAIN = [
    '          /\\',
    '         /  \\        /\\',
    '        / /\\ \\      /  \\',
    '       / /  \\ \\    / /\\ \\',
    '      /_/    \\_\\  /_/  \\_\\',
  ];

  function drawTitle(state) {
    context.fillStyle = PALETTE.bg;
    context.fillRect(0, 0, VIEW_W, VIEW_H);
    let y = 130;
    for (const line of MOUNTAIN) {
      text(line, VIEW_W / 2, y, '28px "Courier New", monospace', PALETTE.snow, 'center');
      y += 34;
    }
    y += 30;
    text('WHEN THE MOUNTAIN CALLS', VIEW_W / 2, y, TITLE_FONT, PALETTE.quest, 'center');
    y += 60;
    text('An original ASCII roguelike — nine regions, one quest, one @.', VIEW_W / 2, y, HUD_FONT, PALETTE.text, 'center');
    y += 30;
    text(`SEED ${state.seed}   ·   QUEST: ${state.quest.verb}`, VIEW_W / 2, y, HUD_FONT, PALETTE.text, 'center');
    y += 30;
    text('Climb to the Summit. Mind your gear: torches, rope, crampons and cloak', VIEW_W / 2, y, HUD_FONT, PALETTE.muted, 'center');
    y += 26;
    text('open the way — and the way back will have changed.', VIEW_W / 2, y, HUD_FONT, PALETTE.muted, 'center');
    y += 56;
    text('Press ENTER to climb', VIEW_W / 2, y, HUD_FONT, PALETTE.quest, 'center');
    y += 34;
    text('Arrows / WASD move · . wait · T torch · F oil · H herbs · 1 / 2 weapons', VIEW_W / 2, y, HUD_SMALL, PALETTE.muted, 'center');
    y += 26;
    text('Original ASCII art — no external assets', VIEW_W / 2, y, HUD_SMALL, PALETTE.muted, 'center');
  }

  function drawEnd(state) {
    context.fillStyle = 'rgba(13, 15, 20, 0.82)';
    context.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 760;
    const h = 400;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;
    panel(x, y, w, h, state.won ? PALETTE.good : PALETTE.warn);
    let cy = y + 70;
    text(state.won ? 'YOU MADE IT DOWN' : 'THE MOUNTAIN KEEPS YOU', VIEW_W / 2, cy, '34px "Courier New", monospace', state.won ? PALETTE.good : PALETTE.warn, 'center');
    cy += 46;
    const outcome = state.won
      ? `${state.quest.verb} — done, and you walked back out of the pass alive.`
      : `You died — ${state.deathCause}. Quest: ${state.quest.verb} — ${state.questDone ? 'finished, but you never made it home' : 'unfinished'}.`;
    for (const line of wrap(outcome, 52)) {
      text(line, VIEW_W / 2, cy, HUD_FONT, PALETTE.text, 'center');
      cy += 24;
    }
    cy += 14;
    text(
      `SEED ${state.seed} · TURNS ${state.turns} · KILLS ${state.kills} · REGIONS ${state.visited.length}/9 · GEAR ${state.gear.length === 0 ? 'none' : state.gear.join(', ')}`,
      VIEW_W / 2, cy, HUD_SMALL, PALETTE.muted, 'center',
    );
    cy += 40;
    text('Press R to climb again', VIEW_W / 2, cy, HUD_FONT, PALETTE.quest, 'center');
    cy += 30;
    text('Original ASCII art — no external assets', VIEW_W / 2, cy, HUD_SMALL, PALETTE.muted, 'center');
  }

  /** Paint one frame: the map and HUD, or a title / end screen over them. */
  function draw(state, screen, sight, encounter) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.bg;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawMap(state, screen === SCREEN_OVER ? 99 : sight);
    drawHud(state, sight, screen === SCREEN_PLAY ? encounter : null);
    drawBottomBar();
    if (screen === SCREEN_OVER) drawEnd(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
