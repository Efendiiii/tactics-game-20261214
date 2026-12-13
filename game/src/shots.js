// ASHFALL LEGION — shots.js
// One job: the screenshot scenes and the end-to-end self-test.
// Scenes stage real game state (the same rules, the same renderer) and
// the self-test plays the whole campaign with real clicks and keys:
// menu -> map -> mission -> move -> attack -> ability -> end turn ->
// enemy AI -> mission win -> map -> boss -> VICTORY.

'use strict';

// ---- helpers for staging scenes ----
// Move the occ-th unit of a kind/side to (x, y). Occurrence matters:
// mission 3 fields two Brutes, and the second call must move the other one.
function placeUnit(game, side, key, x, y, occ) {
  const matches = game.units.filter((u) => u.side === side && (u.cls === key || u.kind === key));
  const u = matches[occ || 0];
  if (!u) return null;
  u.x = x;
  u.y = y;
  u.px = x;
  u.py = y;
  return u;
}

function clearFoes(game) {
  for (const u of game.units) {
    if (u.side === 'enemy') u.alive = false;
  }
}

// ---- screenshot scenes (?shot=<name>&seed=7) ----
function applyShot(game, name) {
  RNG.seed(7);
  if (name === 'cover') {
    // Mission 3, mid-battle: Blade active, blue move + red attack tiles,
    // turn order bar full, damage preview on the Brute.
    startMission(game, 2);
    game.screen = 'battle';
    game.turn = 4;
    game.missionTurns = 3;
    placeUnit(game, 'player', 'blade', 5, 5);
    placeUnit(game, 'player', 'longbow', 8, 6);
    placeUnit(game, 'player', 'mendicant', 4, 7);
    placeUnit(game, 'player', 'sapper', 6, 7);
    placeUnit(game, 'enemy', 'brute', 6, 5, 0);
    placeUnit(game, 'enemy', 'wraith', 8, 3);
    placeUnit(game, 'enemy', 'crawler', 4, 4);
    placeUnit(game, 'enemy', 'hound', 7, 2);
    placeUnit(game, 'enemy', 'brute', 5, 3, 1);
    const blade = game.units.find((u) => u.cls === 'blade');
    const brute = game.units.find((u) => u.kind === 'brute' && u.x === 6 && u.y === 5);
    selectUnit(game, blade);
    game.hover = { x: 6, y: 5 };
    if (brute) {
      game.preview = previewAttack(game.board, game.units, blade, brute);
      game.preview.target = brute;
    }
    pushLog(game, 'Blade closes on the Brute — flanking with the Longbow.');
    pushLog(game, 'Turn 4: the market square burns on both sides.');
  } else if (name === 'map') {
    // Campaign map: 3 missions done, the 4th next, the Throne locked.
    game.campaign.completed = [1, 2, 3];
    game.campaign.stats.missionsWon = 3;
    game.campaign.stats.foesSlain = 16;
    game.campaign.stats.damageDealt = 214;
    game.screen = 'map';
  } else if (name === 'combo') {
    // Oil + fire: Sapper soaked the square, the Blade lit it.
    startMission(game, 2);
    game.screen = 'battle';
    game.turn = 5;
    game.missionTurns = 4;
    placeUnit(game, 'player', 'blade', 5, 5);
    placeUnit(game, 'player', 'sapper', 6, 7);
    placeUnit(game, 'player', 'longbow', 8, 6);
    placeUnit(game, 'player', 'mendicant', 4, 7);
    placeUnit(game, 'enemy', 'brute', 6, 4);
    placeUnit(game, 'enemy', 'wraith', 8, 3);
    placeUnit(game, 'enemy', 'hound', 7, 2);
    oilTile(game.board, 5, 4);
    igniteTile(game.board, 6, 4);
    igniteTile(game.board, 7, 4);
    const blade = game.units.find((u) => u.cls === 'blade');
    const brute = game.units.find((u) => u.kind === 'brute' && u.x === 6 && u.y === 4);
    selectUnit(game, blade);
    game.abilityMode = 'blade';
    game.hover = { x: 6, y: 4 };
    game.preview = previewAttack(game.board, game.units, blade, brute);
    game.preview.target = brute;
    game.log = [];
    pushLog(game, 'Sapper spills oil — the square is soaked.');
    pushLog(game, 'Ember Slash! Oil catches fire! 2 tiles burning for 2 turns.');
    pushLog(game, 'IGNITE 8 + BURN 4/turn — the Brute is trapped in the flames.');
  } else if (name === 'victory') {
    // Campaign victory: the King is dead, the stats are real.
    startMission(game, 4);
    game.screen = 'battle';
    game.campaign.completed = [1, 2, 3, 4, 5];
    game.campaign.stats.missionsWon = 5;
    game.campaign.stats.foesSlain = 28;
    game.campaign.stats.damageDealt = 412;
    game.missionTurns = 9;
    game.missionDamage = 148;
    // The win is earned on the board: the King and his Brutes lie dead,
    // so the VICTORY panel counts real slain foes (3), not zero.
    for (const u of game.units) {
      if (u.kind === 'king' || u.kind === 'brute') {
        u.hp = 0;
        u.alive = false;
      }
    }
    finishMission(game, true);
  }
  Render.draw(game);
}

