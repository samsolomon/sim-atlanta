import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { decodePlaceholder, encodePlaceholder, type PlaceholderAreaData } from './placeholder-data';
import { areaFromBoxes, buildArea, createPlaceholder, placeholderGroups, placeholderMaterial } from './placeholder';
import { WHITE_ALBEDO, WHITE_MODEL, easeInOut } from './white-model';

/** One 100 × 60 m area at 40 m steps with two masses: a 10 m box and an L-shaped 30 m block. */
function sample(): PlaceholderAreaData {
  const bounds = { minX: 0, maxX: 100, minZ: -60, maxZ: 0 };
  const cols = 4, rows = 3; // x 0, 40, 80, 100; z −60, −20, 0 (clamped)
  const ground = Int16Array.from({ length: cols * rows }, (_, i) => 100 + i); // 10.0 m and up
  const ox = 50, oz = -30;
  // Rings counter-clockwise from above (area over (x, z) negative), in decimetres from (ox, oz).
  const box = [[10, -10], [20, -10], [20, -20], [10, -20]];
  const ell = [[40, -10], [70, -10], [70, -20], [55, -20], [55, -40], [40, -40]];
  const rings = [box, ell];
  const xz = rings.flat().flatMap(([x, z]) => [(x - ox) * 10, (z - oz) * 10]);
  const roof = [[0, 1, 2], [0, 2, 3], [0, 1, 2], [0, 2, 3], [0, 3, 5], [3, 4, 5]];
  return {
    area: { id: 'test', ox, oz, bounds, bottomY: 0, ground: { step: 40, cols, rows }, buildings: 2, ringVerts: 10, roofTris: 6 },
    ground, ringN: Uint8Array.from([4, 6]), y: Int16Array.from([100, 200, 100, 400]), xz: Int16Array.from(xz), roof: Uint8Array.from(roof.flat()),
  };
}

describe('placeholder file', () => {
  it('round-trips', () => {
    const a = sample(), b = { ...sample(), area: { ...sample().area, id: 'other' } };
    const [x, y] = decodePlaceholder(encodePlaceholder([a, b]).slice().buffer);
    expect(x.area).toEqual(a.area);
    expect(y.area.id).toBe('other');
    for (const k of ['ground', 'ringN', 'y', 'xz', 'roof'] as const) expect(Array.from(x[k])).toEqual(Array.from(a[k]));
  });
});

describe.each([true, false])('placeholder geometry (normals %s)', normals => {
  const built = buildArea(sample(), normals);
  const g = built.geometry, pos = g.getAttribute('position'), index = g.index!;
  const world = (i: number) => new THREE.Vector3(pos.getX(i) / 10 + 50, pos.getY(i) / 10, pos.getZ(i) / 10 - 30);
  const normal = (t: number) => {
    const [a, b, c] = [0, 1, 2].map(k => world(index.getX(t * 3 + k)));
    return b.sub(a).cross(c.sub(a)).normalize();
  };
  const centroid = (t: number) => [0, 1, 2].map(k => world(index.getX(t * 3 + k))).reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(3);

  it('orders skirt, ground, masses', () => {
    expect(built.skirtEnd).toBe(3 * 2 * (2 * 3 + 2 * 2));
    expect(built.groundEnd - built.skirtEnd).toBe(3 * 2 * 3 * 2);
    // Box: 8 wall + 2 roof; L: 12 wall + 4 roof.
    expect(built.massEnd - built.groundEnd).toBe(3 * (10 + 16));
    expect(index.count).toBe(built.massEnd);
  });

  it('faces every ground and roof triangle up, and every wall and skirt out', () => {
    for (let t = built.skirtEnd / 3; t < built.groundEnd / 3; t++) expect(normal(t).y).toBeGreaterThan(0.9);
    for (let t = 0; t < built.skirtEnd / 3; t++) {
      const n = normal(t), c = centroid(t);
      // Outward: away from the area's centre.
      expect(n.x * (c.x - 50) + n.z * (c.z + 30)).toBeGreaterThan(0);
    }
    for (let t = built.groundEnd / 3; t < built.massEnd / 3; t++) {
      const n = normal(t), c = centroid(t);
      if (Math.abs(n.y) > 0.9) { expect(n.y).toBeGreaterThan(0); expect(c.y).toBeCloseTo(t < built.groundEnd / 3 + 10 ? 20 : 40, 5); continue; }
      // A wall faces away from its building's middle (box 15, −15; the L's walls face off its hull).
      const mid = t < built.groundEnd / 3 + 10 ? new THREE.Vector3(15, 0, -15) : new THREE.Vector3(52, 0, -22);
      const out = n.x * (c.x - mid.x) + n.z * (c.z - mid.z);
      if (t < built.groundEnd / 3 + 10) expect(out).toBeGreaterThan(0);
      else expect(Math.abs(n.y)).toBeLessThan(1e-6);
    }
  });

  it('carries normals that agree with the winding', () => {
    const n = built.geometry.getAttribute('normal');
    if (!normals) { expect(n).toBeUndefined(); return; }
    for (let t = 0; t < index.count / 3; t++) {
      const face = normal(t);
      // Ground normals are smooth; walls, roofs and the skirt match their face.
      const i = index.getX(t * 3), v = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i));
      expect(v.dot(face)).toBeGreaterThan(t >= built.skirtEnd / 3 && t < built.groundEnd / 3 ? 0.5 : 0.99);
    }
  });

  it('seats the ground on the grid and clamps the last column to the edge', () => {
    // Node (col 3, row 0): x clamped to 100, z −60, y 10.3 m.
    expect(world(3).toArray()).toEqual([100, 10.3, -60]);
    expect(world(11).toArray()).toEqual([100, 11.1, 0]);
  });
});

