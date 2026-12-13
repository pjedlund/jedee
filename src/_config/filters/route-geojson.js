import fs from 'node:fs';

// Reads the .geojson beside an activity post (page.inputPath with the extension swapped) for activity.njk to inline; "" when there is none.
export function routeGeoJSON(inputPath) {
  const p = inputPath.replace(/\.md$/, '.geojson');
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}
