// Emberfall Tactics — the world: missions, movement, combat and the AI.
// A round is one player phase (every living player unit may move once and
// act once) followed by one AI phase (every living enemy moves and acts).
// The AI is greedy but honest: it walks to the nearest player unit and
// strikes the weakest target it can reach.

import {
  COLS, EMBER_DAMAGE, FOREST_DEFENCE, MISSIONS, ROWS, STEP,
  TERRAIN_EMBER, TERRAIN_FOREST, TERRAIN_ROCK, UNIT_TYPES,
} from './config.js';

export const EVENT_AI_MOVE = 1;
export const EVENT_AI_ATTACK = 2;
export const EVENT_KILL = 4;
export const EVENT_SCORCH = 8;
export const EVENT_MISSION_CLEAR = 16;
export const EVENT_OVER = 32;
export const EVENT_HEAL = 64;

export const PHASE_PLAYER = 'player';
export const PHASE_AI = 'ai';

export function keyOf(x, y) {
  return `${x},${y}`;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function cloneTerrain(rows) {
  return rows.map((row) => row.split(''));
}

export function createWorld() {
  const state = {
    missionIndex: 0,
    terrain: [],
    units: [],
    round: 1,
    phase: PHASE_PLAYER,
    selectedId: null,
    cursor: { x: 5, y: 7 },
    log: [],
    floats: [],
    anim: null,
    score: 0,
    kills: 0,
    damageDealt: 0,
    turnsTaken: 0,
    missionClearTimer: 0,
    clearBanner: '',
    winner: null,
    runOver: false,
    runWon: false,
    elapsed: 0,
    aiQueue: [],
    aiTimer: 0,
    nextUnitId: 1,
  };
  loadMission(state, 0);
  return { state, rng: null };
}

export function loadMission(state, index) {
  const mission = MISSIONS[index];
  state.missionIndex = index;
  state.terrain = cloneTerrain(mission.terrain);
  state.units = [];
  state.nextUnitId = 1;
  for (const [type, x, y] of mission.player) state.units.push(spawnUnit(state, type, x, y));
  for (const [type, x, y] of mission.enemy) state.units.push(spawnUnit(state, type, x, y));
  state.round = 1;
  state.phase = PHASE_PLAYER;
  state.selectedId = null;
  state.cursor = { x: mission.player[0][1], y: mission.player[0][2] };
  state.missionClearTimer = 0;
  state.clearBanner = '';
  state.aiQueue = [];
  state.aiTimer = 0;
  state.anim = null;
  pushLog(state, `Mission ${index + 1}: ${mission.name} — ${mission.brief}`);
}

function spawnUnit(state, type, x, y) {
  const def = UNIT_TYPES[type];
  const unit = {
    id: state.nextUnitId,
    type,
    name: def.name,
    glyph: def.glyph,
    side: def.side,
    color: def.color,
    x,
    y,
    hp: def.hp,
    maxHp: def.hp,
    move: def.move,
    range: def.range,
    dmg: def.dmg,
    def: def.def,
    heal: def.heal,
    splash: Boolean(def.splash),
    moved: false,
    acted: false,
    alive: true,
  };
  state.nextUnitId += 1;
  return unit;
}

export function resetRun(world) {
  const state = world.state;
  state.score = 0;
  state.kills = 0;
  state.damageDealt = 0;
  state.turnsTaken = 0;
  state.elapsed = 0;
  state.winner = null;
  state.runOver = false;
  state.runWon = false;
  state.log = [];
  state.floats = [];
  loadMission(state, 0);
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return TERRAIN_ROCK;
  return state.terrain[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

export function aliveUnits(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

export function defenceOf(state, unit) {
  let defence = unit.def;
  if (terrainAt(state, unit.x, unit.y) === TERRAIN_FOREST) defence += FOREST_DEFENCE;
  return defence;
}

export function pushLog(state, message) {
  state.log.unshift(message);
  if (state.log.length > 6) state.log.length = 6;
}

function pushFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1 });
}

// ---- movement -------------------------------------------------------------

// Every tile the unit can walk to this turn, with the path that gets
// there. Rocks and other units block; ember and forest do not.
export function reachableTiles(state, unit) {
  const start = keyOf(unit.x, unit.y);
  const dist = new Map([[start, 0]]);
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y }];
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = dist.get(keyOf(cur.x, cur.y));
    if (d >= unit.move) continue;
    for (const dir of [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (terrainAt(state, nx, ny) === TERRAIN_ROCK) continue;
      if (unitAt(state, nx, ny)) continue;
      const key = keyOf(nx, ny);
      if (dist.has(key)) continue;
      dist.set(key, d + 1);
      parent.set(key, keyOf(cur.x, cur.y));
      queue.push({ x: nx, y: ny });
    }
  }
  dist.delete(start);
  const out = new Map();
  for (const [key, d] of dist) {
    const [x, y] = key.split(',').map(Number);
    const path = [];
    let k = key;
    while (k !== start) {
      const [px, py] = k.split(',').map(Number);
      path.unshift({ x: px, y: py });
      k = parent.get(k);
    }
    out.set(key, { x, y, dist: d, path });
  }
  return out;
}

