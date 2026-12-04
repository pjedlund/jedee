// The hues the footer's accent picker offers: colorSystem.json's picker hues that pass the contrast check (utils/color-system.js). ⚠ Default export only.
import {loadTokens} from '../_config/utils/theme.js';
import {pickerHues} from '../_config/utils/color-system.js';

export default () => ({hues: pickerHues(loadTokens('colorSystem.json'))});
