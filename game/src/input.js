// input.js — keyboard input for a turn-based roguelike. Every press is one
// action, queued and taken once by the main loop, so a press between two
// frames is never lost and never counted twice. Arrow keys, WASD and HJKL
// all move; the rest are the roguelike verbs.
export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;

const MOVES = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  KeyH: { x: -1, y: 0 },
  KeyJ: { x: 0, y: 1 },
  KeyK: { x: 0, y: -1 },
  KeyL: { x: 1, y: 0 },
};

const CONFIRM = new Set(['Enter', 'Space']);
const RESTART = new Set(['KeyR']);
const WAIT = new Set(['Period', 'NumpadDecimal']);
const TORCH = new Set(['KeyT']);
const OIL = new Set(['KeyF']);
const HERB = new Set(['KeyH']);
const BELL = new Set(['KeyU']);
const DAGGER = new Set(['Digit1']);
const AXE = new Set(['Digit2']);

export function createInput() {
  const moves = [];
  const verbs = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (MOVES[event.code]) {
      moves.push(MOVES[event.code]);
    } else if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
    } else if (RESTART.has(event.code)) {
      actions |= ACTION_RESTART;
    } else if (WAIT.has(event.code)) {
      verbs.push('wait');
    } else if (TORCH.has(event.code)) {
      verbs.push('torch');
    } else if (OIL.has(event.code)) {
      verbs.push('oil');
    } else if (HERB.has(event.code)) {
      verbs.push('herb');
    } else if (BELL.has(event.code)) {
      verbs.push('bell');
    } else if (DAGGER.has(event.code)) {
      verbs.push('dagger');
    } else if (AXE.has(event.code)) {
      verbs.push('axe');
    } else {
      return;
    }
    event.preventDefault();
  });

  return {
    /** The queued moves, oldest first; the caller drains them. */
    takeMoves() {
      return moves.splice(0, moves.length);
    },
    /** The queued one-shot verbs (wait, torch, oil, herb, bell, weapons). */
    takeVerbs() {
      return verbs.splice(0, verbs.length);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
