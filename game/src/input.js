// ASHFALL LEGION — input.js
// One job: mouse + keyboard. Clicks on the canvas become game commands
// (select / move / attack / ability / buttons); keys do the same.
// It never draws and never owns rules — it calls the game functions.

'use strict';

const Input = {
  canvas: null,
  game: null,

  init(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    canvas.addEventListener('click', (e) => this.onClick(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
  },

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (CFG.canvasW / r.width),
      y: (e.clientY - r.top) * (CFG.canvasH / r.height),
    };
  },

  tileAt(p) {
    const x = Math.floor((p.x - CFG.gridX) / CFG.tile);
    const y = Math.floor((p.y - CFG.gridY) / CFG.tile);
    if (x < 0 || x >= CFG.cols || y < 0 || y >= CFG.rows) return null;
    return { x, y };
  },

  inside(p, b) {
    return b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  },

  onMove(e) {
    const g = this.game;
    const p = this.pos(e);
    if (g.screen !== 'battle' || g.phase !== 'player') {
      g.hover = null;
      g.preview = null;
      return;
    }
    const t = this.tileAt(p);
    g.hover = t;
    g.preview = null;
    if (t && g.selected && g.selected.alive && !g.selected.acted && !g.abilityMode) {
      const foe = unitAt(g.units, t.x, t.y);
      if (foe && foe.side === 'enemy' && inAttackRange(g.board, g.selected, t.x, t.y)) {
        g.preview = previewAttack(g.board, g.units, g.selected, foe);
        g.preview.target = foe;
      }
    }
  },

  onClick(e) {
    const g = this.game;
    const p = this.pos(e);
    AudioSys.ensure();

    if (g.screen === 'menu') {
      if (this.inside(p, g.menuButton)) {
        AudioSys.click();
        g.screen = 'map';
      }
      return;
    }
    if (g.screen === 'map') {
      if (this.inside(p, g.mapBackButton)) {
        AudioSys.click();
        g.screen = 'menu';
        return;
      }
      for (const b of g.mapButtons || []) {
        if (this.inside(p, b)) {
          AudioSys.select();
          g.screen = 'battle';
          startMission(g, b.n - 1);
          return;
        }
      }
      return;
    }

    // battle screen
    if (g.phase === 'won') {
      if (this.inside(p, g.victoryButton)) {
        AudioSys.click();
        if (g.victory.last) {
          g.screen = 'map';
        } else {
          startMission(g, g.campaign.missionIndex + 1);
        }
      }
      return;
    }
    if (g.phase === 'lost') {
      if (this.inside(p, g.defeatButton)) {
        AudioSys.click();
        startMission(g, g.campaign.missionIndex);
      }
      return;
    }
    if (g.phase !== 'player') return;

    // end turn button
    if (this.inside(p, g.endTurnButton)) {
      AudioSys.turn();
      endTurn(g, () => {});
      return;
    }
    // ability button
    if (this.inside(p, g.abilityButton)) {
      if (g.selected && !g.selected.acted) {
        AudioSys.click();
        g.abilityMode = g.abilityMode ? null : g.selected.cls;
      }
      return;
    }

    const t = this.tileAt(p);
    if (!t) return;
    const unit = unitAt(g.units, t.x, t.y);

    // ability targeting first
    if (g.abilityMode && g.selected) {
      const tg = abilityTargets(g, g.selected);
      const aimed = tg.tiles.some((tt) => tt.x === t.x && tt.y === t.y);
      if (aimed) {
        const res = useAbility(g, g.selected, t.x, t.y);
        for (const l of res.log) pushLog(g, l);
        if (res.ok) {
          if (g.selected.cls === 'sapper') AudioSys.oil();
          else if (g.selected.cls === 'longbow') AudioSys.pin();
          else if (g.selected.cls === 'mendicant') AudioSys.shield();
          else AudioSys.fire();
          g.abilityMode = null;
          this.afterAction(g);
        }
        return;
      }
      // clicked elsewhere: cancel ability mode, fall through to normal click
      g.abilityMode = null;
    }

    if (unit && unit.side === 'player' && unit.alive) {
      AudioSys.select();
      selectUnit(g, unit);
      return;
    }
    if (unit && unit.side === 'enemy' && g.selected) {
      if (g.selected.acted) {
        pushLog(g, g.selected.name + ' has already acted this turn.');
        AudioSys.miss();
        return;
      }
      // attack, but only in range
      if (inAttackRange(g.board, g.selected, t.x, t.y)) {
        this.doAttack(g, g.selected, unit);
        return;
      }
      pushLog(g, 'Out of range — move closer first.');
      AudioSys.miss();
      return;
    }
    if (g.selected && !g.selected.moved) {
      const dest = g.moveTiles.find((mt) => mt.x === t.x && mt.y === t.y);
      if (dest) {
        this.doMove(g, g.selected, t);
        return;
      }
    }
    // clicked empty ground: deselect
    selectUnit(g, null);
  },

  doMove(g, unit, t) {
    unit.x = t.x;
    unit.y = t.y;
    unit.moved = true;
    AudioSys.step();
    pushLog(g, unit.name + ' moves to (' + t.x + ',' + t.y + ')');
    // refresh overlays after moving: no more move tiles, attack tiles from the new spot
    g.moveTiles = [];
    g.attackTiles = unit.acted ? [] : attackRange(g.board, unit);
  },

  doAttack(g, attacker, target) {
    const res = rollAttack(g.board, g.units, attacker, target);
    attacker.acted = true;
    attacker.moved = true;
    attacker.lunge = 1;
    if (res.hit) {
      const dealt = applyDamage(target, res.dmg);
      g.campaign.stats.damageDealt += dealt;
      g.missionDamage = (g.missionDamage || 0) + dealt;
      addFloater(g, target, '-' + dealt, '#ffcf5e');
      AudioSys.slash();
      pushLog(g, attacker.name + ' hits ' + target.name + ' for ' + dealt);
      if (!target.alive) {
        // Slain are counted once, in finishMission, so burns and
        // abilities count the same as sword hits.
        pushLog(g, target.name + ' falls!');
        AudioSys.fall();
      }
    } else {
      addFloater(g, target, res.why, '#ff8a7a');
      AudioSys.miss();
      pushLog(g, attacker.name + ' attacks ' + target.name + ': ' + res.why);
    }
    this.afterAction(g);
  },

  // After any action: check the mission end, refresh the overlays.
  afterAction(g) {
    if (missionWon(g)) {
      finishMission(g, true);
      AudioSys.victory();
      return;
    }
    if (missionLost(g)) {
      finishMission(g, false);
      AudioSys.defeat();
      return;
    }
    if (g.selected) {
      g.moveTiles = g.selected.moved ? [] : moveRange(g.board, g.selected, g.units);
      g.attackTiles = g.selected.acted ? [] : attackRange(g.board, g.selected);
    }
    // If every Lantern has acted, nudge the player to end the turn.
    if (allPlayersDone(g.units)) {
      pushLog(g, 'All Lanterns have acted — press E to end the turn.');
    }
  },

  onKey(e) {
    const g = this.game;
    const k = e.key.toLowerCase();
    if (k === 'm') {
      const muted = AudioSys.toggleMute();
      pushLog(g, muted ? 'Sound muted.' : 'Sound on.');
      return;
    }
    if (g.screen === 'menu' && (k === 'enter' || k === ' ')) {
      g.screen = 'map';
      return;
    }
    if (g.screen === 'map' && k === 'escape') {
      g.screen = 'menu';
      return;
    }
    if (g.screen !== 'battle') return;

    if (g.phase === 'won' && k === 'enter') {
      if (g.victory.last) g.screen = 'map';
      else startMission(g, g.campaign.missionIndex + 1);
      return;
    }
    if (g.phase === 'lost' && (k === 'r' || k === 'enter')) {
      startMission(g, g.campaign.missionIndex);
      return;
    }
    if (g.phase !== 'player') return;

    if (k === 'e') {
      AudioSys.turn();
      endTurn(g, () => {});
    } else if (k === 'r') {
      startMission(g, g.campaign.missionIndex);
      pushLog(g, 'Mission restarted.');
    } else if (k === 'tab') {
      e.preventDefault();
      const next = nextReadyPlayer(g.units, g.selected);
      if (next) {
        AudioSys.select();
        selectUnit(g, next);
      }
    } else if (k === 'escape') {
      g.abilityMode = null;
      selectUnit(g, null);
    } else if (k >= '1' && k <= '4') {
      // 1 = the selected unit's ability (only one ability per class)
      if (k === '1' && g.selected && g.selected.side === 'player' && !g.selected.acted) {
        AudioSys.click();
        g.abilityMode = g.abilityMode ? null : g.selected.cls;
      }
    }
  },
};

function addFloater(g, unit, text, color) {
  const px = CFG.gridX + unit.x * CFG.tile + CFG.tile / 2;
  const py = CFG.gridY + unit.y * CFG.tile + 8;
  g.floaters.push({ x: px, y: py, text, color, life: 1 });
}
