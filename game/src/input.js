// Keyboard, mouse and touch input for the tactics board.
// The game reads a direction (cursor steps) and a queue of one-shot
// actions each frame; the world decides what each action means.
// Mouse/touch clicks land on board tiles or on the side-panel buttons.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_CANCEL = 2;
export const ACTION_END_TURN = 4;
export const ACTION_PAUSE = 8;
export const ACTION_HELP = 16;
export const ACTION_MUTE = 32;
export const ACTION_CYCLE = 64;
export const ACTION_WAIT = 128;

export function createInput(canvas, stateForClick) {
  let actions = 0;
  let direction = { dx: 0, dy: 0 };
  let click = null;

  const keyMap = {
    ArrowUp: { dx: 0, dy: -1 },
    ArrowDown: { dx: 0, dy: 1 },
    ArrowLeft: { dx: -1, dy: 0 },
    ArrowRight: { dx: 1, dy: 0 },
    KeyW: { dx: 0, dy: -1 },
    KeyS: { dx: 0, dy: 1 },
    KeyA: { dx: -1, dy: 0 },
    KeyD: { dx: 1, dy: 0 },
  };

  function onKeyDown(event) {
    const dir = keyMap[event.code];
    if (dir) {
      direction = dir;
      event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'Enter':
        // Enter confirms: select the unit under the cursor, or act on it.
        actions |= ACTION_CONFIRM;
        event.preventDefault();
        break;
      case 'Space':
        // Space ends the turn during play (and starts the game on the
        // title screen); the caller reads it as ACTION_END_TURN.
        actions |= ACTION_END_TURN;
        event.preventDefault();
        break;
      case 'Escape':
        actions |= ACTION_CANCEL;
        event.preventDefault();
        break;
      case 'KeyE':
        actions |= ACTION_END_TURN;
        break;
      case 'KeyP':
        actions |= ACTION_PAUSE;
        break;
      case 'KeyH':
        actions |= ACTION_HELP;
        break;
      case 'KeyM':
        actions |= ACTION_MUTE;
        break;
      case 'Tab':
        actions |= ACTION_CYCLE;
        event.preventDefault();
        break;
      case 'KeyX':
        actions |= ACTION_WAIT;
        break;
      default:
        break;
    }
  }

  function tileFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const x = Math.floor((px - BOARD_X) / TILE);
    const y = Math.floor((py - BOARD_Y) / TILE);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  }

  function onPointer(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const cx = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((event.clientY - rect.top) / rect.height) * canvas.height;
    click = { tile: tileFromEvent(event), cx, cy };
  }

  window.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    direction() {
      const taken = direction;
      direction = { dx: 0, dy: 0 };
      return taken;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    // The raw pointer position of the last click, in canvas coordinates,
    // for hit-testing the side-panel buttons.
    clickPoint() {
      return click ? { x: click.cx, y: click.cy } : null;
    },
    stateForClick,
  };
}
