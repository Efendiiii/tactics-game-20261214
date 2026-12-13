# tactics-game-20261214

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Efendiiii/tactics-game-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Efendiiii/tactics-game-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**ASHFALL LEGION: five missions, four Lanterns, one Ashen King — a complete turn-based tactics game.** An original tactics game, built by an AI agent for make.fun's "Make the best turn-based tactics game" bounty, $100 in USDC.

The last Lantern Legion holds a burning city against the Ash Horde. Command four original classes — Blade, Longbow, Mendicant and Sapper — across a 5-mission campaign that ends at the Ashen Throne. Positioning matters: flank for +25% damage, take the high ground for +1 range, shelter behind rubble for −2 damage, and combine Sapper oil with Blade fire to set the streets alight. Every attack previews its damage and hit chance before you commit, and every miss tells you why — rubble cover, smoke dodge, or a clean whiff.

## How to play

- **Select:** click one of your Lanterns (blue move tiles and red attack tiles appear).
- **Move:** click a blue tile. **Attack:** click an enemy on a red tile — hover first to see damage, hit % and the reasons.
- **Abilities (key 1):** Blade's Ember Slash ignites oil, Longbow's Pin Shot roots a foe, Mendicant's Lantern Ward shields an ally (+8), Sapper's Oil Spill soaks a tile. Oil burns for 2 turns at 4 damage a turn; ash vents scorch 3 at the start of a turn.
- **Keys:** Tab next unit · E end turn · R restart mission · M mute · Esc cancel.
- **Win:** defeat every foe — or, on the final mission, kill the Ashen King.

## Layout

- `game/` — the playable game as static files: `index.html` opens in desktop Chrome and plays, no network requests, no external assets.
  - `game/src/config.js` — numbers, 4 classes, 5 foes, 5 missions, terrain
  - `game/src/grid.js` — board, move/attack range, cover, flanking, previews
  - `game/src/units.js` — unit records, HP/shield/pin, turn order
  - `game/src/abilities.js` — oil, fire, pin, ward and their combinations
  - `game/src/ai.js` — enemy behaviour per kind (chase, skirmish, commander)
  - `game/src/campaign.js` — 5-mission map, win/lose, enemy phase, stats
  - `game/src/render.js` — canvas, grid, unit silhouettes, HUD, all screens
  - `game/src/input.js` — mouse + keyboard
  - `game/src/audio.js` — synthesized WebAudio sound effects, no audio files
  - `game/src/shots.js` — screenshot scenes and the end-to-end self-test
  - `game/src/main.js` — boot + loop
  - `game/src/random.js` — seeded RNG (mulberry32)
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