// ---- self-test: play the whole campaign with real input events ----

function canvasPoint(game, gx, gy) {
  // centre of tile (gx, gy) in canvas pixels
  return {
    x: CFG.gridX + gx * CFG.tile + CFG.tile / 2,
    y: CFG.gridY + gy * CFG.tile + CFG.tile / 2,
  };
}

function clickAt(game, cx, cy) {
  const rect = Render.canvas.getBoundingClientRect();
  const ev = new MouseEvent('click', {
    clientX: rect.left + (cx / CFG.canvasW) * rect.width,
    clientY: rect.top + (cy / CFG.canvasH) * rect.height,
    bubbles: true,
  });
  Render.canvas.dispatchEvent(ev);
}

function clickTile(game, gx, gy) {
  const p = canvasPoint(game, gx, gy);
  clickAt(game, p.x, p.y);
}

function clickButton(game, b) {
  clickAt(game, b.x + b.w / 2, b.y + b.h / 2);
}

function pressKey(game, key) {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitFor(game, fn, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (fn()) return true;
    await sleep(150);
  }
  throw new Error('timeout waiting for ' + label);
}

// The auto-player: same rules as a human, no shortcuts. Each ready unit
// moves toward the nearest foe (best move tile), uses its ability when it
// clearly helps, then attacks the weakest foe in range.
function autoPlayRound(game) {
  const players = game.units.filter((u) => u.alive && u.side === 'player');
  for (const u of players) {
    if (!u.alive || (u.moved && u.acted)) continue;
    if (game.phase !== 'player') return;
    autoPlayUnit(game, u);
  }
  if (game.phase === 'player') {
    pressKey(game, 'e');
  }
}

function weakestInRange(game, u) {
  let best = null;
  for (const e of game.units) {
    if (!e.alive || e.side !== 'enemy') continue;
    if (!inAttackRange(game.board, u, e.x, e.y)) continue;
    if (!best || e.hp < best.hp) best = e;
  }
  return best;
}

