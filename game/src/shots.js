// The screenshot scenes behind ?shot=start|battle|ability|win. Each one
// plays the real rules forward from a fresh world, steered by a greedy
// autopilot (heal first, strike what is in range, otherwise walk to the
// tile nearest an enemy), so the frame is what a short game really looks
// like and the same seed always gives the same frame. A staging safety
// net revives a fallen player unit, so a scene is never cut short — the
// finished frame is a real won run.

import { MISSIONS, STEP } from './config.js';
import {
  aliveUnits, attackSelected, endPlayerTurn, healTargetsInRange,
  healSelected, loadMission, manhattan, moveSelected, reachableTiles,
  selectUnit, step, targetsInRange, unitAt, waitSelected,
} from './tactics.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

// One autopilot beat: issue the next sensible action for the next player
// unit with something left to do, then advance the world one step.
function autoStep(world) {
  const state = world.state;
  if (state.anim || state.missionClearTimer > 0 || state.phase !== 'player') {
    step(state, STEP);
    return;
  }
  const unit = aliveUnits(state, 'player').find((u) => !u.moved || !u.acted);
  if (!unit) {
    endPlayerTurn(state);
    step(state, STEP);
    return;
  }
  selectUnit(state, unit);
  if (unit.heal > 0 && !unit.acted) {
    const allies = healTargetsInRange(state, unit);
    if (allies.length > 0) {
      healSelected(state, allies[0]);
      step(state, STEP);
      return;
    }
  }
  if (!unit.acted) {
    const targets = targetsInRange(state, unit);
    if (targets.length > 0) {
      attackSelected(state, targets[0]);
      step(state, STEP);
      return;
    }
  }
  if (!unit.moved) {
    const foes = aliveUnits(state, 'enemy');
    const reach = reachableTiles(state, unit);
    let best = null;
    let bestScore = Infinity;
    for (const tile of reach.values()) {
      let nearest = Infinity;
      let inStrike = false;
      for (const foe of foes) {
        const d = manhattan(tile.x, tile.y, foe.x, foe.y);
        if (d < nearest) nearest = d;
        if (d <= unit.range) inStrike = true;
      }
      const score = nearest - (inStrike ? 100 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = tile;
      }
    }
    if (best) {
      moveSelected(state, best.x, best.y);
      step(state, STEP);
      return;
    }
  }
  waitSelected(state);
  step(state, STEP);
}

// A fallen player unit gets back up during staging, so a scene is never
// cut short by one bad round.
function keepAlive(state) {
  for (const unit of state.units) {
    if (unit.side === 'player' && !unit.alive) {
      unit.alive = true;
      unit.hp = unit.maxHp;
    }
  }
}

// Play until `done(state)` is true or the step budget runs out.
function playUntil(world, done, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (done(world.state)) return true;
    keepAlive(world.state);
    autoStep(world);
  }
  return done(world.state);
}

// The mage's splash: a target with a living enemy standing beside it.
function splashChance(state) {
  const mage = aliveUnits(state, 'player').find((u) => u.type === 'mage' && !u.acted);
  if (!mage) return null;
  for (const target of targetsInRange(state, mage)) {
    for (const dir of [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]) {
      const other = unitAt(state, target.x + dir.dx, target.y + dir.dy);
      if (other && other.side === 'enemy' && other.alive) return { mage, target };
    }
  }
  return null;
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'battle') {
    loadMission(state, 2);
    // Two full rounds of real play: units bloodied, the log filling,
    // the board mid-fight — then select the knight so its ranges show.
    playUntil(world, (s) => s.round >= 3 && s.phase === 'player', 30000);
    const knight = aliveUnits(state, 'player').find((u) => u.type === 'knight');
    if (knight) selectUnit(state, knight);
    return { screen: SCREEN_PLAY, best: { score: 0, kills: 0 } };
  }
  if (name === 'ability') {
    loadMission(state, 3);
    // Play until the mage can catch two enemies in one blast, then fire
    // it and freeze a few frames later, damage numbers still in the air.
    let fired = false;
    for (let i = 0; i < 40000 && !fired; i += 1) {
      keepAlive(state);
      if (state.phase === 'player' && !state.anim) {
        const chance = splashChance(state);
        if (chance) {
          selectUnit(state, chance.mage);
          attackSelected(state, chance.target);
          fired = true;
          break;
        }
      }
      autoStep(world);
    }
    if (!fired) {
      // Fallback: any mage attack, so the frame still shows a strike.
      const mage = aliveUnits(state, 'player').find((u) => u.type === 'mage');
      if (mage) {
        selectUnit(state, mage);
        const targets = targetsInRange(state, mage);
        if (targets.length > 0) attackSelected(state, targets[0]);
      }
    }
    for (let i = 0; i < 8; i += 1) step(state, STEP);
    return { screen: SCREEN_PLAY, best: { score: 0, kills: 0 } };
  }
  if (name === 'win') {
    loadMission(state, 0);
    playUntil(world, (s) => s.runOver && s.runWon, 90000);
    for (let i = 0; i < 200; i += 1) step(state, STEP);
    const won = state.runOver && state.runWon;
    return {
      screen: won ? SCREEN_WIN : SCREEN_PLAY,
      best: { score: state.score, kills: state.kills },
    };
  }
  // start: the title screen over mission 1, the knight already selected
  // so its move range glows behind the title.
  loadMission(state, 0);
  const knight = aliveUnits(state, 'player').find((u) => u.type === 'knight');
  if (knight) selectUnit(state, knight);
  return { screen: SCREEN_TITLE, best: { score: 0, kills: 0 } };
}
