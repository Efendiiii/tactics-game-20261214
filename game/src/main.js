// ASHFALL LEGION — main.js
// One job: boot + loop. Builds the game state, wires canvas + input,
// runs the animation frame, and routes ?shot= / ?selftest= modes.

'use strict';

function newGame() {
  return {
    screen: 'menu',           // 'menu' | 'map' | 'battle'
    campaign: newCampaign(),
    mission: MISSIONS[0],
    board: null,
    units: [],
    turn: 1,
    round: 1,
    phase: 'player',          // 'player' | 'enemy' | 'won' | 'lost'
    selected: null,
    hover: null,
    preview: null,
    abilityMode: null,        // class key while aiming an ability
    moveTiles: [],
    attackTiles: [],
    log: [],
    floaters: [],
    victory: null,
    missionTurns: 0,
    missionDamage: 0,
    missionStartHp: 0,
    menuButton: null,
    mapButtons: [],
    mapBackButton: null,
    abilityButton: null,
    endTurnButton: null,
    victoryButton: null,
    defeatButton: null,
  };
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = params.get('seed');
  if (seedParam !== null) RNG.seed(Number(seedParam) || 7);
  else RNG.seed((Date.now() % 2147483647) || 7);

  const canvas = document.getElementById('game');
  if (!canvas) {
    document.title = 'ASHFALL LEGION — canvas missing';
    return;
  }
  const game = newGame();
  window.__ashfall = game;
  window.__ashfallVersion = 'ashfall-legion-1.0';

  Render.init(canvas);
  Input.init(canvas, game);
  // Boot on mission 1 so the board exists under the menu; the menu
  // itself is only a screen over it, and starting a campaign from the
  // map always re-runs startMission for the chosen node.
  startMission(game, 0);
  game.screen = 'menu';
  game.selected = null;

  const shot = params.get('shot');
  if (shot) {
    applyShot(game, shot);
  } else if (params.get('selftest') === '1') {
    // The self-test drives the game; keep the loop running under it.
    setTimeout(() => selfTest(game), 300);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // ease unit pixel positions toward their tiles; decay hit flashes
    for (const u of game.units) {
      if (u.px === undefined) { u.px = u.x; u.py = u.y; }
      u.px += (u.x - u.px) * Math.min(1, dt * 14);
      u.py += (u.y - u.py) * Math.min(1, dt * 14);
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
      if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - dt * 4);
    }
    // floaters rise and fade
    for (const f of game.floaters) f.life -= dt * 0.9;
    game.floaters = game.floaters.filter((f) => f.life > 0);
    Render.draw(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
