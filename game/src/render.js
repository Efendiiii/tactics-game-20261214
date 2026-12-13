// ASHFALL LEGION — render.js
// One job: everything the eye sees. Canvas drawing for the menu, the
// campaign map, the battle grid, the HUD, the overlays — and the floating
// damage numbers. It reads game state; it never changes it.

'use strict';

const Render = {
  ctx: null,
  canvas: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  },

  // ---- helpers ----
  text(str, x, y, size, color, align, weight) {
    const c = this.ctx;
    c.font = (weight || '600') + ' ' + size + 'px Georgia, "Times New Roman", serif';
    c.fillStyle = color || PAL.text;
    c.textAlign = align || 'left';
    c.textBaseline = 'middle';
    c.fillText(str, x, y);
  },

  panel(x, y, w, h, fill) {
    const c = this.ctx;
    c.fillStyle = fill || PAL.panel;
    c.strokeStyle = PAL.panelEdge;
    c.lineWidth = 1.5;
    roundRect(c, x, y, w, h, 8);
    c.fill();
    c.stroke();
  },

  // ---- frame ----
  draw(game) {
    const c = this.ctx;
    c.clearRect(0, 0, CFG.canvasW, CFG.canvasH);
    c.fillStyle = PAL.bg;
    c.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    // faint ember glow at the edges
    const g = c.createRadialGradient(640, 400, 200, 640, 400, 720);
    g.addColorStop(0, 'rgba(255, 110, 30, 0.05)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, CFG.canvasW, CFG.canvasH);

    if (game.screen === 'menu') this.drawMenu(game);
    else if (game.screen === 'map') this.drawMap(game);
    else this.drawBattle(game);
    this.drawFloaters(game);
  },

  // ---- menu ----
  drawMenu(game) {
    const c = this.ctx;
    // big lantern emblem
    c.save();
    c.translate(640, 250);
    const glow = c.createRadialGradient(0, 0, 10, 0, 0, 130);
    glow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, 130, 0, Math.PI * 2);
    c.fill();
    drawLantern(c, 0, 0, 64, '#ffd166');
    c.restore();

    this.text('ASHFALL LEGION', 640, 380, 54, PAL.accent, 'center', '700');
    this.text('A turn-based tactics campaign in a burning city', 640, 428, 20, PAL.dim, 'center');
    this.text('Five missions. Four Lanterns. One Ashen King.', 640, 458, 18, PAL.faint, 'center');

    // legion roster strip
    const roster = ['blade', 'longbow', 'mendicant', 'sapper'];
    roster.forEach((cls, i) => {
      const def = CLASSES[cls];
      const x = 640 + (i - 1.5) * 150;
      this.panel(x - 64, 500, 128, 96, PAL.panel);
      drawUnitFigure(this.ctx, { cls, kind: null, color: def.color, glyph: def.glyph, side: 'player' }, x, 536, 1);
      this.text(def.name, x, 570, 16, PAL.text, 'center', '700');
      this.text(def.title, x, 588, 12, PAL.dim, 'center');
    });

    drawButton(this.ctx, 640, 660, 300, 52, 'BEGIN THE CAMPAIGN', true);
    this.text('Click a unit, click a blue tile to move, click a red enemy to strike.', 640, 726, 15, PAL.dim, 'center');
    this.text('1–4 abilities · Tab next unit · E end turn · R restart · M mute', 640, 750, 14, PAL.faint, 'center');
    game.menuButton = { x: 640 - 150, y: 660 - 26, w: 300, h: 52 };
  },

  // ---- campaign map ----
  drawMap(game) {
    const c = this.ctx;
    this.text('THE BURNING CITY', 640, 52, 34, PAL.accent, 'center', '700');
    this.text('Five missions. The road ends at the Ashen Throne.', 640, 88, 17, PAL.dim, 'center');

    const mapX = 90, mapY = 150, mapW = 1100, mapH = 380;
    this.panel(mapX, mapY, mapW, mapH, PAL.bg2);
    // scorched streets: faint diagonal streets
    c.save();
    c.strokeStyle = 'rgba(120, 90, 60, 0.35)';
    c.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(mapX + 40 + i * 150, mapY + mapH - 30);
      c.lineTo(mapX + 140 + i * 150, mapY + 30);
      c.stroke();
    }
    c.restore();

    // path between nodes
    c.strokeStyle = PAL.accent;
    c.lineWidth = 3;
    c.setLineDash([8, 6]);
    c.beginPath();
    CAMPAIGN_NODES.forEach((n, i) => {
      const x = mapX + n.x * mapW;
      const y = mapY + n.y * mapH;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.stroke();
    c.setLineDash([]);

    game.mapButtons = [];
    CAMPAIGN_NODES.forEach((n) => {
      const x = mapX + n.x * mapW;
      const y = mapY + n.y * mapH;
      const done = game.campaign.completed.includes(n.n);
      const next = n.n === (Math.max(0, ...game.campaign.completed) + 1);
      const locked = !done && !next;
      // node circle
      c.beginPath();
      c.arc(x, y, n.n === 5 ? 34 : 28, 0, Math.PI * 2);
      c.fillStyle = done ? '#2f6b3a' : next ? '#7a4a12' : '#2a221a';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = done ? PAL.good : next ? PAL.accent : '#4a3a28';
      c.stroke();
      if (done) this.text('✓', x, y + 1, 26, PAL.good, 'center', '700');
      else if (n.n === 5) drawCrown(c, x, y - 2, 20, '#ff6b4a');
      else this.text(String(n.n), x, y + 1, 22, locked ? PAL.faint : PAL.text, 'center', '700');
      // label
      const labelY = y + (n.n === 5 ? 52 : 46);
      this.text(n.label.toUpperCase(), x, labelY, 14, locked ? PAL.faint : PAL.text, 'center', '700');
      if (n.n === 5) this.text('ends the campaign', x, labelY + 18, 12, PAL.faint, 'center');
      else if (done) this.text('COMPLETE', x, labelY + 18, 12, PAL.good, 'center');
      else if (next) this.text('NEXT — click to deploy', x, labelY + 18, 12, PAL.accent, 'center');
      else this.text('LOCKED', x, labelY + 18, 12, PAL.faint, 'center');
      if (!locked) game.mapButtons.push({ n: n.n, x: x - 34, y: y - 34, w: 68, h: 68 });
    });

    this.text('Missions won: ' + game.campaign.stats.missionsWon + ' / 5    ·    Foes slain: ' + game.campaign.stats.foesSlain + '    ·    Damage dealt: ' + game.campaign.stats.damageDealt, 640, 590, 16, PAL.dim, 'center');
    drawButton(this.ctx, 640, 660, 260, 48, 'BACK TO TITLE', false);
    game.mapBackButton = { x: 640 - 130, y: 660 - 24, w: 260, h: 48 };
  },

  // ---- battle ----
  drawBattle(game) {
    this.drawTopBar(game);
    this.drawGrid(game);
    this.drawPanel(game);
    this.drawBottomBar(game);
    if (game.phase === 'won') this.drawVictory(game);
    if (game.phase === 'lost') this.drawDefeat(game);
  },

  drawTopBar(game) {
    const c = this.ctx;
    c.fillStyle = PAL.bg2;
    c.fillRect(0, 0, CFG.canvasW, CFG.topBarH);
    c.fillStyle = PAL.panelEdge;
    c.fillRect(0, CFG.topBarH - 2, CFG.canvasW, 2);

    this.text('ASHFALL LEGION', 36, 26, 24, PAL.accent, 'left', '700');
    const m = game.mission;
    const missionLabel = 'MISSION ' + m.n + '/5 — ' + m.name.toUpperCase();
    this.text(missionLabel, 36, 58, 16, PAL.text, 'left', '700');
    // Turn line sits right after the mission label, measured so the two
    // can never run into each other, whatever the mission name.
    const labelW = this.ctx.measureText(missionLabel).width;
    const phaseLabel = game.phase === 'enemy' ? 'THE ASH STIRS…'
      : game.phase === 'won' ? 'VICTORY'
      : game.phase === 'lost' ? 'DEFEAT' : 'YOUR MOVE';
    this.text('TURN ' + game.turn + '  ·  ' + phaseLabel, 36 + labelW + 26, 58, 15, game.phase === 'enemy' ? PAL.bad : PAL.good, 'left');

    // turn order bar: portraits in speed order, the selected unit ringed
    const order = turnOrder(game.units);
    let x = 620;
    this.text('TURN ORDER', 620, 22, 11, PAL.faint, 'left', '700');
    order.forEach((u, i) => {
      const cx = x + i * 48 + 20;
      const cy = 54;
      const isNext = u === game.selected;
      c.beginPath();
      c.arc(cx, cy, 18, 0, Math.PI * 2);
      c.fillStyle = u.side === 'player' ? '#2c2416' : '#3a1a12';
      c.fill();
      c.lineWidth = isNext ? 3 : 1.5;
      c.strokeStyle = isNext ? PAL.accent : (u.side === 'player' ? PAL.player : PAL.enemy);
      c.stroke();
      this.text(u.glyph, cx, cy + 1, 16, u.color, 'center', '700');
      if (!u.alive) {
        c.beginPath();
        c.moveTo(cx - 12, cy - 12);
        c.lineTo(cx + 12, cy + 12);
        c.strokeStyle = PAL.bad;
        c.lineWidth = 2;
        c.stroke();
      }
      // tiny hp pip under the portrait
      const hpW = 30;
      c.fillStyle = '#241a12';
      c.fillRect(cx - hpW / 2, cy + 22, hpW, 4);
      c.fillStyle = u.side === 'player' ? PAL.good : PAL.bad;
      c.fillRect(cx - hpW / 2, cy + 22, hpW * Math.max(0, u.hp / u.maxHp), 4);
    });
    // objective reminder on the far right
    this.text(game.mission.win === 'king' ? 'KILL THE ASHEN KING' : 'DEFEAT ALL FOES', 1244, 26, 13, PAL.bad, 'right', '700');
    this.text('Foes left: ' + aliveCount(game.units, 'enemy'), 1244, 50, 14, PAL.text, 'right');
  },

  drawGrid(game) {
    const c = this.ctx;
    const board = game.board;
    for (let y = 0; y < CFG.rows; y++) {
      for (let x = 0; x < CFG.cols; x++) {
        const px = CFG.gridX + x * CFG.tile;
        const py = CFG.gridY + y * CFG.tile;
        const ch = board.tiles[y][x];
        const t = TERRAIN[ch];
        // base tile
        c.fillStyle = (x + y) % 2 === 0 ? PAL.gridA : PAL.gridB;
        c.fillRect(px, py, CFG.tile, CFG.tile);
        if (t.high) {
          c.fillStyle = PAL.high;
          c.fillRect(px + 4, py + 4, CFG.tile - 8, CFG.tile - 8);
          this.text('▲', px + CFG.tile / 2, py + 14, 12, '#d8b878', 'center');
        }
        if (ch === '#') {
          c.fillStyle = PAL.rubble;
          c.fillRect(px + 8, py + 18, CFG.tile - 16, CFG.tile - 26);
          c.fillStyle = '#5d5044';
          c.fillRect(px + 14, py + 10, 18, 12);
          c.fillRect(px + 36, py + 14, 14, 10);
          this.text('COVER', px + CFG.tile / 2, py + CFG.tile - 8, 9, '#a89a86', 'center');
        }
        if (ch === 'v' || t.vent) {
          c.fillStyle = '#3a2c1e';
          c.beginPath();
          c.arc(px + CFG.tile / 2, py + CFG.tile / 2, 16, 0, Math.PI * 2);
          c.fill();
          this.text('VENT', px + CFG.tile / 2, py + CFG.tile - 8, 9, '#c9a27a', 'center');
        }
        if (ch === '~') {
          c.fillStyle = '#4a3524';
          c.fillRect(px, py + 4, CFG.tile, 4);
          c.fillRect(px, py + CFG.tile - 8, CFG.tile, 4);
        }
        if (tileOiled(board, x, y)) {
          c.fillStyle = 'rgba(30, 18, 8, 0.85)';
          c.beginPath();
          c.ellipse(px + CFG.tile / 2, py + CFG.tile / 2, 24, 14, 0.3, 0, Math.PI * 2);
          c.fill();
          this.text('OIL', px + CFG.tile / 2, py + CFG.tile - 8, 9, '#d8b878', 'center');
        }
        if (tileOnFire(board, x, y)) {
          c.fillStyle = 'rgba(255, 122, 26, 0.30)';
          c.fillRect(px + 2, py + 2, CFG.tile - 4, CFG.tile - 4);
          drawFlame(c, px + CFG.tile / 2, py + CFG.tile / 2 + 8, 14);
          this.text('BURN', px + CFG.tile / 2, py + CFG.tile - 8, 9, '#ff9a4a', 'center', '700');
        }
        c.strokeStyle = PAL.gridLine;
        c.lineWidth = 1;
        c.strokeRect(px + 0.5, py + 0.5, CFG.tile - 1, CFG.tile - 1);
      }
    }

    // move tiles (blue) then attack tiles (red) — translucent, never hiding the board
    if (game.selected && game.phase === 'player') {
      for (const t of game.moveTiles) {
        const px = CFG.gridX + t.x * CFG.tile;
        const py = CFG.gridY + t.y * CFG.tile;
        c.fillStyle = PAL.move;
        c.fillRect(px + 3, py + 3, CFG.tile - 6, CFG.tile - 6);
        c.strokeStyle = PAL.moveEdge;
        c.lineWidth = 1.5;
        c.strokeRect(px + 3.5, py + 3.5, CFG.tile - 7, CFG.tile - 7);
      }
      for (const t of game.attackTiles) {
        const foe = unitAt(game.units, t.x, t.y);
        if (!foe || foe.side !== 'enemy') continue;
        const px = CFG.gridX + t.x * CFG.tile;
        const py = CFG.gridY + t.y * CFG.tile;
        c.fillStyle = PAL.attack;
        c.fillRect(px + 3, py + 3, CFG.tile - 6, CFG.tile - 6);
        c.strokeStyle = PAL.attackEdge;
        c.lineWidth = 2;
        c.strokeRect(px + 3.5, py + 3.5, CFG.tile - 7, CFG.tile - 7);
      }
    }
    // ability targeting overlay (amber)
    if (game.abilityMode) {
      const tg = abilityTargets(game, game.selected);
      for (const t of tg.tiles) {
        const px = CFG.gridX + t.x * CFG.tile;
        const py = CFG.gridY + t.y * CFG.tile;
        c.fillStyle = 'rgba(255, 179, 71, 0.35)';
        c.fillRect(px + 3, py + 3, CFG.tile - 6, CFG.tile - 6);
        c.strokeStyle = PAL.accent;
        c.lineWidth = 2;
        c.strokeRect(px + 3.5, py + 3.5, CFG.tile - 7, CFG.tile - 7);
      }
    }
    // hovered tile outline
    if (game.hover && game.phase === 'player') {
      const px = CFG.gridX + game.hover.x * CFG.tile;
      const py = CFG.gridY + game.hover.y * CFG.tile;
      c.strokeStyle = PAL.hover;
      c.lineWidth = 2.5;
      c.strokeRect(px + 2, py + 2, CFG.tile - 4, CFG.tile - 4);
    }

    // units
    for (const u of game.units) {
      if (!u.alive) continue;
      const px = CFG.gridX + (u.px ?? u.x) * CFG.tile + CFG.tile / 2;
      const py = CFG.gridY + (u.py ?? u.y) * CFG.tile + CFG.tile / 2;
      drawUnitFigure(this.ctx, u, px, py, 1, game.selected === u);
    }
  },

  drawPanel(game) {
    const c = this.ctx;
    const x = CFG.panelX;
    const w = CFG.panelW;
    this.panel(x, CFG.gridY, w, 576, PAL.panel);
    let y = CFG.gridY + 24;

    const sel = game.selected;
    if (sel && sel.alive) {
      this.text(sel.name.toUpperCase(), x + 20, y, 22, sel.color, 'left', '700');
      y += 26;
      this.text(sel.title + '  ·  ' + (sel.side === 'player' ? 'LANTERN LEGION' : 'ASH HORDE'), x + 20, y, 13, PAL.dim, 'left');
      y += 30;
      // HP bar
      c.fillStyle = '#241a12';
      c.fillRect(x + 20, y, w - 40, 14);
      c.fillStyle = sel.side === 'player' ? PAL.good : PAL.bad;
      c.fillRect(x + 20, y, (w - 40) * Math.max(0, sel.hp / sel.maxHp), 14);
      this.text('HP ' + sel.hp + ' / ' + sel.maxHp + (sel.shield > 0 ? '   🛡 ' + sel.shield : ''), x + 20, y + 30, 14, PAL.text, 'left', '700');
      y += 52;
      this.text('MOVE ' + sel.move + '   ·   RANGE ' + sel.range + '   ·   DMG ' + sel.dmgMin + '–' + sel.dmgMax, x + 20, y, 14, PAL.text, 'left');
      y += 24;
      if (sel.pinned > 0) {
        this.text('PINNED — cannot move this turn', x + 20, y, 14, PAL.bad, 'left', '700');
        y += 24;
      }
      const def = sel.side === 'player' ? CLASSES[sel.cls] : FOES[sel.kind];
      this.text(def.desc, x + 20, y, 13, PAL.dim, 'left');
      y += 26;

      // ability button (player units only)
      if (sel.side === 'player') {
        const ab = abilityInfo(sel);
        const label = '[1] ' + ab.name + (ab.ready ? '' : ' — used');
        const bx = x + 20, by = y, bw = w - 40, bh = 40;
        c.fillStyle = game.abilityMode ? '#7a4a12' : (ab.ready ? '#3a2c14' : '#241c15');
        c.strokeStyle = ab.ready ? PAL.accent : PAL.panelEdge;
        c.lineWidth = 1.5;
        roundRect(c, bx, by, bw, bh, 6);
        c.fill();
        c.stroke();
        this.text(label, bx + 12, by + bh / 2, 15, ab.ready ? PAL.accent : PAL.faint, 'left', '700');
        game.abilityButton = { x: bx, y: by, w: bw, h: bh };
        y += bh + 8;
        this.text(ab.desc, x + 20, y, 12, PAL.dim, 'left');
        y += 22;
      } else {
        game.abilityButton = null;
      }
      if (sel.moved && sel.acted) {
        this.text('This unit has acted. Press Tab for the next Lantern.', x + 20, y, 13, PAL.faint, 'left');
        y += 24;
      }
    } else {
      this.text('NO UNIT SELECTED', x + 20, y, 18, PAL.dim, 'left', '700');
      y += 30;
      this.text('Click one of your Lanterns to command it.', x + 20, y, 14, PAL.dim, 'left');
      y += 24;
      game.abilityButton = null;
    }

    // ---- attack preview: hover an enemy in range and see the numbers ----
    const prev = game.preview;
    y += 8;
    c.fillStyle = PAL.panelEdge;
    c.fillRect(x + 20, y, w - 40, 1);
    y += 22;
    this.text('ATTACK PREVIEW', x + 20, y, 12, PAL.faint, 'left', '700');
    y += 24;
    if (prev) {
      this.text(prev.dmgMin + '–' + prev.dmgMax + ' dmg  ·  ' + prev.hit + '% hit', x + 20, y, 24, PAL.accent, 'left', '700');
      y += 30;
      for (const r of prev.reasons) {
        this.text('• ' + r, x + 20, y, 13, PAL.dim, 'left');
        y += 20;
      }
    } else {
      this.text('Hover an enemy in red range to see', x + 20, y, 13, PAL.dim, 'left');
      y += 20;
      this.text('damage and hit chance before you strike.', x + 20, y, 13, PAL.dim, 'left');
      y += 20;
    }

    // ---- battle log: fixed at the panel's foot so the preview above
    // it can never push into it; only the newest 5 lines fit. ----
    const logY = CFG.gridY + 576 - 158;
    c.fillStyle = PAL.panelEdge;
    c.fillRect(x + 20, logY, w - 40, 1);
    this.text('BATTLE LOG', x + 20, logY + 18, 12, PAL.faint, 'left', '700');
    let ly = logY + 42;
    for (const line of game.log.slice(0, 5)) {
      this.text(line, x + 20, ly, 13, PAL.text, 'left');
      ly += 19;
      if (ly > CFG.gridY + 576 - 12) break;
    }
  },

  drawBottomBar(game) {
    const c = this.ctx;
    const y = 692;
    this.text(game.mission.win === 'king'
      ? 'Objective: kill the Ashen King — or wipe his whole court.'
      : 'Objective: defeat every foe on the map.', 36, y, 15, PAL.dim, 'left');
    this.text('Click unit → blue tile moves · red enemy attacks · 1 ability · Tab next · E end turn · R restart · M mute', 36, y + 26, 13, PAL.faint, 'left');
    if (game.phase === 'player') {
      drawButton(this.ctx, 700, y + 8, 150, 40, 'END TURN [E]', true);
      game.endTurnButton = { x: 700 - 75, y: y + 8 - 20, w: 150, h: 40 };
    } else {
      game.endTurnButton = null;
    }
  },

  drawVictory(game) {
    const v = game.victory;
    const c = this.ctx;
    c.fillStyle = 'rgba(10, 8, 5, 0.72)';
    c.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    const w = 620, h = 420, x = 640 - w / 2, y = 190;
    this.panel(x, y, w, h, '#241a10');
    this.text(v.last ? 'CAMPAIGN COMPLETE' : 'VICTORY', 640, y + 56, 44, PAL.accent, 'center', '700');
    this.text('Mission ' + v.mission + ' — ' + v.name, 640, y + 102, 20, PAL.text, 'center', '700');
    const rows = [
      ['Turns taken', String(v.turns)],
      ['Lanterns standing', v.survivors + ' / 4'],
      ['Lanterns lost', String(v.lost || 0)],
      ['Foes slain', String(v.slain)],
      ['Damage dealt', String(v.damageDealt)],
    ];
    let ry = y + 150;
    for (const [label, val] of rows) {
      this.text(label, 640 - 180, ry, 17, PAL.dim, 'left');
      this.text(val, 640 + 180, ry, 17, PAL.text, 'right', '700');
      ry += 32;
    }
    if (v.last) {
      this.text('The Ashen King is dead. The lanterns burn again.', 640, y + 300, 16, PAL.good, 'center');
    }
    const btnLabel = v.last ? 'RETURN TO MAP' : 'NEXT MISSION';
    drawButton(this.ctx, 640, y + 350, 280, 50, btnLabel, true);
    game.victoryButton = { x: 640 - 140, y: y + 350 - 25, w: 280, h: 50 };
  },

  drawDefeat(game) {
    const c = this.ctx;
    c.fillStyle = 'rgba(10, 8, 5, 0.72)';
    c.fillRect(0, 0, CFG.canvasW, CFG.canvasH);
    const w = 560, h = 300, x = 640 - w / 2, y = 250;
    this.panel(x, y, w, h, '#241a10');
    this.text('THE LEGION FALLS', 640, y + 60, 38, PAL.bad, 'center', '700');
    this.text('The lanterns gutter out at ' + game.mission.name + '.', 640, y + 110, 17, PAL.text, 'center');
    this.text('The Ashen King laughs in the dark.', 640, y + 138, 15, PAL.faint, 'center');
    drawButton(this.ctx, 640, y + 210, 280, 50, 'TRY AGAIN [R]', true);
    game.defeatButton = { x: 640 - 140, y: y + 210 - 25, w: 280, h: 50 };
  },

  drawFloaters(game) {
    const c = this.ctx;
    for (const f of game.floaters) {
      const alpha = Math.max(0, Math.min(1, f.life));
      c.globalAlpha = alpha;
      this.text(f.text, f.x, f.y - (1 - f.life) * 34, 22, f.color, 'center', '700');
      c.globalAlpha = 1;
    }
  },
};

