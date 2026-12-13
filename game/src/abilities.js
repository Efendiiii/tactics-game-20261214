// ASHFALL LEGION — abilities.js
// One job: the four class abilities and how they combine.
//   Sapper oil + Blade fire  -> burning tiles (2 turns, 4 dmg/turn)
//   Longbow Pin Shot         -> target cannot move next turn
//   Mendicant Lantern Ward   -> shield absorbs the next 8 damage
//   Blade Ember Slash        -> fire attack, ignites oil

'use strict';

// What the HUD shows for a unit's ability, with its current state.
function abilityInfo(unit) {
  const def = CLASSES[unit.cls];
  if (!def || !def.ability) return null;
  return {
    key: def.ability.key,
    name: def.ability.name,
    desc: def.ability.desc,
    // Abilities cost the unit's action; a unit that already acted cannot use one.
    ready: !unit.acted && unit.alive,
  };
}

// Where the ability can be aimed from this unit, as tile keys.
// Returns { tiles: [{x,y}], mode: 'enemy'|'ally'|'tile', label }.
function abilityTargets(game, unit) {
  const cls = unit.cls;
  if (cls === 'sapper') {
    // Oil Spill: any empty tile within 2.
    const tiles = [];
    for (let y = 0; y < CFG.rows; y++) {
      for (let x = 0; x < CFG.cols; x++) {
        if (manhattan(unit.x, unit.y, x, y) > 2 || manhattan(unit.x, unit.y, x, y) < 1) continue;
        if (!terrainAt(game.board, x, y).pass) continue;
        if (unitAt(game.units, x, y)) continue;
        if (tileOiled(game.board, x, y)) continue;
        tiles.push({ x, y });
      }
    }
    return { tiles, mode: 'tile', label: 'Oil Spill — pick a tile to soak in oil' };
  }
  if (cls === 'longbow') {
    // Pin Shot: an enemy in bow range.
    const tiles = [];
    for (const e of game.units) {
      if (!e.alive || e.side !== 'enemy') continue;
      if (inAttackRange(game.board, unit, e.x, e.y)) tiles.push({ x: e.x, y: e.y });
    }
    return { tiles, mode: 'enemy', label: 'Pin Shot — pick an enemy to root in place' };
  }
  if (cls === 'mendicant') {
    // Lantern Ward: an ally within 3.
    const tiles = [];
    for (const a of game.units) {
      if (!a.alive || a.side !== 'player' || a === unit) continue;
      if (manhattan(unit.x, unit.y, a.x, a.y) <= 3) tiles.push({ x: a.x, y: a.y });
    }
    return { tiles, mode: 'ally', label: 'Lantern Ward — pick an ally to shield (+8)' };
  }
  if (cls === 'blade') {
    // Ember Slash: an enemy in sword range; ignites oil on/around the target.
    const tiles = [];
    for (const e of game.units) {
      if (!e.alive || e.side !== 'enemy') continue;
      if (inAttackRange(game.board, unit, e.x, e.y)) tiles.push({ x: e.x, y: e.y });
    }
    return { tiles, mode: 'enemy', label: 'Ember Slash — fire attack, ignites oil' };
  }
  return { tiles: [], mode: 'tile', label: '' };
}

// Fire an ability at a tile. Returns a result object the game logs.
// Assumes the target was offered by abilityTargets.
function useAbility(game, unit, tx, ty) {
  const cls = unit.cls;
  const log = [];
  let ok = false;

  if (cls === 'sapper') {
    oilTile(game.board, tx, ty);
    log.push(unit.name + ' spills oil on (' + tx + ',' + ty + ') — light it with the Blade!');
    ok = true;
  } else if (cls === 'longbow') {
    const target = unitAt(game.units, tx, ty);
    if (target && target.side === 'enemy') {
      const res = rollAttack(game.board, game.units, unit, target);
      if (res.hit) {
        const dealt = applyDamage(target, res.dmg);
        target.pinned = RULES.pinTurns;
        log.push('Pin Shot hits ' + target.name + ' for ' + dealt + ' — PINNED, cannot move');
        if (!target.alive) log.push(target.name + ' falls!');
      } else {
        log.push(res.why + ' (Pin Shot — the pin fails with the shot)');
      }
      ok = true;
    }
  } else if (cls === 'mendicant') {
    const target = unitAt(game.units, tx, ty);
    if (target && target.side === 'player' && target !== unit) {
      target.shield = RULES.wardAbsorb;
      log.push('Lantern Ward: ' + target.name + ' shielded (+' + RULES.wardAbsorb + ')');
      ok = true;
    }
  } else if (cls === 'blade') {
    const target = unitAt(game.units, tx, ty);
    if (target && target.side === 'enemy') {
      const res = rollAttack(game.board, game.units, unit, target);
      if (res.hit) {
        const dealt = applyDamage(target, res.dmg);
        log.push('Ember Slash hits ' + target.name + ' for ' + dealt + ' fire damage');
        if (!target.alive) log.push(target.name + ' falls!');
      } else {
        log.push(res.why + ' (Ember Slash)');
      }
      // Fire spreads: ignite oil on the target tile and around it.
      let lit = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (tileOiled(game.board, nx, ny)) {
          igniteTile(game.board, nx, ny);
          lit++;
        }
      }
      if (lit > 0) log.push('Oil catches fire! ' + lit + ' tile' + (lit > 1 ? 's' : '') + ' burning for ' + RULES.burnTurns + ' turns');
      ok = true;
    }
  }

  if (ok) {
    unit.acted = true;
    unit.moved = true;
  }
  return { ok, log };
}

// Burning / vent damage when a unit starts its turn standing on a bad tile.
function hazardDamageAt(game, unit) {
  if (!unit.alive) return 0;
  if (tileOnFire(game.board, unit.x, unit.y)) return RULES.burnPerTurn;
  if (terrainAt(game.board, unit.x, unit.y).vent) return RULES.ventDamage;
  return 0;
}