describe('placeholder look', () => {
  it('shares the white model’s white on a plain Lambert material', () => {
    const m = placeholderMaterial();
    expect(m.color.getHex()).toBe(new THREE.Color(WHITE_MODEL).multiplyScalar(WHITE_ALBEDO).getHex());
    expect(m.transparent).toBe(false);
    expect(m.flatShading).toBe(false);
    expect(m.shadowSide).toBe(THREE.DoubleSide);
    // No shader changes: a program City already compiles (the mosaic plinth's).
    expect(m.customProgramCacheKey()).toBe(new THREE.MeshLambertMaterial().customProgramCacheKey());
  });

  it('dissolves masses first, then ground, then skirt, and hides at the end', () => {
    const p = createPlaceholder([sample()], { reducedMotion: false });
    const mesh = p.group.children[0] as THREE.Mesh;
    const b = buildArea(sample());
    p.show('test');
    expect(mesh.geometry.drawRange.count).toBe(b.massEnd);
    p.reveal('test');
    p.update(0);
    expect(mesh.geometry.drawRange.count).toBe(b.massEnd);
    const counts: number[] = [];
    for (let t = 50; t < 1000; t += 50) { p.update(t); counts.push(mesh.geometry.drawRange.count); }
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThanOrEqual(counts[i - 1]);
    expect(counts.some(c => c === b.groundEnd || (c < b.groundEnd && c > b.skirtEnd))).toBe(true);
    p.update(1000);
    expect(mesh.visible).toBe(false);
    expect(p.fading).toBe(false);
    p.show('test');
    expect(mesh.visible).toBe(true);
    expect(mesh.geometry.drawRange.count).toBe(b.massEnd);
  });

  it('leaves dissolving areas out of the cream-ink rects and reports shadow changes', () => {
    let changes = 0;
    const p = createPlaceholder([sample()], { reducedMotion: false, changed: () => changes++ });
    const out = new Float32Array(16 * 4);
    // Created shown; hiding and showing again each report a change.
    p.hide('test');
    expect(changes).toBe(1);
    expect(p.rects(out)).toBe(0);
    p.show('test');
    expect(changes).toBe(2);
    expect(p.rects(out)).toBe(1);
    expect(Array.from(out.slice(0, 4))).toEqual([0, -60, 100, 0]);
    p.reveal('test');
    expect(p.rects(out)).toBe(0);
    p.update(0); p.update(1000);
    expect(changes).toBe(3);
    p.show('test');
    expect(changes).toBe(4);
  });

  it('dissolves in when the file arrives late, and counts as white for the ink', () => {
    const p = createPlaceholder([sample()], { reducedMotion: false });
    const mesh = p.group.children[0] as THREE.Mesh;
    const b = buildArea(sample());
    p.hide('test');
    p.appear('test');
    expect(mesh.visible).toBe(true);
    expect(mesh.geometry.drawRange.count).toBe(0);
    expect(p.rects(new Float32Array(64))).toBe(1);
    p.update(0); p.update(500);
    const mid = mesh.geometry.drawRange.count;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(b.massEnd);
    p.update(1000);
    expect(mesh.geometry.drawRange.count).toBe(b.massEnd);
    expect(p.fading).toBe(false);
    expect(mesh.userData.fading).toBe(false);
  });

  it('ends the skirt at the plinth bottom City gives', () => {
    const g = buildArea(sample(), true, -12.5).geometry, pos = g.getAttribute('position');
    let low = Infinity;
    for (let i = 0; i < pos.count; i++) low = Math.min(low, pos.getY(i));
    expect(low).toBe(-125);
  });

  it('eases in and out', () => {
    expect(easeInOut(0)).toBeCloseTo(0, 5);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 3);
    expect(easeInOut(1)).toBeCloseTo(1, 5);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
  });
});

