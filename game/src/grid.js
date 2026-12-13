// ASHFALL LEGION — grid.js
// One job: the board. Terrain, move range, attack range, cover, high
// ground, flanking, line of sight and the damage/hit preview math.

'use strict';

// ---- board state: a 2D array of terrain letters, plus per-tile timers ----
function makeBoard(mission) {
  const tiles = mission.map.map((row) => row.split(''));
  const oil = {}; // "x,y" -> turns left
  const fire = {}; // "x,y" -> turns left
  return { tiles, oil, fire, mission };
}

function tileKey(x, y) {
  return x + ',' + y;
}

function inBoard(x, y) {
  return x >= 0 && x < CFG.cols && y >= 0 && y < CFG.rows;
}

function terrainAt(board, x, y) {
  if (!inBoard(x, y)) return null;
  const ch = board.tiles[y][x];
  return TERRAIN[ch] || TERRAIN['.'];
}

function isPassable(board, x, y, units) {
  if (!inBoard(x, y)) return false;
  if (!terrainAt(board, x, y).pass) return false;
  if (units && unitAt(units, x, y)) return false;
  return true;
}

// Nearest passable, unoccupied tile to (x, y) — a safety net so a unit
// never spawns or lands inside rubble, even if a mission map is edited.
function nearestOpenTile(board, x, y, units) {
  if (isPassable(board, x, y, units)) return { x, y };
  const seen = {};
  const queue = [{ x, y }];
  seen[tileKey(x, y)] = true;
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = tileKey(nx, ny);
      if (seen[k] || !inBoard(nx, ny)) continue;
      seen[k] = true;
      if (isPassable(board, nx, ny, units)) return { x: nx, y: ny };
      queue.push({ x: nx, y: ny });
    }
  }
  return { x, y };
}

// ---- units on the board (shared helper; units.js owns the records) ----
function unitAt(units, x, y) {
  for (const u of units) {
    if (u.alive && u.x === x && u.y === y) return u;
  }
  return null;
}

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// ---- move range: BFS over passable tiles, cost 1 per step ----
function moveRange(board, unit, units) {
  const start = tileKey(unit.x, unit.y);
  const dist = { [start]: 0 };
  const queue = [{ x: unit.x, y: unit.y }];
  const out = [];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist[tileKey(cur.x, cur.y)];
    if (d >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = tileKey(nx, ny);
      if (k in dist) continue;
      if (!isPassable(board, nx, ny, units)) continue;
      dist[k] = d + 1;
      queue.push({ x: nx, y: ny });
      out.push({ x: nx, y: ny, cost: d + 1 });
    }
  }
  return out;
}

// ---- attack range: tiles within range (Manhattan), no wall rule —
// rubble blocks movement but arrows and lantern-light arc over it, so a
// Longbow on the rooftops can still shoot across the square. High ground
// extends the range by one, which is why the rooftops matter.
function attackRange(board, unit) {
  const range = unit.range + (terrainAt(board, unit.x, unit.y).high ? RULES.highGroundRange : 0);
  const out = [];
  for (let y = 0; y < CFG.rows; y++) {
    for (let x = 0; x < CFG.cols; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= 1 && d <= range) out.push({ x, y });
    }
  }
  return out;
}

function inAttackRange(board, attacker, tx, ty) {
  const range = attacker.range + (terrainAt(board, attacker.x, attacker.y).high ? RULES.highGroundRange : 0);
  return manhattan(attacker.x, attacker.y, tx, ty) <= range;
}

// ---- cover: defender stands next to rubble ----
function hasCover(board, ux, uy) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const t = terrainAt(board, ux + dx, uy + dy);
    if (t && t.cover) return true;
  }
  return false;
}

// ---- flanking: another ally stands on the far side of the target ----
// Attacker at A, target at T, ally at L: flanked when A and L are on
// opposite sides of T (dot product of the two offset vectors < 0).
function isFlanked(units, attacker, target) {
  const ax = attacker.x - target.x;
  const ay = attacker.y - target.y;
  for (const u of units) {
    if (!u.alive || u === attacker || u === target) continue;
    if (u.side !== attacker.side) continue;
    const lx = u.x - target.x;
    const ly = u.y - target.y;
    if (ax * lx + ay * ly < 0) return true;
  }
  return false;
}

// ---- hit chance + damage preview, BEFORE the player clicks ----
// Returns { hit, dmgMin, dmgMax, reasons[] } so the HUD can show exactly
// why a shot is strong, weak, or likely to miss.
function previewAttack(board, units, attacker, target) {
  const def = attacker.side === 'player' ? FOES[target.kind] : CLASSES[target.cls];
  let hit = RULES.baseHit;
  const reasons = [];
  const covered = hasCover(board, target.x, target.y);
  if (covered) {
    hit -= RULES.coverHitPenalty;
    reasons.push('rubble cover −' + RULES.coverHitPenalty + '% hit');
  }
  if (def && def.dodge) {
    hit -= def.dodge;
    reasons.push('smoke dodge −' + def.dodge + '% hit');
  }
  const flanked = isFlanked(units, attacker, target);
  if (flanked) {
    reasons.push('FLANKED +25% damage');
  }
  const high = terrainAt(board, attacker.x, attacker.y).high;
  if (high) {
    reasons.push('high ground +1 range');
  }
  hit = Math.max(RULES.minHit, Math.min(RULES.maxHit, hit));
  let dmgMin = attacker.dmgMin;
  let dmgMax = attacker.dmgMax;
  if (flanked) {
    dmgMin = Math.round(dmgMin * (1 + RULES.flankBonus));
    dmgMax = Math.round(dmgMax * (1 + RULES.flankBonus));
  }
  if (covered) {
    dmgMin = Math.max(1, dmgMin - RULES.coverDamageCut);
    dmgMax = Math.max(1, dmgMax - RULES.coverDamageCut);
    reasons.push('cover absorbs 2 damage');
  }
  if (reasons.length === 0) reasons.push('clean shot');
  return { hit, dmgMin, dmgMax, flanked, covered, high, reasons };
}

// ---- resolve one attack roll ----
function rollAttack(board, units, attacker, target) {
  const prev = previewAttack(board, units, attacker, target);
  const roll = RNG.f() * 100;
  const hitLanded = roll < prev.hit;
  const dmg = hitLanded ? RNG.int(prev.dmgMin, prev.dmgMax) : 0;
  let why = '';
  if (!hitLanded) {
    if (prev.covered) why = 'MISSED — rubble cover';
    else if (target.kind === 'wraith') why = 'DODGED — smoke wraith';
    else why = 'MISSED — wide of the mark';
  }
  return { hit: hitLanded, dmg, why, preview: prev };
}

// ---- terrain timers: fire burns out, oil dries up ----
function tickTerrain(board) {
  for (const k of Object.keys(board.fire)) {
    board.fire[k]--;
    if (board.fire[k] <= 0) delete board.fire[k];
  }
  for (const k of Object.keys(board.oil)) {
    board.oil[k]--;
    if (board.oil[k] <= 0) delete board.oil[k];
  }
}

function tileOnFire(board, x, y) {
  return tileKey(x, y) in board.fire;
}

function tileOiled(board, x, y) {
  return tileKey(x, y) in board.oil;
}

function igniteTile(board, x, y) {
  board.fire[tileKey(x, y)] = RULES.burnTurns;
  delete board.oil[tileKey(x, y)];
}

function oilTile(board, x, y) {
  board.oil[tileKey(x, y)] = RULES.oilTurns;
}
