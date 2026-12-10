// main.js — boot and the one loop. The game is turn-based: every key press is
// one turn in the world, and the renderer repaints after each turn. The game
// moves between three screens: title, play and over.
//
// ?seed=N fixes the mountain. ?shot=start|encounter|return|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

let world = createWorld(seed);
let screen = SCREEN_TITLE;

// What the playtest driver and the screenshot check read.
window.__game = {
  get state() {
    return world.state;
  },
  get screen() {
    return screen;
  },
  get seed() {
    return seed;
  },
  restart() {
    world = createWorld(seed);
    screen = SCREEN_TITLE;
    draw();
  },
};

function encounter() {
  if (screen !== SCREEN_PLAY) return null;
  return world.adjacentFoe();
}

function draw() {
  renderer.draw(world.state, screen, world.sightRadius(), encounter());
  const p = world.state.player;
  status.textContent =
    screen === SCREEN_TITLE
      ? `When the Mountain Calls. Seed ${seed}. Quest: ${world.state.quest.verb}. Press Enter to climb.`
      : screen === SCREEN_OVER
        ? world.state.won
          ? `You made it down. Quest complete in ${world.state.turns} turns.`
          : `You died: ${world.state.deathCause}.`
        : `Region ${world.currentRegion() + 1} of 9. HP ${p.hp} of ${p.maxHp}. ${world.state.quest.verb}.`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();

  function startGame() {
    screen = SCREEN_PLAY;
    draw();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      world = createWorld(seed);
      screen = SCREEN_PLAY;
      draw();
    }
    if (screen !== SCREEN_PLAY) return;
    for (const move of input.takeMoves()) world.playerMove(move.x, move.y);
    for (const verb of input.takeVerbs()) {
      if (verb === 'wait') world.playerWait();
      else if (verb === 'torch') world.toggleTorch();
      else if (verb === 'oil') world.throwOil();
      else if (verb === 'herb') world.useHerb();
      else if (verb === 'bell') world.useBell();
      else if (verb === 'dagger') world.switchWeapon('dagger');
      else if (verb === 'axe') world.switchWeapon('axe');
    }
    if (world.state.over) screen = SCREEN_OVER;
    draw();
  }

  // Keys are turns, not frames: poll the queues often and repaint on change.
  setInterval(handleActions, 30);
  draw();
}

if (shot) runShot(shot);
else runGame();