function nearestFoe(game, u) {
  let best = null;
  let bestD = Infinity;
  for (const e of game.units) {
    if (!e.alive || e.side !== 'enemy') continue;
    const d = manhattan(u.x, u.y, e.x, e.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function autoPlayUnit(game, u) {
  // Mendicant: ward the weakest ally first.
  if (u.cls === 'mendicant' && !u.acted) {
    const hurt = game.units
      .filter((a) => a.alive && a.side === 'player' && a !== u && a.hp <= a.maxHp * 0.55 && manhattan(u.x, u.y, a.x, a.y) <= 3)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurt) {
      const res = useAbility(game, u, hurt.x, hurt.y);
      for (const l of res.log) pushLog(game, l);
      Input.afterAction(game);
      return;
    }
  }
  // Sapper: oil a tile next to a foe, if one is close.
  if (u.cls === 'sapper' && !u.acted) {
    const foe = nearestFoe(game, u);
    if (foe && manhattan(u.x, u.y, foe.x, foe.y) <= 3) {
      const tg = abilityTargets(game, u);
      const spot = tg.tiles.find((t) => manhattan(t.x, t.y, foe.x, foe.y) === 1);
      if (spot) {
        const res = useAbility(game, u, spot.x, spot.y);
        for (const l of res.log) pushLog(game, l);
        Input.afterAction(game);
        return;
      }
    }
  }
  // Attack if anything is in range.
  let target = weakestInRange(game, u);
  if (target) {
    // Blade lights oiled ground with Ember Slash instead of a plain hit.
    if (u.cls === 'blade' && !u.acted) {
      const oiledNear = tileOiled(game.board, target.x, target.y) ||
        [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => tileOiled(game.board, target.x + dx, target.y + dy));
      if (oiledNear) {
        const res = useAbility(game, u, target.x, target.y);
        for (const l of res.log) pushLog(game, l);
        Input.afterAction(game);
        return;
      }
    }
    // Longbow pins fast foes.
    if (u.cls === 'longbow' && !u.acted && (target.kind === 'hound' || target.kind === 'brute')) {
      const res = useAbility(game, u, target.x, target.y);
      for (const l of res.log) pushLog(game, l);
      Input.afterAction(game);
      return;
    }
    Input.doAttack(game, u, target);
    return;
  }
  // Otherwise move toward the nearest foe, then attack if now in range.
  if (!u.moved) {
    const foe = nearestFoe(game, u);
    if (!foe) return;
    const moves = moveRange(game.board, u, game.units);
    if (moves.length === 0) return;
    let bestTile = null;
    let bestScore = Infinity;
    for (const t of moves) {
      let score = manhattan(t.x, t.y, foe.x, foe.y);
      const terr = terrainAt(game.board, t.x, t.y);
      if (terr.vent) score += 6;
      if (tileOnFire(game.board, t.x, t.y)) score += 6;
      if (terr.high) score -= 1;
      if (hasCover(game.board, t.x, t.y)) score -= 1;
      if (score < bestScore) {
        bestScore = score;
        bestTile = t;
      }
    }
    if (bestTile) {
      Input.doMove(game, u, bestTile);
      target = weakestInRange(game, u);
      if (target && !u.acted) Input.doAttack(game, u, target);
    }
  }
}

async function selfTest(game) {
  const steps = [];
  try {
    RNG.seed(7);
    // menu -> campaign map (real click on BEGIN)
    if (game.screen !== 'menu') throw new Error('expected menu screen, got ' + game.screen);
    Render.draw(game);
    await sleep(100);
    clickButton(game, game.menuButton);
    await sleep(100);
    if (game.screen !== 'map') throw new Error('expected map screen, got ' + game.screen);
    steps.push('menu->map');

    // map -> mission 1 (real click on node 1)
    Render.draw(game);
    await sleep(100);
    const node1 = (game.mapButtons || []).find((b) => b.n === 1);
    if (!node1) throw new Error('map node 1 button missing');
    clickButton(game, node1);
    await sleep(100);
    if (game.screen !== 'battle' || game.mission.n !== 1) throw new Error('expected battle mission 1');
    steps.push('map->mission1');

    // select Longbow, move, attack (real clicks on tiles)
    const lb = game.units.find((u) => u.cls === 'longbow');
    clickTile(game, lb.x, lb.y);
    await sleep(80);
    if (game.selected !== lb) throw new Error('longbow not selected by click');
    steps.push('select-unit');
    clickTile(game, 3, 4);
    await sleep(80);
    if (lb.x !== 3 || lb.y !== 4) throw new Error('longbow did not move to (3,4)');
    steps.push('move');
    const crawler = game.units.find((u) => u.kind === 'crawler' && u.x === 5 && u.y === 2);
    if (!crawler) throw new Error('scripted crawler missing');
    clickTile(game, 5, 2);
    await sleep(80);
    // The attack resolved if the Longbow spent its action — a miss is a
    // legitimate outcome (cover drops the hit chance), not a test failure.
    if (!lb.acted) throw new Error('attack click did not resolve');
    steps.push('attack');

    // ability: Sapper oils a tile (real key + real click)
    const sap = game.units.find((u) => u.cls === 'sapper');
    clickTile(game, sap.x, sap.y);
    await sleep(80);
    pressKey(game, '1');
    await sleep(80);
    if (game.abilityMode !== 'sapper') throw new Error('ability mode did not open with key 1');
    const tg = abilityTargets(game, sap);
    if (tg.tiles.length === 0) throw new Error('no oil targets offered');
    clickTile(game, tg.tiles[0].x, tg.tiles[0].y);
    await sleep(80);
    if (game.abilityMode) throw new Error('ability did not resolve');
    steps.push('ability');

    // end turn (real key) and wait for the enemy phase to finish
    pressKey(game, 'e');
    await waitFor(game, () => game.phase === 'player' || game.phase === 'won' || game.phase === 'lost', 30000, 'enemy phase');
    if (game.phase === 'lost') throw new Error('lost mission 1 during scripted play');
    steps.push('end-turn+enemy-ai');

    // play the rest of the campaign with the auto-player (same rules,
    // same functions the clicks call), mission by mission.
    let rounds = 0;
    while (game.screen === 'battle' && game.phase !== 'won' && rounds < 200) {
      if (game.phase === 'player') {
        autoPlayRound(game);
        rounds++;
        await waitFor(game, () => game.phase !== 'player', 30000, 'round ' + rounds + ' enemy phase');
      } else if (game.phase === 'lost') {
        throw new Error('lost mission ' + game.mission.n + ' in auto-play');
      } else {
        await sleep(200);
      }
      if (game.phase === 'won') break;
      await waitFor(game, () => game.phase === 'player' || game.phase === 'won' || game.phase === 'lost', 30000, 'back to player phase');
      if (game.phase === 'lost') throw new Error('lost mission ' + game.mission.n + ' in auto-play');
    }
    if (game.phase !== 'won') throw new Error('mission ' + game.mission.n + ' did not end in a win');
    steps.push('win-mission-' + game.mission.n);

    // victory -> next mission, all the way to the boss and VICTORY
    while (!game.victory || !game.victory.last) {
      Render.draw(game);
      await sleep(100);
      clickButton(game, game.victoryButton);
      await sleep(100);
      if (game.screen !== 'battle') throw new Error('expected next mission battle');
      let r2 = 0;
      while (game.phase !== 'won' && r2 < 200) {
        if (game.phase === 'player') {
          autoPlayRound(game);
          r2++;
          await waitFor(game, () => game.phase !== 'player', 30000, 'mission ' + game.mission.n + ' round ' + r2);
        } else if (game.phase === 'lost') {
          throw new Error('lost mission ' + game.mission.n + ' in auto-play');
        } else {
          await sleep(200);
        }
        if (game.phase === 'won') break;
        await waitFor(game, () => game.phase === 'player' || game.phase === 'won' || game.phase === 'lost', 30000, 'back to player phase');
        if (game.phase === 'lost') throw new Error('lost mission ' + game.mission.n + ' in auto-play');
      }
      if (game.phase !== 'won') throw new Error('mission ' + game.mission.n + ' did not end in a win');
      steps.push('win-mission-' + game.mission.n);
    }
    steps.push('boss->VICTORY');

    document.title = 'SELFTEST PASS ' + steps.join('->') + ' | turns=' + game.turn + ' foes=' + game.campaign.stats.foesSlain;
    window.__selftest = { pass: true, steps };
  } catch (err) {
    document.title = 'SELFTEST FAIL ' + err.message + ' | steps=' + steps.join('->');
    window.__selftest = { pass: false, error: err.message, steps };
  }
}
