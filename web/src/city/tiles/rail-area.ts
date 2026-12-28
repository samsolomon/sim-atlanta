import type { BufferGeometry } from 'three';
import type { Row } from './packets';
import { landOriginY, unitsPerMetre } from './upload';

const step = 5;

// A publication owns its samplers, even if the next one has identical keys.
// Only the already charged position view is borrowed. A retired handle no
// longer owns any packet bytes and cannot answer queries for its successor.
export class RailArea {
  private positions?: Uint16Array;
  private readonly cols: number;
  readonly key: string;
  readonly bounds: Readonly<{ minX: number; minZ: number; maxX: number; maxZ: number }>;

  constructor(row: Pick<Row, 'key' | 'coverage'>, geometry: BufferGeometry) {
    const [minX, minZ, maxX, maxZ] = row.coverage;
    this.key = row.key;
    this.bounds = { minX, minZ, maxX, maxZ };
    const cols = this.cols = 1 + (maxX - minX) / step;
    const rows = 1 + (maxZ - minZ) / step;
    const p = geometry.getAttribute('position'), index = geometry.index?.array;
    if ((cols !== 161 && cols !== 101) || rows !== 161 || !p?.normalized || p.itemSize !== 3 ||
        !(p.array instanceof Uint16Array) || p.count !== rows * cols ||
        !(index instanceof Uint16Array) || index.length !== (cols - 1) * (rows - 1) * 6)
      throw Error('Invalid sharp ground grid ' + row.key);

    // Check the v1 writer's row order and diagonal before using constant-time
    // lookup. A validly hashed different triangulation must not change rail Y silently.
    const pos = p.array;
    let k = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = j * cols + i;
      if (pos[3*a] !== i * step * unitsPerMetre || pos[3*a+2] !== j * step * unitsPerMetre)
        throw Error('Invalid sharp ground vertex ' + row.key);
      if (i === cols - 1 || j === rows - 1) continue;
      const c = a + cols, d = c + 1;
      if (index[k++] !== a || index[k++] !== c || index[k++] !== d ||
          index[k++] !== a || index[k++] !== d || index[k++] !== a + 1)
        throw Error('Invalid sharp ground diagonal ' + row.key);
    }
    this.positions = pos;
  }

  dispose() { this.positions = undefined; }

  groundAt(x: number, z: number) {
    const p = this.positions;
    const { minX, minZ, maxX, maxZ } = this.bounds;
    if (!p || !(x >= minX && x <= maxX && z >= minZ && z <= maxZ)) return null;
    const u = (x - minX) / step, v = (z - minZ) / step;
    const i = Math.min(Math.floor(u), this.cols - 2), j = Math.min(Math.floor(v), (maxZ - minZ) / step - 1);
    const dz = v - j;
    let dx = u - i, a = 3 * (j * this.cols + i) + 1;
    // Lindbergh slides vertices horizontally by less than one grid
    // interval. Find the actual column at this z, then interpolate in
    // the triangle on the appropriate side of the original diagonal.
    if (this.key === '0/40/30') {
      const px = (x-minX)*unitsPerMetre;
      const edge = (k:number) => p[k-1]+dz*(p[k-1+3*this.cols]-p[k-1]);
      if (px < edge(a)) a -= 3;
      else if (px > edge(a+3)) a += 3;
      const left = edge(a), bottom = a + 3*this.cols;
      const diagonal = left + dz*(p[bottom+2]-p[bottom-1]);
      dx = px <= diagonal ? (px-left)/(p[bottom+2]-p[bottom-1])
        : dz + (px-diagonal)/(p[a+2]-p[a-1]);
    }
    const c = a + 3 * this.cols, d = c + 3;
    const h = dx <= dz
      ? (1 - dz) * p[a] + (dz - dx) * p[c] + dx * p[d]
      : (1 - dx) * p[a] + (dx - dz) * p[a + 3] + dz * p[d];
    return landOriginY + h / unitsPerMetre;
  }

  // Bridges, tunnels and unknown roads need their own vertical evidence.
  roadHeight(x: number, z: number, kind: 'ground' | 'bridge' | 'tunnel' | undefined) {
    return kind === 'ground' ? this.groundAt(x, z) : null;
  }
}
