import {clampValue} from './clamp-generator.js';

/**
 * Flattens a DTCG token group to {key: value}, joining nested keys with hyphens.
 * @param {object} dtcgObject - DTCG-formatted token group
 * @param {string} prefix - accumulated key path (used in recursion)
 * @returns {object} flat map of {tokenKey: value}
 */
export const dtcgToTailwind = (dtcgObject, prefix = '') => {
  const result = {};

  for (const [key, node] of Object.entries(dtcgObject)) {
    if (key.startsWith('$')) continue;

    const path = prefix ? `${prefix}-${key}` : key;

    if (node === null || typeof node !== 'object') continue;

    if (node.$value !== undefined) {
      result[path] = node.$value;
    }
    // A node can be both a leaf ($value) and a group, e.g. "red" with a "subdued" child, so recurse either way.
    Object.assign(result, dtcgToTailwind(node, path));
  }

  return result;
};

/**
 * Like dtcgToTailwind, but turns fluid {min, max} values into clamp(); for spacing and font sizes.
 * @param {object} dtcgObject - DTCG-formatted token group with fluid {min, max} values
 * @returns {object} flat map of {tokenKey: clampString}
 */
export const dtcgFluidToTailwind = dtcgObject => {
  const flat = dtcgToTailwind(dtcgObject);

  return Object.fromEntries(
    Object.entries(flat).map(([key, val]) =>
      typeof val === 'object' && val !== null && 'min' in val
        ? [key, clampValue(val.min, val.max)]
        : [key, val]
    )
  );
};

/**
 * Like dtcgToTailwind, but turns Penpot-shaped shadow layers into a box-shadow string.
 * @param {object} dtcgObject - DTCG token group whose $values are layer arrays
 * @returns {object} flat map of {tokenKey: boxShadowString}
 */
export const dtcgShadowToTailwind = dtcgObject =>
  Object.fromEntries(
    Object.entries(dtcgToTailwind(dtcgObject)).map(([key, layers]) => [
      key,
      layers
        .map(l => `${l.offsetX}px ${l.offsetY}px ${l.blur}px ${l.spread}px ${l.color}`)
        .join(', ')
    ])
  );