// Enemy units the unit could strike from where it stands (or from a
// tile it could move to — the caller checks that separately).
export function targetsInRange(state, unit, fromX = unit.x, fromY = unit.y) {
  const foes = aliveUnits(state, unit.side === 'player' ? 'enemy' : 'player');
  return foes.filter((foe) => manhattan(fromX, fromY, foe.x, foe.y) <= unit.range);
}

// Allies the cleric could heal from where it stands.
export function healTargetsInRange(state, unit, fromX = unit.x, fromY = unit.y) {
  if (unit.heal <= 0) return [];
  return aliveUnits(state, unit.side)
    .filter((ally) => ally.id !== unit.id && ally.hp < ally.maxHp)
    .filter((ally) => manhattan(fromX, fromY, ally.x, ally.y) <= unit.range);
}

// ---- player actions -------------------------------------------------------

export function selectUnit(state, unit) {
  state.selectedId = unit ? unit.id : null;
  if (unit) state.cursor = { x: unit.x, y: unit.y };
}

export function selectedUnit(state) {
  return state.units.find((u) => u.id === state.selectedId && u.alive) ?? null;
}

export function moveSelected(state, x, y) {
  const unit = selectedUnit(state);
  if (!unit || unit.moved || state.phase !== PHASE_PLAYER) return { ok: false };
  const reach = reachableTiles(state, unit);
  const tile = reach.get(keyOf(x, y));
  if (!tile) return { ok: false };
  unit.moved = true;
  state.anim = {
    unitId: unit.id, fromX: unit.x, fromY: unit.y, toX: x, toY: y,
    t: 0, dur: 0.22 * Math.max(1, tile.path.length), path: tile.path, pathIndex: 0,
  };
  return { ok: true };
}

function applyDamage(state, target, amount, source) {
  const dealt = Math.max(1, amount - defenceOf(state, target));
  target.hp -= dealt;
  state.damageDealt += source.side === 'player' ? dealt : 0;
  if (source.side === 'player') state.score += dealt;
  pushFloat(state, target.x, target.y, `-${dealt}`, '#f87171');
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    state.kills += source.side === 'player' ? 1 : 0;
    if (source.side === 'player') state.score += 100;
    pushLog(state, `${source.name} felled ${target.name}! (+100)`);
    return { killed: true, dealt };
  }
  return { killed: false, dealt };
}

export function attackSelected(state, target) {
  const unit = selectedUnit(state);
  if (!unit || unit.acted || state.phase !== PHASE_PLAYER) return { ok: false };
  if (!targetsInRange(state, unit).some((t) => t.id === target.id)) return { ok: false };
  unit.acted = true;
  const result = applyDamage(state, target, unit.dmg, unit);
  let splashHits = 0;
  if (unit.splash) {
    for (const dir of [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }]) {
      const other = unitAt(state, target.x + dir.dx, target.y + dir.dy);
      if (other && other.side !== unit.side && other.alive) {
        applyDamage(state, other, Math.ceil(unit.dmg / 2), unit);
        splashHits += 1;
      }
    }
  }
  pushLog(state, `${unit.name} struck ${target.name} for ${result.dealt}${splashHits > 0 ? ` (splash ${splashHits})` : ''}.`);
  checkEnd(state);
  return { ok: true, killed: result.killed, splash: splashHits, ranged: unit.range > 1 };
}

