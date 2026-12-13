// Boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between six screens: title, play, paused, help, defeat and
// victory. Sound effects answer the world's events.
//
// ?seed=N fixes the random source. ?shot=start|battle|ability|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  aliveUnits, attackSelected, createWorld, endPlayerTurn,
  EVENT_AI_ATTACK, EVENT_KILL, EVENT_MISSION_CLEAR,
  EVENT_SCORCH, healSelected,
  moveSelected, reachableTiles, resetRun, selectUnit, selectedUnit,
  step, targetsInRange, unitAt, waitSelected,
} from './tactics.js';
import {
  ACTION_CANCEL, ACTION_CONFIRM, ACTION_CYCLE, ACTION_END_TURN,
  ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_WAIT, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, panelButtons, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED,
  SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
void createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object') {
      return { score: Number(parsed.score) || 0, kills: Number(parsed.kills) || 0 };
    }
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
  return { score: 0, kills: 0 };
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off: the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The same play-test hook as the live game, so a shot page can be inspected too.
  window.__tactics = {
    get state() {
      return world.state;
    },
    get screen() {
      return scene.screen;
    },
    world,
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let helpReturn = SCREEN_PLAY;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    resetRun(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Move your squad and drive the enemy off the field.');
  }

  function finishRun(won) {
    const state = world.state;
    if (won) {
      const isBest = state.score > best.score;
      if (isBest) {
        best = { score: state.score, kills: state.kills };
        saveBest(best);
      }
      screen = SCREEN_WIN;
      audio.win();
      announce(`Victory! Score ${state.score}, ${state.kills} kills.`);
    } else {
      screen = SCREEN_OVER;
      audio.over();
      announce(`Defeat on mission ${state.missionIndex + 1}. Score ${state.score}.`);
    }
  }

  // What Enter (or a click) does on the tile under the cursor: select a
  // unit, walk the selected unit there, strike an enemy there, or heal
  // an ally there — in that order of preference.
  function actOnTile(x, y) {
    const state = world.state;
    if (state.phase !== 'player' || state.anim) return;
    const unit = selectedUnit(state);
    const clicked = unitAt(state, x, y);
    if (clicked && clicked.side === 'player' && (!unit || clicked.id !== unit.id)) {
      if (!clicked.moved || !clicked.acted) {
        selectUnit(state, clicked);
        audio.select();
        announce(`${clicked.name} selected.`);
      }
      return;
    }
    if (!unit) {
      state.cursor = { x, y };
      return;
    }
    if (clicked && clicked.side === 'enemy') {
      const result = attackSelected(state, clicked);
      if (result.ok) {
        audio.attack();
        if (result.ranged) audio.shoot();
        if (result.killed) audio.hit();
        if (state.runOver) finishRun(state.runWon);
      }
      return;
    }
    if (clicked && clicked.side === 'player' && unit.heal > 0) {
      const result = healSelected(state, clicked);
      if (result.ok) {
        audio.heal();
        announce(`${unit.name} healed ${clicked.name}.`);
      }
      return;
    }
    const reach = reachableTiles(state, unit);
    if (reach.has(`${x},${y}`)) {
      const result = moveSelected(state, x, y);
      if (result.ok) audio.move();
      return;
    }
    state.cursor = { x, y };
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    const state = world.state;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startRun();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    for (const button of panelButtons()) {
      if (click.cx >= button.x && click.cx <= button.x + button.w
        && click.cy >= button.y && click.cy <= button.y + button.h) {
        if (button.id === 'end') endTurn();
        else if (button.id === 'wait') {
          if (waitSelected(state)) audio.move();
        }
        return;
      }
    }
    if (click.tile) {
      state.cursor = { x: click.tile.x, y: click.tile.y };
      actOnTile(click.tile.x, click.tile.y);
    }
  }

  function endTurn() {
    const state = world.state;
    if (screen !== SCREEN_PLAY || state.phase !== 'player' || state.anim) return;
    endPlayerTurn(state);
    audio.turn();
    announce('The enemy moves.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMuted();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) {
        screen = helpReturn;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        helpReturn = screen;
        screen = SCREEN_HELP;
        announce('Help. Press H to go back.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_END_TURN) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startRun();
      else if (screen === SCREEN_PLAY) endTurn();
      return;
    }
    if (actions & ACTION_CANCEL) {
      if (screen === SCREEN_PLAY) {
        selectUnit(world.state, null);
        announce('Selection cleared.');
      }
      return;
    }
    if (actions & ACTION_CYCLE) {
      if (screen === SCREEN_PLAY) {
        const ready = aliveUnits(world.state, 'player').filter((u) => !u.moved || !u.acted);
        if (ready.length > 0) {
          const current = selectedUnit(world.state);
          const idx = current ? ready.findIndex((u) => u.id === current.id) : -1;
          const next = ready[(idx + 1) % ready.length];
          selectUnit(world.state, next);
          audio.select();
        }
      }
      return;
    }
    if (actions & ACTION_WAIT) {
      if (screen === SCREEN_PLAY && waitSelected(world.state)) audio.move();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startRun();
      else if (screen === SCREEN_PLAY) actOnTile(world.state.cursor.x, world.state.cursor.y);
    }
  }

  function handleKeys() {
    const dir = input.direction();
    if ((dir.dx !== 0 || dir.dy !== 0) && screen === SCREEN_PLAY) {
      const state = world.state;
      state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + dir.dx));
      state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + dir.dy));
    }
  }

  function stepWorld() {
    const state = world.state;
    if (screen !== SCREEN_PLAY) return;
    const events = step(state, STEP);
    if (events & EVENT_AI_ATTACK) audio.attack();
    if (events & EVENT_SCORCH) audio.scorch();
    if (events & EVENT_KILL) audio.hit();
    if (events & EVENT_MISSION_CLEAR) audio.levelClear();
    if (state.runOver) finishRun(state.runWon);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleKeys();
    handleClick();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepWorld();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  window.__tactics = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    world,
    startRun,
  };

  announce('Emberfall Tactics. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
