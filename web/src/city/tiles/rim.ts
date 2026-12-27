import type { Tile } from './atlas';
import type { PlaceholderAreaData } from '../placeholder-data';

// The six pinned covers already carry every 5 m vertex of their sharp
// southern boundaries, even where the rest of a cover is coarse.
const left = -1000, right = 3500, z = -6500, spacing = 5;
export function readRim(tiles: Iterable<Tile>) {
  const y = new Float32Array((right - left) / spacing + 1).fill(NaN);
  for (const { mesh, offset, count } of tiles) {
    const p = mesh.geometry.attributes.position.array;
    for (let i = offset * 3; i < (offset + count) * 3; i += 3) {
      if (mesh.position.z + p[i + 2] / 40 !== z) continue;
      const j = (mesh.position.x + p[i] / 40 - left) / spacing;
      const h = Math.fround(p[i + 1] / 40 - 323.8);
      if (!Number.isInteger(j) || j < 0 || j >= y.length || (!Number.isNaN(y[j]) && y[j] !== h))
        throw Error('Inconsistent strip rim');
      y[j] = h;
    }
  }
  if (y.some(v => !Number.isFinite(v))) throw Error('Incomplete strip rim');
  return (area: PlaceholderAreaData['area']) => {
    const b = area.bounds;
    if (b.minZ !== z || (area.id !== 'r16' && area.id !== 'east-s1')) return;
    return y.subarray((b.minX - left) / spacing, (b.maxX - left) / spacing + 1);
  };
}
