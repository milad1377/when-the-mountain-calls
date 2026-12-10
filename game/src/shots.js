// shots.js — the screenshot scenes behind ?shot=start|encounter|return|end.
// Each one plays the real rules forward from a fresh world with a scripted
// purpose, so the frame is what a real game really looks like and the same
// seed always gives the same frame.
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

// Walk the real move rules toward a target, re-planning the BFS path after
// every step: foes wander into the way, so a plan made once goes stale.
function walkTo(world, tx, ty) {
  const state = world.state;
  for (let guard = 0; guard < 200 && !state.over; guard += 1) {
    const p = state.player;
    if (p.x === tx && p.y === ty) return true;
    const path = world.findPath(p.x, p.y, tx, ty);
    if (!path || path.length === 0) return false;
    const step = path[0];
    const moved = world.playerMove(step.x - p.x, step.y - p.y);
    if (!moved) {
      // Blocked by a gate or a foe that stepped in: re-plan next round.
      const retry = world.findPath(p.x, p.y, tx, ty);
      if (!retry || retry.length === 0) return false;
    }
    // A bumped foe costs the turn but leaves the walk where it is; the next
    // round re-plans from there.
  }
  return state.player.x === tx && state.player.y === ty;
}

// Find the tile adjacent to `target` that the player can stand on and reach.
function approachTile(world, target) {
  const state = world.state;
  let bestPath = null;
  for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
    const x = target.x + d.x;
    const y = target.y + d.y;
    const tile = world.tileAt(x, y);
    if (tile === '#' || tile === 'T') continue;
    if (world.foeAt(x, y)) continue;
    const path = world.findPath(state.player.x, state.player.y, x, y);
    if (path && (bestPath === null || path.length < bestPath.length)) bestPath = path;
  }
  return bestPath;
}

/**
 * Stage the encounter scene: fetch the torch, light it, then walk up to the
 * nearest wolf and stop beside it, so the frame shows an ordinary encounter
 * with its choices on screen.
 */
function stageEncounter(world) {
  const state = world.state;
  const torch = state.items.find((i) => i.kind === 'torch');
  if (torch) walkTo(world, torch.x, torch.y);
  if (!state.over && state.gear.includes('torch') && !state.player.torch) world.toggleTorch();
  // Nearest wolf, by BFS distance.
  let best = null;
  let bestLen = Infinity;
  for (const foe of state.foes) {
    if (foe.kind !== 'wolf') continue;
    const path = approachTile(world, foe);
    if (path && path.length < bestLen) {
      best = foe;
      bestLen = path.length;
    }
  }
  if (best) {
    // Walk toward the wolf until adjacent (or the walk stalls on a fight).
    for (let guard = 0; guard < 200 && !state.over; guard += 1) {
      if (world.adjacentFoe()) break;
      const path = approachTile(world, best);
      if (!path || path.length === 0) break;
      const step = path[0];
      world.playerMove(step.x - state.player.x, step.y - state.player.y);
    }
  }
  // If the walk ended beside a wolf, make sure the torch is lit for the
  // shot: the encounter panel is what matters, and light shows the foe.
  if (!state.over && state.gear.includes('torch') && !state.player.torch) world.toggleTorch();
  return { screen: SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (start, encounter, return or end; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'encounter') return stageEncounter(world);
  if (name === 'return') {
    world.stageReturn();
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.stageDeath();
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_PLAY };
}
