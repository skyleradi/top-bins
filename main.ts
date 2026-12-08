// TOP BINS — a 3D soccer game for make.fun's "Make the best soccer game" bounty.
//
// This program is the hand-in, not the game: it copies game/ (the static,
// offline browser build) and screenshots/ to /output, then writes
// /output/dossier.json with the kit's own buildDossier, so the byte-for-byte
// check the scorer runs sees exactly what this library writes.
//
// Node 22, standard library only. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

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

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json). Only text_max_bytes shapes the
// bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// 1. the playable game, whole
mkdirSync(out, { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });

// 2. the screenshots the judge looks at, in name order
const shotsIn = join(root, 'screenshots');
const shotsOut = join(out, 'screenshots');
mkdirSync(shotsOut, { recursive: true });
if (existsSync(shotsIn)) cpSync(shotsIn, shotsOut, { recursive: true });

// 3. the dossier, built by the kit's library from what was just copied
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const bytes = Buffer.byteLength(dossier);
  console.log(`dossier.json written: ${bytes.toLocaleString('en-US')} bytes`);
  console.log(`game/ and screenshots/ copied to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  console.error('the scorer would refuse this entry too; fix the file it names');
  process.exitCode = 1;
}
