import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeWav, renderFinal, validateRecipe } from '@arcadekernel/arcade-sound-kit/core';
import { FRACTURE_RECIPES, FRACTURE_SOUND_IDS } from '../src/fracture/audioRecipes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUT_DIR = resolve(__dirname, '../apps/mobile/assets/sfx');

async function main(): Promise<void> {
  mkdirSync(OUT_DIR, { recursive: true });

  for (const id of FRACTURE_SOUND_IDS) {
    const recipe = FRACTURE_RECIPES[id];
    const issues = validateRecipe(recipe);
    if (issues.length > 0) {
      throw new Error(`Invalid recipe "${id}": ${JSON.stringify(issues)}`);
    }

    const rendered = await renderFinal(recipe, {});
    const wavBytes = encodeWav(rendered.samples, {
      sampleRate: rendered.sampleRate,
      bitDepth: 16,
      peakDb: -1,
    });

    const outPath = resolve(OUT_DIR, `${id}.wav`);
    writeFileSync(outPath, wavBytes);
    console.log(`[sfx] ${id}.wav (${wavBytes.byteLength} bytes, ${rendered.sampleRate} Hz)`);
  }

  console.log(`\nGenerated ${FRACTURE_SOUND_IDS.length} WAV files in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