// The staged file (pnpm data:bake) against the board it stands in for: every mosaic area but
// downtown (built at boot), at the bounds City mounts it with. Skipped without staged data.
describe('staged placeholder', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { gunzipSync } = await import('node:zlib');
  const { bounds, isWhiteRow } = await import('../square-board/sections');
  const file = new URL('../../public/data/scene/placeholder/board.bin.gz', import.meta.url);
  it.skipIf(!existsSync(file))('covers every area City loads after boot, at its bounds', () => {
    const areas = decodePlaceholder(Uint8Array.from(gunzipSync(readFileSync(file))).buffer);
    const ids = areas.map(a => a.area.id).sort();
    // South and east rows are in south.bin.gz and east.bin.gz, so the default board's file is what it was.
    expect(ids).toEqual(Object.keys(bounds).filter(id => id !== 'downtown' && !isWhiteRow(id)).sort());
    for (const a of areas) {
      expect(a.area.bounds).toEqual(bounds[a.area.id as keyof typeof bounds]);
      // Masses stand on the board: every ring vertex inside its area's bounds, give or take a metre.
      for (let i = 0; i < a.xz.length; i += 2) {
        const x = a.area.ox + a.xz[i] / 10, z = a.area.oz + a.xz[i + 1] / 10;
        expect(x).toBeGreaterThan(a.area.bounds.minX - 60);
        expect(x).toBeLessThan(a.area.bounds.maxX + 60);
        expect(z).toBeGreaterThan(a.area.bounds.minZ - 60);
        expect(z).toBeLessThan(a.area.bounds.maxZ + 60);
      }
      expect(a.area.buildings).toBeGreaterThan(0);
      // White as the far form needs to know where the landmark masses start (city/far-board.ts).
      expect(a.area.landmarks).toBeGreaterThanOrEqual(0);
      expect(a.area.landmarks).toBeLessThanOrEqual(a.area.buildings);
      // Every roof triangle faces up in the stored decimetres the reader draws (review: winding
      // chosen before rounding left some facing down).
      let at = 0, rt = 0, down = 0;
      for (let i = 0; i < a.area.buildings; i++) {
        const n = a.ringN[i];
        for (let t = 0; t < n - 2; t++) {
          const [p, q, r] = [0, 1, 2].map(k => a.roof[(rt + t) * 3 + k] + at);
          const ex = a.xz[q * 2] - a.xz[p * 2], ez = a.xz[q * 2 + 1] - a.xz[p * 2 + 1];
          const fx = a.xz[r * 2] - a.xz[p * 2], fz = a.xz[r * 2 + 1] - a.xz[p * 2 + 1];
          if (ez * fx - ex * fz < 0) down++;
        }
        at += n; rt += n - 2;
      }
      expect(down, a.area.id).toBe(0);
    }
  });
});

