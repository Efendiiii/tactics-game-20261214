// ASHFALL LEGION — units.js
// One job: the unit records. Creating a squad, spawning a mission's
// forces, HP / shield / pin state, and the turn-order list.

'use strict';

let UNIT_SEQ = 0;

function makeUnit(side, spec, x, y) {
  const def = side === 'player' ? CLASSES[spec.cls] : FOES[spec.kind];
  UNIT_SEQ++;
  return {
    id: UNIT_SEQ,
    side,
    cls: spec.cls || null,
    kind: spec.kind || null,
    name: def.name,
    title: def.title || '',
    x, y,
    hp: def.hp,
    maxHp: def.hp,
    move: def.move,
    range: def.range,
    dmgMin: def.dmgMin,
    dmgMax: def.dmgMax,
    speed: def.speed,
    color: def.color,
    glyph: def.glyph,
    dodge: def.dodge || 0,
    behavior: def.behavior || null,
    alive: true,
    // per-turn state
    moved: false,
    acted: false,
    shield: 0,      // Lantern Ward absorb, refreshed each mission
    pinned: 0,      // turns left unable to move (Pin Shot)
    novaIn: spec.kind === 'king' ? 3 : 0, // Ashen King: turns until Ash Nova
    // animation state (render reads these, logic never depends on them)
    px: x, py: y,   // pixel-space position, eases toward x/y
    flash: 0,       // white flash timer after a hit
    lunge: 0,       // attack lunge timer
  };
}

function spawnMission(mission) {
  UNIT_SEQ = 0;
  const units = [];
  for (const p of mission.players) units.push(makeUnit('player', p, p.x, p.y));
  for (const f of mission.foes) units.push(makeUnit('enemy', f, f.x, f.y));
  return units;
}

// Turn order: fastest first; ties broken with players before enemies,
// then by id so the order is stable and readable in the bar.
function turnOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) - (b.side === 'player' ? -1 : 1) || a.id - b.id);
}

function aliveCount(units, side) {
  return units.filter((u) => u.alive && u.side === side).length;
}

function applyDamage(unit, raw) {
  let left = raw;
  if (unit.shield > 0) {
    // The Ward absorbs first: damage that never reaches flesh.
    const absorbed = Math.min(unit.shield, left);
    unit.shield -= absorbed;
    left -= absorbed;
  }
  unit.hp -= left;
  unit.flash = 1;
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
  }
  return left;
}

function healUnit(unit, amount) {
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
}

function resetTurnFlags(units) {
  for (const u of units) {
    u.moved = false;
    u.acted = false;
  }
}

// Player units that still have something to do this turn.
function readyPlayers(units) {
  return units.filter((u) => u.alive && u.side === 'player' && (!u.moved || !u.acted));
}

// The next player unit that still has an action, for Tab cycling.
function nextReadyPlayer(units, current) {
  const ready = readyPlayers(units);
  if (ready.length === 0) return null;
  if (!current) return ready[0];
  const i = ready.indexOf(current);
  return ready[(i + 1) % ready.length];
}

function allPlayersDone(units) {
  return units
    .filter((u) => u.alive && u.side === 'player')
    .every((u) => u.moved && u.acted);
}
