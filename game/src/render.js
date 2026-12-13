// Emberfall Tactics — the canvas renderer. One draw per frame: the
// board (terrain, ranges, units, floating damage), the side panel (turn
// order, the selected unit, the log, the buttons) and the screens
// (title, help, paused, mission clear, victory, defeat).

import {
  BOARD_X, BOARD_Y, CANVAS_H, CANVAS_W, COLS, MISSIONS, PANEL_W, PANEL_X,
  ROWS, TERRAIN_EMBER, TERRAIN_FOREST, TERRAIN_ROCK, TILE,
} from './config.js';
import {
  aliveUnits, defenceOf, healTargetsInRange, keyOf, reachableTiles,
  selectedUnit, targetsInRange, terrainAt,
} from './tactics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// Panel buttons, in canvas coordinates, so the boot code can hit-test
// clicks against them. End Turn ends the round; Wait ends the unit.
export function panelButtons() {
  return [
    { id: 'end', x: PANEL_X, y: 600, w: PANEL_W, h: 44, label: 'End Turn  (E / Space)' },
    { id: 'wait', x: PANEL_X, y: 552, w: PANEL_W, h: 40, label: 'Wait  (X)' },
  ];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function tileCenter(x, y) {
    return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTerrain(state, now) {
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const px = BOARD_X + x * TILE;
        const py = BOARD_Y + y * TILE;
        const terrain = terrainAt(state, x, y);
        const checker = (x + y) % 2 === 0;
        if (terrain === TERRAIN_ROCK) {
          ctx.fillStyle = '#3a3f4d';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#565d6e';
          ctx.beginPath();
          ctx.moveTo(px + 14, py + 46);
          ctx.lineTo(px + 26, py + 18);
          ctx.lineTo(px + 40, py + 14);
          ctx.lineTo(px + 52, py + 46);
          ctx.closePath();
          ctx.fill();
        } else if (terrain === TERRAIN_FOREST) {
          ctx.fillStyle = checker ? '#1e4a2c' : '#1a4227';
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = '#2f7a44';
          ctx.beginPath();
          ctx.moveTo(px + 32, py + 12);
          ctx.lineTo(px + 48, py + 42);
          ctx.lineTo(px + 16, py + 42);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#3f9a58';
          ctx.beginPath();
          ctx.moveTo(px + 32, py + 22);
          ctx.lineTo(px + 44, py + 46);
          ctx.lineTo(px + 20, py + 46);
          ctx.closePath();
          ctx.fill();
        } else if (terrain === TERRAIN_EMBER) {
          ctx.fillStyle = checker ? '#4a1d0e' : '#421a0d';
          ctx.fillRect(px, py, TILE, TILE);
          const flicker = 0.5 + 0.5 * Math.sin(now * 3 + x * 1.7 + y * 2.3);
          ctx.fillStyle = `rgba(251, 146, 60, ${0.35 + 0.35 * flicker})`;
          ctx.beginPath();
          ctx.arc(px + 32, py + 34, 10 + 4 * flicker, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fdba74';
          ctx.beginPath();
          ctx.arc(px + 32, py + 34, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = checker ? '#2b3040' : '#262b38';
          ctx.fillRect(px, py, TILE, TILE);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeRect(px + 0.5, py + 0.5, TILE, TILE);
      }
    }
  }

  function drawHighlights(state) {
    const unit = selectedUnit(state);
    if (!unit || state.phase !== 'player') return;
    if (!unit.moved) {
      const reach = reachableTiles(state, unit);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      for (const tile of reach.values()) {
        ctx.fillRect(BOARD_X + tile.x * TILE + 2, BOARD_Y + tile.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    if (!unit.acted) {
      for (const foe of targetsInRange(state, unit)) {
        const c = tileCenter(foe.x, foe.y);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
        ctx.fillRect(BOARD_X + foe.x * TILE + 2, BOARD_Y + foe.y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2;
        ctx.strokeRect(BOARD_X + foe.x * TILE + 3, BOARD_Y + foe.y * TILE + 3, TILE - 6, TILE - 6);
        void c;
      }
      for (const ally of healTargetsInRange(state, unit)) {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.3)';
        ctx.fillRect(BOARD_X + ally.x * TILE + 2, BOARD_Y + ally.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    // Cursor.
    const c = state.cursor;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X + c.x * TILE + 2, BOARD_Y + c.y * TILE + 2, TILE - 4, TILE - 4);
    // Selected unit ring.
    const sc = tileCenter(unit.x, unit.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, 27, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawUnit(state, unit, now) {
    let x = unit.x;
    let y = unit.y;
    if (state.anim && state.anim.unitId === unit.id) {
      const anim = state.anim;
      const stepLen = anim.dur / Math.max(1, anim.path.length);
      const idx = Math.min(anim.path.length - 1, Math.floor(anim.t / stepLen));
      const from = idx === 0 ? { x: anim.fromX, y: anim.fromY } : anim.path[idx - 1];
      const to = anim.path[idx];
      const frac = Math.min(1, (anim.t - idx * stepLen) / stepLen);
      x = from.x + (to.x - from.x) * frac;
      y = from.y + (to.y - from.y) * frac;
    }
    const c = { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
    const bob = unit.side === 'enemy' ? Math.sin(now * 2 + unit.id) * 1.5 : 0;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, 24, 0, Math.PI * 2);
    ctx.fillStyle = unit.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = unit.side === 'player' ? '#dbeafe' : '#fecaca';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(unit.glyph, c.x, c.y + bob + 1);
    // Hit points.
    const barW = 46;
    const barX = c.x - barW / 2;
    const barY = c.y - 34 + bob;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX, barY, barW, 6);
    ctx.fillStyle = unit.hp / unit.maxHp > 0.5 ? '#4ade80' : unit.hp / unit.maxHp > 0.25 ? '#facc15' : '#ef4444';
    ctx.fillRect(barX, barY, barW * (unit.hp / unit.maxHp), 6);
    // Action pips: left dot = move left, right dot = act left.
    ctx.fillStyle = unit.moved ? '#475569' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(c.x - 8, c.y + 30 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = unit.acted ? '#475569' : '#f87171';
    ctx.beginPath();
    ctx.arc(c.x + 8, c.y + 30 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFloats(state) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floats) {
      const c = tileCenter(f.x, f.y);
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, c.x, c.y - 30 - (1 - f.life) * 28);
    }
    ctx.globalAlpha = 1;
  }

  function drawHeader(state) {
    const mission = MISSIONS[state.missionIndex];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('EMBERFALL TACTICS', 32, 44);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`Mission ${state.missionIndex + 1}/5 — ${mission.name}`, 32, 72);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    const phase = state.phase === 'player' ? 'Your turn' : 'Enemy turn';
    ctx.fillText(`Round ${state.round} · ${phase} · Score ${state.score}`, CANVAS_W - 32, 44);
    ctx.fillText(`Enemies left: ${aliveUnits(state, 'enemy').length} · Your squad: ${aliveUnits(state, 'player').length}`, CANVAS_W - 32, 70);
    ctx.textAlign = 'left';
  }

  function drawPanel(state, best) {
    ctx.fillStyle = '#1a1f2e';
    roundRect(PANEL_X, BOARD_Y, PANEL_W, ROWS * TILE, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.stroke();
    let y = BOARD_Y + 26;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Turn order', PANEL_X + 16, y);
    y += 26;
    ctx.font = '15px system-ui, sans-serif';
    for (const unit of state.units.filter((u) => u.side === 'player')) {
      const mark = !unit.alive ? '✕' : unit.moved && unit.acted ? '✓ done' : unit.id === state.selectedId ? '▶ selected' : '· ready';
      ctx.fillStyle = !unit.alive ? '#64748b' : unit.id === state.selectedId ? '#facc15' : '#e2e8f0';
      ctx.fillText(`${unit.glyph} ${unit.name}  ${unit.hp}/${unit.maxHp} HP   ${mark}`, PANEL_X + 16, y);
      y += 22;
    }
    y += 6;
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(`Enemies: ${aliveUnits(state, 'enemy').map((u) => `${u.name} ${u.hp}`).join(' · ')}`, PANEL_X + 16, y);
    y += 34;
    const unit = selectedUnit(state);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Selected unit', PANEL_X + 16, y);
    y += 24;
    ctx.font = '15px system-ui, sans-serif';
    if (unit) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`${unit.name} — HP ${unit.hp}/${unit.maxHp}`, PANEL_X + 16, y);
      y += 22;
      ctx.fillText(`Move ${unit.move} · Range ${unit.range} · Damage ${unit.dmg}`, PANEL_X + 16, y);
      y += 22;
      const def = defenceOf(state, unit);
      ctx.fillText(`Defence ${def}${unit.heal > 0 ? ` · Heals ${unit.heal}` : ''}${unit.splash ? ' · Splash damage' : ''}`, PANEL_X + 16, y);
      y += 22;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(unit.moved ? 'Moved ✓' : 'Move left', PANEL_X + 16, y);
      y += 22;
      ctx.fillText(unit.acted ? 'Acted ✓' : 'Act left', PANEL_X + 16, y);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Click one of your units.', PANEL_X + 16, y);
    }
    y += 34;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Battle log', PANEL_X + 16, y);
    y += 24;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    for (const line of state.log.slice(0, 5)) {
      ctx.fillText(line.slice(0, 52), PANEL_X + 16, y);
      y += 19;
    }
    for (const button of panelButtons()) {
      ctx.fillStyle = button.id === 'end' ? '#b45309' : '#334155';
      roundRect(button.x, button.y, button.w, button.h, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 6);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#64748b';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Arrows move cursor · Enter select · E end turn', PANEL_X + 16, 668);
    if (best && best.score > 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`Best run: ${best.score} pts · ${best.kills} kills`, PANEL_X + 16, 688);
    }
  }

  // Screen overlays cover the board only (not the side panel) and centre
  // their text on the board, so no overlay line ever collides with the
  // panel's turn order, unit card or log.
  function overlay(title, lines, accent) {
    const boardCenterX = BOARD_X + (COLS * TILE) / 2;
    ctx.fillStyle = 'rgba(8, 10, 18, 0.82)';
    ctx.fillRect(0, 0, PANEL_X - 8, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(title, boardCenterX, 250);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '20px system-ui, sans-serif';
    let y = 310;
    for (const line of lines) {
      ctx.fillText(line, boardCenterX, y);
      y += 32;
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best, now) {
    ctx.fillStyle = '#0b0e1a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawHeader(state);
    drawTerrain(state, now);
    drawHighlights(state);
    for (const unit of state.units) if (unit.alive) drawUnit(state, unit, now);
    drawFloats(state);
    drawPanel(state, best);
    if (state.missionClearTimer > 0) {
      ctx.fillStyle = 'rgba(8, 10, 18, 0.55)';
      ctx.fillRect(0, 0, PANEL_X - 8, CANVAS_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText(state.clearBanner, BOARD_X + (COLS * TILE) / 2, CANVAS_H / 2);
      ctx.textAlign = 'left';
    }
    if (screen === SCREEN_TITLE) {
      overlay('EMBERFALL TACTICS', [
        'A turn-based tactics game: move your squad, strike, heal, and',
        'drive the ember horde off five battlefields.',
        '',
        'Click a unit, click a blue tile to move, click a red tile to attack.',
        'Forest shelters (+1 defence). Ember tiles scorch (-2 HP).',
        '',
        'Press Space or click to begin — H for help, M to mute.',
      ], '#f59e0b');
      if (best && best.score > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f59e0b';
        ctx.font = '18px system-ui, sans-serif';
        ctx.fillText(`Best run so far: ${best.score} points, ${best.kills} kills`, BOARD_X + (COLS * TILE) / 2, 560);
        ctx.textAlign = 'left';
      }
    } else if (screen === SCREEN_HELP) {
      overlay('How to play', [
        'Click a unit to select it — blue tiles are where it can walk,',
        'red tiles are enemies it can strike, green tiles are allies it can heal.',
        'Each unit moves once and acts once per round. End the round with',
        'the End Turn button, E, or Space. X makes a unit wait.',
        '',
        'Knight: tough melee · Archer: long range · Mage: splash damage',
        'Cleric: heals allies · Forest +1 defence · Ember tiles -2 HP',
        '',
        'Arrows / WASD move the cursor · Enter select · Esc cancel',
        'Tab next unit · P pause · H help · M mute · Space / E end turn',
      ], '#38bdf8');
    } else if (screen === SCREEN_PAUSED) {
      overlay('Paused', ['Press P or Space to keep playing.'], '#e2e8f0');
    } else if (screen === SCREEN_WIN) {
      overlay('VICTORY', [
        'The Ember Lord falls. All five battlefields are yours.',
        '',
        `Score ${state.score} · Kills ${state.kills} · Time ${Math.round(state.elapsed)}s`,
        best && state.score >= best.score ? 'A new best run — saved on this machine.' : '',
        '',
        'Press Space to play again.',
      ], '#4ade80');
    } else if (screen === SCREEN_OVER) {
      overlay('DEFEAT', [
        'Your squad has fallen. The embers keep burning.',
        '',
        `Score ${state.score} · Kills ${state.kills} · Mission ${state.missionIndex + 1}/5`,
        '',
        'Press Space to try again.',
      ], '#ef4444');
    }
  }

  return { draw, tileCenter };
}
