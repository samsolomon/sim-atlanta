import { describe, expect, it } from 'vitest';
import { buildArea } from './placeholder';
import type { PlaceholderAreaData } from './placeholder-data';

// One mass (a landmark) and one straight deck along +x: 12 m wide, 1.5 m deep, top 5 m → 8 m.
const data = (decks: boolean): PlaceholderAreaData => ({
  area: { id: 'row', ox: 0, oz: 0, bounds: { minX: 0, maxX: 80, minZ: 0, maxZ: 80 }, bottomY: -9,
    ground: { step: 40, cols: 3, rows: 3 }, buildings: 1, ringVerts: 4, roofTris: 2, landmarks: 1,
    ...(decks ? { decks: 1, deckVerts: 3 } : {}) },
  ground: new Int16Array(9), ringN: Uint8Array.from([4]), y: Int16Array.from([0, 100]),
  xz: Int16Array.from([0, 0, 100, 0, 100, 100, 0, 100]), roof: Uint8Array.from([0, 1, 2, 0, 2, 3]),
  ...(decks ? { deckN: Uint8Array.from([3]), deckWD: Int16Array.from([120, 15]), deckP: Int16Array.from([0, 400, 50, 200, 400, 65, 400, 400, 80]) } : {}),
});

describe('placeholder decks', () => {
  const without = buildArea(data(false)), withDecks = buildArea(data(true));
  it('come last: inside massEnd, after the far form and the masses', () => {
    expect(withDecks.genericEnd).toBe(without.genericEnd);
    expect(withDecks.groundEnd).toBe(without.groundEnd);
    // 2 segments × 8 triangles + 2 caps × 2 triangles.
    expect(withDecks.massEnd - without.massEnd).toBe(3 * (2 * 8 + 4));
  });
  it('faces out: the top up, the soffit down, and the deck sits where the file puts it', () => {
    const g = withDecks.geometry, pos = g.getAttribute('position'), nrm = g.getAttribute('normal'), idx = g.index!;
    const deckVerts = new Set<number>();
    for (let k = without.massEnd; k < withDecks.massEnd; k++) deckVerts.add(idx.getX(k));
    let up = 0, down = 0, minY = Infinity, maxY = -Infinity;
    for (const v of deckVerts) {
      const ny = nrm.getY(v);
      // Tops (at the deck's top heights) face up; soffits (15 dm lower) face down.
      if (ny > 0.9) { up++; expect([50, 65, 80]).toContain(pos.getY(v)); }
      if (ny < -0.9) { down++; expect([35, 50, 65]).toContain(pos.getY(v)); }
      minY = Math.min(minY, pos.getY(v)); maxY = Math.max(maxY, pos.getY(v));
      // Sides face ±z (the deck runs along x): never +x/−x except at the caps.
    }
    expect(up).toBe(8);   // 2 segment tops
    expect(down).toBe(8); // 2 soffits
    expect(maxY).toBe(80);
    expect(minY).toBe(50 - 15);
    // Sides face away from the centreline, and the caps face out along the run.
    for (const v of deckVerts) {
      if (Math.abs(nrm.getY(v)) > 0.1) continue;
      if (Math.abs(nrm.getZ(v)) > 0.9) expect(Math.sign(nrm.getZ(v)), `side at z ${pos.getZ(v)}`).toBe(Math.sign(pos.getZ(v) - 400));
      else if (Math.abs(nrm.getX(v)) > 0.9) expect(Math.sign(nrm.getX(v)), `cap at x ${pos.getX(v)}`).toBe(pos.getX(v) < 200 ? -1 : 1);
      else throw Error('a deck face neither side nor cap');
    }
    // Every deck vertex lies within half the width of the centreline (z 400 ± 60).
    for (const v of deckVerts) expect(Math.abs(pos.getZ(v) - 400)).toBeLessThanOrEqual(60);
  });
  it('stay out of the far form even when the area counts no landmarks', () => {
    const d = data(true), masses = data(false);
    const far = buildArea({ ...d, area: { ...d.area, landmarks: 0 } });
    expect(far.genericEnd).toBe(buildArea({ ...masses, area: { ...masses.area, landmarks: 0 } }).massEnd);
    expect(far.massEnd).toBeGreaterThan(far.genericEnd!);
  });
  it('close their joints at a bend: both segments end on one mitred cross-section', () => {
    // A right angle at (200, 400): along +x, then along +z.
    const d = data(true);
    const bent = buildArea({ ...d, deckP: Int16Array.from([0, 400, 50, 200, 400, 50, 200, 600, 50]) });
    const g = bent.geometry, pos = g.getAttribute('position'), nrm = g.getAttribute('normal'), idx = g.index!;
    const tops = new Map<string, number>();
    for (let k = without.massEnd; k < bent.massEnd; k += 3) {
      const v = [0, 1, 2].map(i => idx.getX(k + i));
      if (nrm.getY(v[0]) < 0.9) continue;
      for (const i of new Set(v)) tops.set(`${pos.getX(i)},${pos.getZ(i)}:${i}`, i);
    }
    // The joint's two corners (60 dm out along the mitre both ways) are on both segments' tops.
    const at = (x: number, z: number) => [...tops.keys()].filter(key => key.startsWith(`${x},${z}:`)).length;
    expect([at(140, 460), at(260, 340)]).toEqual([2, 2]);
  });
  it('ends flush with the area edge it runs onto, whatever the skew', () => {
    // From the area's north edge (z 0) into it, 30 degrees off the edge's normal.
    const d = data(true);
    const skewed = buildArea({ ...d, deckP: Int16Array.from([100, 0, 50, 100 + 231, 400, 50, 100 + 231, 800, 50]) });
    const g = skewed.geometry, pos = g.getAttribute('position'), idx = g.index!;
    const startCap = new Set<number>();
    for (let k = without.massEnd; k < skewed.massEnd; k++) { const v = idx.getX(k); if (pos.getZ(v) <= 0) startCap.add(v); }
    // Corners on the edge, none beyond it, and both sides of the deck reach it.
    expect(startCap.size).toBeGreaterThanOrEqual(4);
    for (const v of startCap) expect(pos.getZ(v)).toBe(0);
    let beyond = 0;
    for (let k = without.massEnd; k < skewed.massEnd; k++) if (pos.getZ(idx.getX(k)) < 0) beyond++;
    expect(beyond).toBe(0);
    // The two edge corners at the top are 120 dm apart across the cut: a slanted cap, wider than the deck.
    const xs = [...startCap].filter(v => pos.getY(v) === 50).map(v => pos.getX(v));
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(120);
  });
});