// The south rows' own file, fetched under ?stream=1.
describe('staged south placeholder', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { gunzipSync } = await import('node:zlib');
  const { bounds, southRows } = await import('../square-board/sections');
  const file = new URL('../../public/data/scene/placeholder/south.bin.gz', import.meta.url);
  it.skipIf(!existsSync(file))('covers each south row with masses and the decks that passed the seam gate', () => {
    const areas = decodePlaceholder(Uint8Array.from(gunzipSync(readFileSync(file))).buffer);
    expect(areas.map(a => a.area.id)).toEqual([...southRows]);
    for (const a of areas) {
      expect(a.area.bounds).toEqual(bounds[a.area.id as keyof typeof bounds]);
      expect(a.area.buildings).toBeGreaterThan(300);
      // No decks means the bake's z 1100 seam gate failed: its report says where.
      expect(a.area.decks ?? 0, 'the seam gate kept the decks out; see pnpm data:bake').toBeGreaterThan(10);
      expect(a.deckN!.reduce((s, n) => s + n, 0)).toBe(a.area.deckVerts);
      for (let i = 0; i < a.deckP!.length; i += 3) {
        const x = a.area.ox + a.deckP![i] / 10, z = a.area.oz + a.deckP![i + 1] / 10;
        expect(x).toBeGreaterThan(a.area.bounds.minX - 30);
        expect(x).toBeLessThan(a.area.bounds.maxX + 30);
        expect(z).toBeGreaterThan(a.area.bounds.minZ - 30);
        expect(z).toBeLessThan(a.area.bounds.maxZ + 30);
      }
    }
  });
});

