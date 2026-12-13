// ASHFALL LEGION — ai.js
// One job: the enemy turn. Each foe kind behaves differently:
//   chase    (crawler, hound, brute): close in and hit the nearest Lantern
//   skirmish (wraith): keep its range, shoot from smoke, back off if crowded
//   commander (king): advances, strikes, and every 3rd turn lets out Ash Nova
// The AI only ever calls the same move/attack rules the player uses.

'use strict';

function nearestPlayer(units, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const u of units) {
    if (!u.alive || u.side !== 'player') continue;
    const d = manhattan(x, y, u.x, u.y);
    if (d < bestD) {
      bestD = d;
      best = u;
    }
  }
  return { target: best, dist: bestD };
}

// One BFS step toward a goal tile, avoiding other units and rubble.
function stepToward(board, units, from, goal) {
  const seen = {};
  const prev = {};
  const queue = [from];
  seen[tileKey(from.x, from.y)] = true;
  let found = null;
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === goal.x && cur.y === goal.y) {
      found = cur;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = tileKey(nx, ny);
      if (seen[k]) continue;
      if (!inBoard(nx, ny)) continue;
      if (!terrainAt(board, nx, ny).pass) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && !(nx === from.x && ny === from.y)) continue;
      seen[k] = true;
      prev[k] = cur;
      queue.push({ x: nx, y: ny });
    }
  }
  if (!found) return null;
  // Walk back from the goal to the first step after `from`.
  let cur = found;
  while (prev[tileKey(cur.x, cur.y)] && !(prev[tileKey(cur.x, cur.y)].x === from.x && prev[tileKey(cur.x, cur.y)].y === from.y)) {
    cur = prev[tileKey(cur.x, cur.y)];
  }
  return cur;
}

// Try to attack the best target in range; returns the log lines.
function aiAttack(game, foe) {
  const log = [];
  let best = null;
  let bestScore = -1;
  for (const p of game.units) {
    if (!p.alive || p.side !== 'player') continue;
    if (!inAttackRange(game.board, foe, p.x, p.y)) continue;
    // Prefer the weakest target in range.
    const score = 100 - p.hp + (p.cls === 'mendicant' ? 15 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  if (!best) return log;
  const res = rollAttack(game.board, game.units, foe, best);
  foe.lunge = 1;
  if (res.hit) {
    const dealt = applyDamage(best, res.dmg);
    log.push(foe.name + ' hits ' + best.name + ' for ' + dealt);
    if (!best.alive) log.push(best.name + ' falls!');
  } else {
    log.push(foe.name + ' attacks ' + best.name + ': ' + res.why);
  }
  return log;
}

// One enemy's whole turn: hazard, move, then attack if it can.
function aiTakeTurn(game, foe) {
  const log = [];
  if (!foe.alive) return log;

  // Standing in fire or on a vent hurts at the start of the turn.
  const hz = hazardDamageAt(game, foe);
  if (hz > 0) {
    const dealt = applyDamage(foe, hz);
    log.push(foe.name + ' burns for ' + dealt + ' on the scorched ground');
    if (!foe.alive) {
      log.push(foe.name + ' falls to the flames!');
      return log;
    }
  }

  const { target, dist } = nearestPlayer(game.units, foe.x, foe.y);
  if (!target) return log;

  // Pinned foes cannot move (Longbow Pin Shot).
  if (foe.pinned > 0) {
    foe.pinned--;
    log.push(foe.name + ' is pinned and cannot move');
  } else {
    // Move toward the prey, up to its move allowance.
    let steps = foe.move;
    if (foe.behavior === 'skirmish') {
      // Wraiths keep their range: if already in range, hold still and shoot.
      if (dist <= foe.range) steps = 0;
      else if (dist < 3) steps = 0; // too close: back off instead
    }
    let moved = 0;
    while (moved < steps) {
      const goal = { x: target.x, y: target.y };
      // Skirmishers step away from the player when crowded.
      if (foe.behavior === 'skirmish' && dist < 3) {
        const away = { x: foe.x + Math.sign(foe.x - target.x), y: foe.y + Math.sign(foe.y - target.y) };
        if (isPassable(game.board, away.x, away.y, game.units)) {
          foe.x = away.x;
          foe.y = away.y;
          moved++;
          continue;
        }
        break;
      }
      const next = stepToward(game.board, game.units, { x: foe.x, y: foe.y }, goal);
      if (!next) break;
      if (next.x === target.x && next.y === target.y) break; // cannot step onto the prey
      // Stop when in attack range: no need to close further.
      if (inAttackRange(game.board, foe, target.x, target.y)) break;
      foe.x = next.x;
      foe.y = next.y;
      moved++;
      if (inAttackRange(game.board, foe, target.x, target.y)) break;
    }
    if (moved > 0) log.push(foe.name + ' advances');
  }

  // Ashen King: every 3rd turn, Ash Nova scorches every adjacent Lantern.
  // novaIn counts down from 3; a King that just arrived never novas on
  // his first turn.
  if (foe.kind === 'king') {
    if (foe.novaIn <= 0) foe.novaIn = 3;
    foe.novaIn--;
    if (foe.novaIn <= 0) {
      foe.novaIn = 3;
      let hitAny = false;
      for (const p of game.units) {
        if (!p.alive || p.side !== 'player') continue;
        if (manhattan(foe.x, foe.y, p.x, p.y) === 1) {
          const dealt = applyDamage(p, 6);
          log.push('ASH NOVA scorches ' + p.name + ' for ' + dealt);
          if (!p.alive) log.push(p.name + ' falls!');
          hitAny = true;
        }
      }
      if (!hitAny) log.push('The Ashen King gathers ember… Ash Nova fizzles');
    }
  }

  log.push(...aiAttack(game, foe));
  return log;
}
