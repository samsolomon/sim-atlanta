// Embed the pre-baked crowns in the neighborhood's existing lazy request.
import { readFile } from 'node:fs/promises';

// Rows south and east of today's board are baked on their own (expanded_canopy.py --south-row, --east-row).
const packs = await Promise.all(['crowns.json', 'summerhill-north.json', ...Array.from({ length: 11 }, (_, i) => `east-s${i + 1}.json`)].map(async file =>
  JSON.parse(await readFile(new URL(`../pipeline/prototypes/expanded-canopy/${file}`, import.meta.url)))));
const crowns = Object.assign({}, ...packs);
export function withCanopy(bytes) {
  const context = JSON.parse(bytes);
  const { trees, lowCount } = crowns[context.name];
  return JSON.stringify({ ...context, trees, treeLowCount: lowCount, treeSource:
    'City of Atlanta / Georgia Tech 2023 Urban Tree Canopy; Meta & WRI canopy heights (Tolan et al., 2024, CC BY 4.0); USDA NAIP 2023. Crown centers and sizes inferred.' }) + '\n';
}