// White as the far form (city/far-board.ts setWhiteFar): the generic masses alone, landmarks left
// to their own coloured far forms.
describe('placeholder as the far form', () => {
  /** sample() with its second mass (the L) counted as a landmark. */
  const withLandmark = (): PlaceholderAreaData => ({ ...sample(), area: { ...sample().area, landmarks: 1 } });

  it('round-trips the landmark count, and splits the masses where landmarks start', () => {
    const [x] = decodePlaceholder(encodePlaceholder([withLandmark()]).slice().buffer);
    expect(x.area.landmarks).toBe(1);
    const b = buildArea(x);
    // The box (8 wall + 2 roof triangles) is generic; the L follows.
    expect(b.genericEnd).toBe(b.groundEnd + 3 * 10);
    expect(buildArea(sample()).genericEnd).toBeNull();
  });

  it('only stands in when the file counts landmarks', () => {
    expect(createPlaceholder([sample()], { reducedMotion: false }).canFar('test')).toBe(false);
    expect(createPlaceholder([withLandmark()], { reducedMotion: false }).canFar('test')).toBe(true);
  });

  it('dissolves from whole to the generic masses on mount, then out and back in, calling done', () => {
    const p = createPlaceholder([withLandmark()], { reducedMotion: false });
    const mesh = p.group.children[0] as THREE.Mesh;
    const b = buildArea(withLandmark());
    const range = () => [mesh.geometry.drawRange.start, mesh.geometry.drawRange.start + mesh.geometry.drawRange.count];
    p.show('test');
    // Mounted (reveal), then found beyond the far switch on its first update.
    p.reveal('test');
    let done = 0;
    p.far('test', true, () => done++);
    p.update(0);
    expect(range()).toEqual([0, b.massEnd]);
    p.update(500);
    const [s, e] = range();
    expect(s).toBeGreaterThan(0); expect(s).toBeLessThan(b.groundEnd);
    expect(e).toBeLessThan(b.massEnd); expect(e).toBeGreaterThan(b.genericEnd!);
    expect(done).toBe(0);
    p.update(1000);
    expect(range()).toEqual([b.groundEnd, b.genericEnd]);
    expect(done).toBe(1);
    // Drawn white: cream ink at night.
    expect(p.rects(new Float32Array(64))).toBe(1);
    // In again: the masses leave, then the mesh hides.
    p.far('test', false);
    expect(p.rects(new Float32Array(64))).toBe(0);
    p.update(2000); p.update(2500);
    expect(range()[1]).toBeLessThan(b.genericEnd!);
    p.update(3000);
    expect(mesh.visible).toBe(false);
    // Out again, reversed half way: no done, and it settles hidden.
    p.far('test', true, () => done++);
    p.update(4000); p.update(4500);
    expect(mesh.visible).toBe(true);
    p.far('test', false);
    p.update(4600); p.update(5600);
    expect(mesh.visible).toBe(false);
    expect(done).toBe(1);
    expect(p.fading).toBe(false);
  });

  it('jumps under reduced motion', () => {
    const p = createPlaceholder([withLandmark()], { reducedMotion: true });
    const mesh = p.group.children[0] as THREE.Mesh;
    const b = buildArea(withLandmark());
    let done = 0;
    p.hide('test');
    p.far('test', true, () => done++);
    expect(done).toBe(1);
    expect(mesh.geometry.drawRange.start).toBe(b.groundEnd);
    expect(mesh.geometry.drawRange.count).toBe(b.genericEnd! - b.groundEnd);
  });

  it('builds masses alone from far boxes (downtown), upright and outward', () => {
    const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
    const d = areaFromBoxes('downtown', [
      { cx: 10, cz: 20, ux: 1, uz: 0, hx: 5, hz: 3, y0: 2, y1: 30, r: 1, g: 1, b: 1 },
      // A footprint ring, clockwise from above: stored counter-clockwise like the bake's.
      { cx: 0, cz: 0, ux: 1, uz: 0, hx: 10, hz: 10, y0: 0, y1: 12, r: 1, g: 1, b: 1, ring: [-50, -50, -50, -30, -30, -30, -30, -50] },
      // Too short to stand: dropped.
      { cx: 0, cz: 0, ux: 1, uz: 0, hx: 4, hz: 4, y0: 5, y1: 5.5, r: 1, g: 1, b: 1 },
    ], bounds);
    expect(d.area.buildings).toBe(2);
    expect(d.area.landmarks).toBe(0);
    const built = buildArea(d);
    expect(built.skirtEnd).toBe(0);
    expect(built.groundEnd).toBe(0);
    expect(built.genericEnd).toBe(built.massEnd);
    const g = built.geometry, pos = g.getAttribute('position'), index = g.index!;
    const at = (i: number) => new THREE.Vector3(pos.getX(i) / 10 + d.area.ox, pos.getY(i) / 10, pos.getZ(i) / 10 + d.area.oz);
    let roofs = 0;
    for (let t = 0; t < index.count / 3; t++) {
      const [a, b, c] = [0, 1, 2].map(k => at(index.getX(t * 3 + k)));
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      if (n.y > 0.9) roofs++;
      expect(n.y).toBeGreaterThan(-0.1);
    }
    expect(roofs).toBe(4);
    const p = createPlaceholder([], { reducedMotion: true });
    const mesh = p.addArea(d);
    expect(mesh.visible).toBe(false);
    expect(p.canFar('downtown')).toBe(true);
    p.far('downtown', true);
    expect(mesh.visible).toBe(true);
  });
});

// The east rows' own file, fetched under ?east=1.
describe('staged east placeholder', async () => {
  const { existsSync, readFileSync } = await import('node:fs');
  const { gunzipSync } = await import('node:zlib');
  const { bounds, eastRows } = await import('../square-board/sections');
  const file = new URL('../../public/data/scene/placeholder/east.bin.gz', import.meta.url);
  it.skipIf(!existsSync(file))('covers each east row with masses inside its bounds', () => {
    const areas = decodePlaceholder(Uint8Array.from(gunzipSync(readFileSync(file))).buffer);
    expect(areas.map(a => a.area.id)).toEqual([...eastRows]);
    // Centennial starts with S7–11 alone. A different packing needs a new opening check.
    expect(placeholderGroups(areas).map(group => group.map(a => a.area.id)))
      .toEqual([eastRows.slice(0, 6), eastRows.slice(6)]);
    for (const a of areas) {
      expect(a.area.bounds).toEqual(bounds[a.area.id as keyof typeof bounds]);
      // S7 (400 m deep) has 269 buildings in its pack, the smallest row.
      expect(a.area.buildings).toBeGreaterThan(200);
      for (let i = 0; i < a.xz.length; i += 2) {
        const x = a.area.ox + a.xz[i] / 10, z = a.area.oz + a.xz[i + 1] / 10;
        expect(x).toBeGreaterThan(a.area.bounds.minX - 60);
        expect(x).toBeLessThan(a.area.bounds.maxX + 60);
        expect(z).toBeGreaterThan(a.area.bounds.minZ - 60);
        expect(z).toBeLessThan(a.area.bounds.maxZ + 60);
      }
    }
  });
});

