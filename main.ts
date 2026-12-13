// main.ts — hands The Gloaming Creel in: copies game/ and screenshots/ from
// this repository to the output directory and writes dossier.json with the
// kit's buildDossier, byte for byte as the gate rebuilds it. The grader
// runs this twice in a sandbox; both runs must write identical bytes, so
// nothing here reads the clock, the network, or anything outside the repo.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// This bounty's caps: a 160 KiB dossier text, at most 4 screenshots of at
// most 256 KiB each, game/ at most 993 entries and 48 MiB, paths to 1000
// UTF-8 bytes. buildDossier refuses anything past them.
const caps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(repoRoot, caps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`gloaming-creel: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${outputDir}`);