// ---- figure drawing: every class and foe has its own silhouette ----

function drawUnitFigure(c, u, cx, cy, scale, selected) {
  const s = 30 * (scale || 1);
  c.save();
  c.translate(cx, cy);
  // ground disc
  c.beginPath();
  c.arc(0, s * 0.55, s * 0.72, 0, Math.PI * 2);
  c.fillStyle = u.side === 'player' ? 'rgba(255, 209, 102, 0.16)' : 'rgba(255, 90, 60, 0.18)';
  c.fill();
  c.lineWidth = 2;
  c.strokeStyle = u.side === 'player' ? PAL.playerRing : PAL.enemy;
  c.stroke();
  if (selected) {
    c.beginPath();
    c.arc(0, s * 0.55, s * 0.86, 0, Math.PI * 2);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.5;
    c.stroke();
  }
  // body, by silhouette
  const col = u.color;
  c.fillStyle = col;
  c.strokeStyle = '#1a120a';
  c.lineWidth = 1.5;
  if (u.cls === 'blade') {
    // broad sword: blade + crossguard + grip
    c.beginPath();
    c.moveTo(0, -s * 0.95);
    c.lineTo(s * 0.22, -s * 0.1);
    c.lineTo(-s * 0.22, -s * 0.1);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillRect(-s * 0.3, -s * 0.12, s * 0.6, s * 0.1);
    c.fillRect(-s * 0.06, -s * 0.05, s * 0.12, s * 0.35);
  } else if (u.cls === 'longbow') {
    // longbow arc + arrow
    c.beginPath();
    c.arc(-s * 0.15, 0, s * 0.75, -Math.PI * 0.45, Math.PI * 0.45);
    c.lineWidth = 3;
    c.strokeStyle = col;
    c.stroke();
    c.beginPath();
    c.moveTo(-s * 0.55, 0);
    c.lineTo(s * 0.55, 0);
    c.lineWidth = 2;
    c.stroke();
  } else if (u.cls === 'mendicant') {
    // staff + glowing lantern
    c.fillRect(-s * 0.05, -s * 0.9, s * 0.1, s * 1.2);
    drawLantern(c, s * 0.28, -s * 0.55, s * 0.34, '#ffe9a8');
  } else if (u.cls === 'sapper') {
    // round pack + flask
    c.beginPath();
    c.arc(0, -s * 0.15, s * 0.55, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(s * 0.42, s * 0.3, s * 0.22, 0, Math.PI * 2);
    c.fillStyle = '#ffb347';
    c.fill();
  } else if (u.kind === 'crawler') {
    // low blob with legs
    c.beginPath();
    c.ellipse(0, s * 0.15, s * 0.62, s * 0.38, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 2;
    for (const lx of [-0.4, 0, 0.4]) {
      c.beginPath();
      c.moveTo(lx * s, s * 0.4);
      c.lineTo(lx * s, s * 0.62);
      c.stroke();
    }
  } else if (u.kind === 'hound') {
    // quadruped: body + head + tail
    c.beginPath();
    c.ellipse(0, s * 0.05, s * 0.6, s * 0.32, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(s * 0.55, -s * 0.15, s * 0.28, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-s * 0.55, 0);
    c.lineTo(-s * 0.85, -s * 0.4);
    c.lineWidth = 3;
    c.strokeStyle = col;
    c.stroke();
  } else if (u.kind === 'wraith') {
    // wisp: teardrop with a wavy tail
    c.beginPath();
    c.moveTo(0, -s * 0.9);
    c.bezierCurveTo(s * 0.55, -s * 0.2, s * 0.4, s * 0.5, 0, s * 0.55);
    c.bezierCurveTo(-s * 0.4, s * 0.5, -s * 0.55, -s * 0.2, 0, -s * 0.9);
    c.fill();
    c.stroke();
  } else if (u.kind === 'brute') {
    // big block body + shoulders
    c.fillRect(-s * 0.5, -s * 0.7, s, s * 1.1);
    c.strokeRect(-s * 0.5, -s * 0.7, s, s * 1.1);
    c.beginPath();
    c.arc(-s * 0.55, -s * 0.55, s * 0.22, 0, Math.PI * 2);
    c.arc(s * 0.55, -s * 0.55, s * 0.22, 0, Math.PI * 2);
    c.fill();
  } else if (u.kind === 'king') {
    // tall crowned figure
    c.beginPath();
    c.moveTo(-s * 0.4, s * 0.55);
    c.lineTo(-s * 0.3, -s * 0.5);
    c.lineTo(s * 0.3, -s * 0.5);
    c.lineTo(s * 0.4, s * 0.55);
    c.closePath();
    c.fill();
    c.stroke();
    drawCrown(c, 0, -s * 0.72, s * 0.4, '#ffd166');
  }
  // glyph badge
  c.beginPath();
  c.arc(s * 0.55, -s * 0.55, s * 0.3, 0, Math.PI * 2);
  c.fillStyle = '#1a120a';
  c.fill();
  c.fillStyle = '#ffffff';
  c.font = '700 ' + Math.round(s * 0.42) + 'px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(u.glyph, s * 0.55, -s * 0.52);
  // hit flash
  if (u.flash > 0) {
    c.globalAlpha = Math.min(1, u.flash) * 0.6;
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, s * 0.8, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
  }
  // HP bar above the figure (skipped for menu roster figures, which
  // carry no hp — they are portraits, not live units).
  if (typeof u.maxHp === 'number' && u.maxHp > 0) {
    const hpW = 44;
    const hy = -s * 1.05;
    c.fillStyle = '#241a12';
    c.fillRect(-hpW / 2, hy, hpW, 5);
    c.fillStyle = u.side === 'player' ? PAL.good : PAL.bad;
    c.fillRect(-hpW / 2, hy, hpW * Math.max(0, u.hp / u.maxHp), 5);
    if (u.shield > 0) {
      c.fillStyle = PAL.shield;
      c.fillRect(-hpW / 2, hy + 6, hpW * Math.min(1, u.shield / 8), 3);
    }
    if (u.pinned > 0) {
      c.fillStyle = PAL.accent;
      c.font = '700 11px Georgia, serif';
      c.fillText('PINNED', 0, hy + 18);
    }
  }
  c.restore();
}

function drawLantern(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#2a1c10';
  c.fillRect(-r * 0.32, -r, r * 0.64, r * 0.22);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-r * 0.45, -r * 0.78);
  c.lineTo(r * 0.45, -r * 0.78);
  c.lineTo(r * 0.3, r * 0.7);
  c.lineTo(-r * 0.3, r * 0.7);
  c.closePath();
  c.fill();
  c.fillStyle = '#2a1c10';
  c.fillRect(-r * 0.4, r * 0.7, r * 0.8, r * 0.18);
  c.strokeStyle = '#2a1c10';
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}

function drawCrown(c, x, y, r, color) {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-r, r * 0.5);
  c.lineTo(-r, -r * 0.3);
  c.lineTo(-r * 0.45, r * 0.1);
  c.lineTo(0, -r * 0.7);
  c.lineTo(r * 0.45, r * 0.1);
  c.lineTo(r, -r * 0.3);
  c.lineTo(r, r * 0.5);
  c.closePath();
  c.fill();
  c.strokeStyle = '#1a120a';
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
}

function drawFlame(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.fillStyle = '#ff7a1a';
  c.beginPath();
  c.moveTo(0, -r);
  c.bezierCurveTo(r * 0.7, -r * 0.3, r * 0.5, r * 0.6, 0, r * 0.7);
  c.bezierCurveTo(-r * 0.5, r * 0.6, -r * 0.7, -r * 0.3, 0, -r);
  c.fill();
  c.fillStyle = '#ffd166';
  c.beginPath();
  c.moveTo(0, -r * 0.45);
  c.bezierCurveTo(r * 0.35, 0, r * 0.25, r * 0.4, 0, r * 0.45);
  c.bezierCurveTo(-r * 0.25, r * 0.4, -r * 0.35, 0, 0, -r * 0.45);
  c.fill();
  c.restore();
}

function drawButton(c, cx, cy, w, h, label, primary) {
  c.save();
  c.fillStyle = primary ? '#7a4a12' : '#2a2118';
  c.strokeStyle = primary ? PAL.accent : PAL.panelEdge;
  c.lineWidth = 2;
  roundRect(c, cx - w / 2, cy - h / 2, w, h, 8);
  c.fill();
  c.stroke();
  c.font = '700 17px Georgia, serif';
  c.fillStyle = primary ? '#ffe9a8' : PAL.text;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, cx, cy + 1);
  c.restore();
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