describe('placeholder ground height', () => {
  it('supplies height on late attachment through reveal and return to white', () => {
    const p = createPlaceholder([], { reducedMotion: true });
    try {
      expect(p.groundAt(20, -40)).toBeNull();
      p.addArea(sample());
      p.appear('test');
      const height = p.groundAt(20, -40);
      expect(height).toBeCloseTo(10.25);
      p.reveal('test');
      p.show('test');
      expect(p.groundAt(20, -40)).toBe(height);
    } finally { p.dispose(); }
  });

  // Cells are 40 m, 100 to 111 dm: h(col, row) = 100 + row * 4 + col (decimetres).
  it('reads the white ground bilinear in metres, and nothing outside the area', () => {
    const p = createPlaceholder([sample()], { reducedMotion: false });
    expect(p.groundAt(0, -60)).toBeCloseTo(10.0, 6);
    expect(p.groundAt(40, -60)).toBeCloseTo(10.1, 6);
    expect(p.groundAt(20, -60)).toBeCloseTo(10.05, 6);
    expect(p.groundAt(0, -20)).toBeCloseTo(10.4, 6);
    expect(p.groundAt(20, -40)).toBeCloseTo((10.0 + 10.1 + 10.4 + 10.5) / 4, 6);
    expect(p.groundAt(100, 0)).toBeCloseTo(11.1, 6);
    expect(p.groundAt(101, 0)).toBeNull();
    // A cell that isn't one plane takes the rendered triangles' split (p00 to p11): corners 100, 200, 300, 400 dm.
    const bent = sample(); bent.ground = Int16Array.from([100, 200, 0, 0, 300, 400, 0, 0, 0, 0, 0, 0]);
    const q = createPlaceholder([bent], { reducedMotion: false });
    expect(q.groundAt(10, -50)).toBeCloseTo((100 + 0.25 * (400 - 300) + 0.25 * (300 - 100)) / 10, 6); // v >= u: triangle p00, p01, p11
    expect(q.groundAt(30, -50)).toBeCloseTo((100 + 0.75 * (200 - 100) + 0.25 * (400 - 200)) / 10, 6); // v < u: triangle p00, p11, p10
    expect(p.groundAt(50, 10)).toBeNull();
  });
});

