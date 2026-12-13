// ASHFALL LEGION — entry program (Node 22, standard library only).
// Hands the game in: copies this repository's game/ and screenshots/
// beside this file into /output and writes /output/dossier.json with
// buildDossier from the kit's vendored library. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice in the grader; both runs write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// game/ first, then screenshots/ (copied only when present, so a bare
// checkout still fails loudly inside buildDossier instead of here).
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse, so the program fails here
// first, where its message can still be read.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: DOSSIER_MAX_IMAGES, max_bytes: DOSSIER_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('ASHFALL LEGION handed in: game/ + screenshots/ + dossier.json in ' + out);
} catch (err) {
  if (err instanceof DossierError) {
    // The gate would refuse this entry for the same reason; say so here,
    // where the builder can still read it, instead of failing silently.
    console.error('main.ts: no dossier.json written — the entry breaks a gate cap: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
