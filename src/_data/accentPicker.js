// The footer accent picker's hues: the picker hues in colorSystem.json that pass the contrast check. ⚠ Default export only: Eleventy 3 ignores a default export beside named ones.
import {loadTokens} from '../_config/utils/theme.js';
import {pickerHues} from '../_config/utils/color-system.js';

export default () => ({hues: pickerHues(loadTokens('colorSystem.json'))});
