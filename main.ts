// Packs Pentimento: copies game/ and screenshots/ from beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR or /output) and writes dossier.json there with buildDossier.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  mkdirSync(out, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const src = join(here, name);
    const dst = join(out, name);
    rmSync(dst, { recursive: true, force: true });
    if (existsSync(src)) cpSync(src, dst, { recursive: true });
    else mkdirSync(dst, { recursive: true });
  }
  const bytes = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), bytes);
  console.log(`dossier.json written to ${out} (${bytes.length} bytes, game/ and screenshots/ copied)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