export function healSelected(state, ally) {
  const unit = selectedUnit(state);
  if (!unit || unit.acted || unit.heal <= 0 || state.phase !== PHASE_PLAYER) return { ok: false };
  if (!healTargetsInRange(state, unit).some((a) => a.id === ally.id)) return { ok: false };
  unit.acted = true;
  const amount = Math.min(unit.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  pushFloat(state, ally.x, ally.y, `+${amount}`, '#4ade80');
  pushLog(state, `${unit.name} healed ${ally.name} for ${amount}.`);
  return { ok: true, amount };
}

export function waitSelected(state) {
  const unit = selectedUnit(state);
  if (!unit || state.phase !== PHASE_PLAYER) return { ok: false };
  unit.moved = true;
  unit.acted = true;
  pushLog(state, `${unit.name} holds position.`);
  return { ok: true };
}

// ---- turn flow ------------------------------------------------------------

export function endPlayerTurn(state) {
  if (state.phase !== PHASE_PLAYER || state.runOver) return;
  for (const unit of aliveUnits(state, 'player')) {
    unit.moved = true;
    unit.acted = true;
  }
  state.selectedId = null;
  state.phase = PHASE_AI;
  state.turnsTaken += 1;
  state.aiQueue = planAiTurn(state);
  state.aiTimer = 0.45;
  pushLog(state, `— Round ${state.round}: the enemy moves —`);
}

function startPlayerTurn(state) {
  state.round += 1;
  state.phase = PHASE_PLAYER;
  for (const unit of aliveUnits(state, 'player')) {
    unit.moved = false;
    unit.acted = false;
  }
  const first = aliveUnits(state, 'player')[0];
  if (first) {
    state.selectedId = first.id;
    state.cursor = { x: first.x, y: first.y };
  }
  pushLog(state, `— Round ${state.round}: your move —`);
}

// The AI plan: one entry per enemy, each a move and/or an attack, in
// spawn order. An enemy strikes the weakest target in range; otherwise
// it walks to the tile that puts it closest to a player unit (and in
// range, when one exists).
function planAiTurn(state) {
  const queue = [];
  for (const enemy of aliveUnits(state, 'enemy')) {
    const foes = aliveUnits(state, 'player');
    if (foes.length === 0) break;
    const inRange = targetsInRange(state, enemy);
    if (inRange.length > 0) {
      const weakest = [...inRange].sort((a, b) => a.hp - b.hp)[0];
      queue.push({ type: 'attack', unit: enemy, target: weakest });
      continue;
    }
    const reach = reachableTiles(state, enemy);
    let best = null;
    let bestScore = Infinity;
    for (const tile of reach.values()) {
      let nearest = Infinity;
      let inStrike = false;
      for (const foe of foes) {
        const d = manhattan(tile.x, tile.y, foe.x, foe.y);
        if (d < nearest) nearest = d;
        if (d <= enemy.range) inStrike = true;
      }
      const score = nearest - (inStrike ? 100 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = tile;
      }
    }
    if (best) {
      queue.push({ type: 'move', unit: enemy, x: best.x, y: best.y, path: best.path });
      const after = targetsInRange(state, enemy, best.x, best.y);
      if (after.length > 0) {
        const weakest = [...after].sort((a, b) => a.hp - b.hp)[0];
        queue.push({ type: 'attack', unit: enemy, target: weakest, afterMove: true });
      }
    }
  }
  return queue;
}

function runAiAction(state, action) {
  const unit = action.unit;
  if (!unit.alive) return EVENT_AI_MOVE;
  if (action.type === 'move') {
    // The plan was made before earlier enemies moved: if the tile has
    // since been taken, this enemy holds its ground instead.
    if (unitAt(state, action.x, action.y)) return EVENT_AI_MOVE;
    unit.moved = true;
    state.anim = {
      unitId: unit.id, fromX: unit.x, fromY: unit.y, toX: action.x, toY: action.y,
      t: 0, dur: 0.22 * Math.max(1, action.path.length), path: action.path, pathIndex: 0,
    };
    return EVENT_AI_MOVE;
  }
  if (action.type === 'attack') {
    const target = action.target;
    if (!target.alive) return EVENT_AI_ATTACK;
    if (manhattan(unit.x, unit.y, target.x, target.y) > unit.range) return EVENT_AI_ATTACK;
    unit.acted = true;
    const result = applyDamage(state, target, unit.dmg, unit);
    pushLog(state, `${unit.name} struck ${target.name} for ${result.dealt}.`);
    checkEnd(state);
    return EVENT_AI_ATTACK | (result.killed ? EVENT_KILL : 0);
  }
  return 0;
}

function checkEnd(state) {
  if (state.runOver) return;
  if (aliveUnits(state, 'enemy').length === 0) {
    const survivors = aliveUnits(state, 'player').length;
    const bonus = 250 + survivors * 50;
    state.score += bonus;
    state.clearBanner = `Mission ${state.missionIndex + 1} clear! +${bonus}`;
    state.missionClearTimer = 1.6;
    pushLog(state, state.clearBanner);
  } else if (aliveUnits(state, 'player').length === 0) {
    state.runOver = true;
    state.runWon = false;
    state.winner = 'enemy';
  }
}

// Advance animations, floating numbers, the mission-clear banner and the
// AI queue. Returns an event bitmask for sounds.
export function step(state, dt) {
  let events = 0;
  state.elapsed += dt;
  for (const f of state.floats) f.life -= dt * 0.9;
  state.floats = state.floats.filter((f) => f.life > 0);

  if (state.anim) {
    const anim = state.anim;
    anim.t += dt;
    const stepLen = anim.dur / Math.max(1, anim.path.length);
    const idx = Math.min(anim.path.length - 1, Math.floor(anim.t / stepLen));
    const unit = state.units.find((u) => u.id === anim.unitId);
    if (unit && idx !== anim.pathIndex) {
      anim.pathIndex = idx;
      unit.x = anim.path[idx].x;
      unit.y = anim.path[idx].y;
    }
    if (anim.t >= anim.dur) {
      if (unit) {
        unit.x = anim.toX;
        unit.y = anim.toY;
        if (terrainAt(state, unit.x, unit.y) === TERRAIN_EMBER) {
          unit.hp -= EMBER_DAMAGE;
          pushFloat(state, unit.x, unit.y, `-${EMBER_DAMAGE} ember`, '#fb923c');
          pushLog(state, `${unit.name} was scorched by the embers (-${EMBER_DAMAGE}).`);
          events |= EVENT_SCORCH;
          if (unit.hp <= 0) {
            unit.hp = 0;
            unit.alive = false;
            pushLog(state, `${unit.name} burned out!`);
            events |= EVENT_KILL;
            checkEnd(state);
          }
        }
      }
      state.anim = null;
    }
  }

  if (state.missionClearTimer > 0 && !state.anim) {
    state.missionClearTimer -= dt;
    if (state.missionClearTimer <= 0) {
      state.missionClearTimer = 0;
      events |= EVENT_MISSION_CLEAR;
      if (state.missionIndex + 1 < MISSIONS.length) {
        loadMission(state, state.missionIndex + 1);
      } else {
        state.runOver = true;
        state.runWon = true;
        state.winner = 'player';
        events |= EVENT_OVER;
      }
    }
  }

  if (state.phase === PHASE_AI && !state.anim && !state.runOver && state.missionClearTimer <= 0) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const action = state.aiQueue.shift();
      if (action) {
        events |= runAiAction(state, action);
        state.aiTimer = 0.5;
      } else {
        startPlayerTurn(state);
      }
    }
  }
  return events;
}
