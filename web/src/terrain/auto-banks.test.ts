import { describe, expect, it } from 'vitest';
import { ribbons, sectionAt } from './connector-corridor';
import { autoBanks, benches, levelStrip, pads, type Bench } from './auto-banks';
import type { P2 } from '../vignette/geom';

// A long straight at-grade carriageway, and the ground as a function of the signed distance off
// its outer edge (positive outward).
const road = ribbons.filter(r => r.kind === 'ground' && !r.link && r.line.length > 200).sort((a, b) => b.line.length - a.line.length)[0];
const edge: { x: number; z: number; ux: number; uz: number }[] = [];
for (let s = 0; s <= road.line.length; s += 1) {
  const row = sectionAt(road, s), w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) || 1;
  edge.push({ x: row.outer[0], z: row.outer[1], ux: (row.outer[0] - row.inner[0]) / w, uz: (row.outer[1] - row.inner[1]) / w });
}
const cells = new Map<string, typeof edge>();
for (const e of edge) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
  const k = (Math.floor(e.x / 10) + i) + ',' + (Math.floor(e.z / 10) + j); const l = cells.get(k); if (l) l.push(e); else cells.set(k, [e]);
}
/** Signed distance off the road's outer edge (positive outward), or -1 far from the road. */
function offEdge(x: number, z: number) {
  let best = Infinity, d = -1;
  for (const e of cells.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)) ?? []) {
    const a = Math.hypot(x - e.x, z - e.z);
    if (a < best) { best = a; d = (x - e.x) * e.ux + (z - e.z) * e.uz; }
  }
  return d;
}
const bounds = { minX: -5000, maxX: 5000, minZ: -9000, maxZ: 5000 };

describe('automatic cut banks', () => {
  it('finds a steep cut beside a carriageway and bands it from its foot to past its top', () => {
    // Flat to 4 m out, an 8 m cut over 6 m, then a plateau.
    const cliff = (x: number, z: number) => { const d = offEdge(x, z); return d < 4 ? 0 : d > 10 ? 8 : (d - 4) / 6 * 8; };
    const banks = autoBanks(cliff, bounds).filter(b => b.name.startsWith(road.key + ':outer'));
    expect(banks.length).toBeGreaterThan(0);
    const b = banks[0], e = b.edges!(10);
    expect(e.top).toBeLessThan(-9); // past the top (10 m out) by a margin
    expect(e.toe).toBeGreaterThan(-4); // before the foot (4 m out)
  });
  it('leaves a gentle slope alone', () => {
    const slope = (x: number, z: number) => Math.max(0, offEdge(x, z)) * 0.2;
    expect(autoBanks(slope, bounds).filter(b => b.name.startsWith(road.key + ':outer'))).toHaveLength(0);
  });
});

describe('level strips', () => {
  const rows = [0, 3, 6, 9].map(s => ({ inner: [s, -4] as P2, outer: [s, 4] as P2, u: [0, 1] as P2, mid: [s, 0] as P2, y: 1 }));
  const tilted = (_x: number, z: number) => z * 0.2;
  it('levels across, and eases back to the ground at its sides and ends without a step', () => {
    const b: Bench = { quads: [], core: [] };
    levelStrip(b, rows);
    const at = (x: number, z: number) => { const q = b.quads.find(q => inside(x, z, q.ring)); return q ? q.floor(x, z, tilted(x, z)) : tilted(x, z); };
    expect(at(4.5, -3)).toBeCloseTo(1, 5);
    expect(at(4.5, 3)).toBeCloseTo(1, 5);
    // At the strip's outer edge (core 1 m + ease 2.5 m past the pavement) it is the ground again.
    expect(at(4.5, 7.49)).toBeCloseTo(tilted(4.5, 7.49), 1);
    expect(at(-2.99, 0)).toBeCloseTo(tilted(-2.99, 0), 1);
  });
  it('pads a tilted landing and leaves a flat one', () => {
    const b: Bench = { quads: [], core: [] }, flat: Bench = { quads: [], core: [] };
    const landing = [{ p: [0, 0] as P2, dir: [1, 0] as P2, width: 10, cls: 'secondary' }];
    pads(b, tilted, landing, bounds);
    pads(flat, () => 0, landing, bounds);
    expect(b.quads.length).toBeGreaterThan(0);
    expect(flat.quads).toHaveLength(0);
  });
  it('benches only ramps', () => {
    const b = benches((x, z) => z * 0.3, bounds);
    expect(b.quads.length).toBeGreaterThan(0);
  });
});

function inside(x: number, z: number, ring: readonly P2[]) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
