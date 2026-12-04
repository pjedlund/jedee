// Writes the color token files worked out from colorSystem.json (see utils/color-tokens.js): colors.json, and the flat per-theme values in semanticColors.json, buttonColors.json and megamenuColors.json.
import fs from 'node:fs';
import {TOKENS_DIR} from '../utils/theme.js';
import {computedColorTokens} from '../utils/color-tokens.js';

const {colors, semanticColors, buttonColors, megamenuColors} = computedColorTokens();

fs.writeFileSync(`./${TOKENS_DIR}/colors.json`, JSON.stringify(colors, null, 2));
for (const [file, tokens] of Object.entries({semanticColors, buttonColors, megamenuColors})) fs.writeFileSync(`./${TOKENS_DIR}/${file}.json`, JSON.stringify(tokens, null, 2) + '\n');