describe('batched rows (the east strip)', () => {
  /** The sample row moved to z: rows at -60k abut (bounds -60..0 each). */
  const row = (id: string, k: number): PlaceholderAreaData => {
    const d = sample(), dz = -60 * k;
    return { ...d, area: { ...d.area, id, oz: d.area.oz + dz, bounds: { ...d.area.bounds, minZ: d.area.bounds.minZ + dz, maxZ: d.area.bounds.maxZ + dz } } };
  };
  const make = (n = 3) => {
    const rows = Array.from({ length: n }, (_, k) => row('r' + k, k));
    const p = createPlaceholder([], { reducedMotion: false });
    const meshes = p.addBatch(rows);
    return { p, rows, meshes };
  };
  const drawn = (m: { geometry: { drawRange: { count: number } } }) => m.geometry.drawRange.count;

  it('draws all rows from one mesh, and only the rows that are shown', () => {
    const { p, rows, meshes } = make();
    expect(meshes.length).toBe(1);
    expect(meshes[0].visible).toBe(false); // added hidden
    const each = rows.map(d => buildArea(d, true).massEnd);
    p.show('r0'); p.show('r1'); p.show('r2');
    // Each row's full range is its masses (skirt and ground are drawn once their masses are).
    expect(drawn(meshes[0])).toBe(each[0] + each[1] + each[2]);
    p.hide('r1');
    expect(drawn(meshes[0])).toBe(each[0] + each[2]);
    p.hide('r0'); p.hide('r2');
    expect(meshes[0].visible).toBe(false);
  });

  it('puts every row where it would stand on its own mesh', () => {
    const { rows, meshes } = make();
    const pos = meshes[0].geometry.getAttribute('position').array as Int16Array, o = meshes[0].position;
    let v = 0;
    // The batch lists its rows in z order.
    for (const d of [...rows].sort((x, y) => x.area.oz - y.area.oz)) {
      const own = buildArea(d, true).geometry.getAttribute('position').array as Int16Array;
      for (let j = 0; j < own.length; j += 3, v++) {
        expect(o.x + pos[v * 3] * 0.1).toBeCloseTo(d.area.ox + own[j] * 0.1, 6);
        expect(pos[v * 3 + 1]).toBe(own[j + 1]);
        expect(o.z + pos[v * 3 + 2] * 0.1).toBeCloseTo(d.area.oz + own[j + 2] * 0.1, 6);
      }
    }
  });

  it('dissolves one row without moving the others', () => {
    const { p, rows, meshes } = make();
    for (const d of rows) p.show(d.area.id);
    const full = drawn(meshes[0]), mid = buildArea(rows[1], true).massEnd;
    p.reveal('r1');
    p.update(0); p.update(500);
    expect(p.fading).toBe(true);
    expect(drawn(meshes[0])).toBeLessThan(full);
    expect(drawn(meshes[0])).toBeGreaterThan(full - mid);
    p.update(5000);
    expect(p.fading).toBe(false);
    expect(drawn(meshes[0])).toBe(full - mid);
  });

  it('shares one ink box across rows that abut, and splits it around a hidden one', () => {
    const { p } = make();
    const out = new Float32Array(16 * 4);
    for (const id of ['r0', 'r1', 'r2']) p.show(id);
    expect(p.rects(out)).toBe(1);
    expect([out[1], out[3]]).toEqual([-180, 0]); // minZ, maxZ: the three rows' union
    p.hide('r1');
    expect(p.rects(out)).toBe(2);
  });

  it('groups rows whose origins are more than the span apart into separate meshes', () => {
    const rows = [row('a', 0), row('b', 1), { ...row('c', 0), area: { ...row('c', 0).area, id: 'c', oz: 5000 } }];
    const p = createPlaceholder([], { reducedMotion: false });
    expect(p.addBatch(rows).length).toBe(2);
    expect(p.ids.sort()).toEqual(['a', 'b', 'c']);
  });

  it('replacing one row leaves the others drawing', () => {
    const { p, rows, meshes } = make();
    for (const d of rows) p.show(d.area.id);
    const each = rows.map(d => buildArea(d, true).massEnd);
    p.addArea(row('r0', 0)); // the row comes back on its own mesh, hidden
    expect(meshes[0].parent).not.toBeNull();
    expect(drawn(meshes[0])).toBe(each[1] + each[2]);
    p.hide('r1');
    expect(drawn(meshes[0])).toBe(each[2]);
    p.show('r2'); expect(meshes[0].visible).toBe(true);
  });

  it('removes a batch whose last row is replaced', () => {
    const p = createPlaceholder([], { reducedMotion: false });
    const [mesh] = p.addBatch([row('only', 0)]);
    p.group.children.length === 1 || expect.fail('batch mesh missing');
    p.addArea(row('only', 0));
    expect(mesh.parent).toBeNull();
    expect(p.group.children.length).toBe(1);
  });

  it('counts a shared mesh once', () => {
    const { p } = make();
    const one = createPlaceholder([], { reducedMotion: false });
    one.addBatch([row('r0', 0)]);
    expect(p.bytes).toBeGreaterThan(one.bytes);
    expect(p.bytes).toBeLessThan(one.bytes * 4);
  });
});
