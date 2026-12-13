// ASHFALL LEGION — campaign.js
// One job: the campaign. Mission setup, win/lose checks, progress across
// the 5-node map, and the run's statistics for the VICTORY screen.

'use strict';

function newCampaign() {
  return {
    missionIndex: 0,          // 0-based into MISSIONS
    completed: [],            // mission numbers finished
    stats: {
      turns: 0,
      damageDealt: 0,
      damageTaken: 0,
      foesSlain: 0,
      missionsWon: 0,
      unitsLost: 0,
    },
    bestTurns: {},            // mission n -> fewest turns to win
  };
}

// Start (or restart) a mission: fresh board, fresh forces, fresh flags.
function startMission(game, index) {
  const mission = MISSIONS[index];
  game.campaign.missionIndex = index;
  game.mission = mission;
  game.board = makeBoard(mission);
  game.units = spawnMission(mission);
  // Safety net: a unit that spawns on rubble (a mistyped map) slides to
  // the nearest open tile instead of standing inside a wall.
  for (const u of game.units) {
    if (!terrainAt(game.board, u.x, u.y).pass) {
      const open = nearestOpenTile(game.board, u.x, u.y, game.units);
      u.x = open.x;
      u.y = open.y;
    }
    u.px = u.x;
    u.py = u.y;
  }
  game.turn = 1;
  game.phase = 'player';      // 'player' | 'enemy' | 'won' | 'lost'
  game.selected = null;
  game.hover = null;
  game.abilityMode = null;
  game.moveTiles = [];
  game.attackTiles = [];
  game.log = [];
  game.floaters = [];
  game.round = 1;
  game.missionTurns = 0;
  game.missionStartHp = game.units.filter((u) => u.side === 'player').reduce((s, u) => s + u.hp, 0);
  resetTurnFlags(game.units);
  pushLog(game, mission.name + ' — ' + mission.sub);
  pushLog(game, 'Tip: ' + mission.tip);
  autoSelect(game);
}

// Pick the first ready player unit so the board never sits idle.
function autoSelect(game) {
  const ready = game.units.find((u) => u.alive && u.side === 'player' && (!u.moved || !u.acted));
  selectUnit(game, ready || null);
}

function selectUnit(game, unit) {
  game.selected = unit;
  game.abilityMode = null;
  if (!unit) {
    game.moveTiles = [];
    game.attackTiles = [];
    return;
  }
  game.moveTiles = unit.moved ? [] : moveRange(game.board, unit, game.units);
  game.attackTiles = unit.acted ? [] : attackRange(game.board, unit);
}

function pushLog(game, line) {
  game.log.unshift(line);
  if (game.log.length > 7) game.log.length = 7;
}

// ---- win / lose ----
function missionWon(game) {
  const foesAlive = aliveCount(game.units, 'enemy');
  if (game.mission.win === 'king') {
    const king = game.units.find((u) => u.kind === 'king');
    if (king && !king.alive) return true;
    return foesAlive === 0;
  }
  return foesAlive === 0;
}

function missionLost(game) {
  return aliveCount(game.units, 'player') === 0;
}

function finishMission(game, won) {
  const m = game.mission;
  const survivors = aliveCount(game.units, 'player');
  const slain = game.units.filter((u) => u.side === 'enemy' && !u.alive).length;
  // Count the fallen Lanterns too, so the VICTORY screen can show the cost.
  const lost = game.units.filter((u) => u.side === 'player' && !u.alive).length;
  if (won) {
    game.campaign.stats.missionsWon++;
    game.campaign.stats.foesSlain += slain;
    if (!game.campaign.completed.includes(m.n)) game.campaign.completed.push(m.n);
    const prev = game.campaign.bestTurns[m.n];
    if (!prev || game.missionTurns < prev) game.campaign.bestTurns[m.n] = game.missionTurns;
    game.phase = 'won';
    game.victory = {
      mission: m.n,
      name: m.name,
      turns: game.missionTurns,
      survivors,
      lost,
      slain,
      damageDealt: game.missionDamage || 0,
      last: m.n === MISSIONS.length,
    };
    pushLog(game, 'MISSION ' + m.n + ' COMPLETE — ' + m.name);
  } else {
    game.phase = 'lost';
    game.victory = null;
    pushLog(game, 'The Legion falls at ' + m.name + '…');
  }
}

// ---- the enemy phase: every living foe takes its turn, in speed order ----
function runEnemyPhase(game, done) {
  game.phase = 'enemy';
  game.selected = null;
  game.moveTiles = [];
  game.attackTiles = [];
  const foes = turnOrder(game.units).filter((u) => u.side === 'enemy');
  let i = 0;
  const step = () => {
    if (game.phase !== 'enemy') return; // mission ended mid-phase
    if (i >= foes.length) {
      endEnemyPhase(game);
      done();
      return;
    }
    const foe = foes[i++];
    if (!foe.alive) {
      step();
      return;
    }
    const lines = aiTakeTurn(game, foe);
    for (const l of lines) pushLog(game, l);
    if (missionLost(game)) {
      finishMission(game, false);
      done();
      return;
    }
    if (missionWon(game)) {
      finishMission(game, true);
      done();
      return;
    }
    setTimeout(step, 420);
  };
  setTimeout(step, 420);
}

function endEnemyPhase(game) {
  tickTerrain(game.board);
  game.turn++;
  game.round++;
  game.missionTurns++;
  resetTurnFlags(game.units);
  game.phase = 'player';
  autoSelect(game);
  pushLog(game, '— Turn ' + game.turn + ' — your move, Commander');
}

// ---- end turn: hazards for the player's units, then the enemy phase ----
function endTurn(game, done) {
  if (game.phase !== 'player') return;
  // Player units standing in fire/vents take hazard damage first.
  for (const u of game.units) {
    if (!u.alive || u.side !== 'player') continue;
    const hz = hazardDamageAt(game, u);
    if (hz > 0) {
      const dealt = applyDamage(u, hz);
      pushLog(game, u.name + ' burns for ' + dealt + ' on the scorched ground');
      if (!u.alive) {
        game.campaign.stats.unitsLost++;
        pushLog(game, u.name + ' falls to the flames!');
      }
    }
    if (u.pinned > 0) u.pinned--;
  }
  if (missionLost(game)) {
    finishMission(game, false);
    done();
    return;
  }
  if (missionWon(game)) {
    finishMission(game, true);
    done();
    return;
  }
  runEnemyPhase(game, done);
}
