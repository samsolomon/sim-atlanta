import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dataRoot } from '../terrain/ground-bake.node';
import { decodeDowntownBake, downtownBakeOff, downtownBakeStats, encodeDowntownBake, transportPrint, DEV_DRAW_FLAGS } from './downtown-bake';
import { bakeDowntown, buildDowntown, type BuiltDowntown } from './downtown-bake.node';

const staged = existsSync(new URL('scene/downtown/vignette.json', dataRoot));

/** What a built downtown shows and answers: every transport mesh attribute, deck heights at every
 * tread vertex, the cuttings, and the ground after they are carved. */
function snapshot({ terrain, transport, roads, travellers }: BuiltDowntown) {
  const meshes = transport.group.children.map(o => {
    const g = (o as THREE.Mesh).geometry;
    return { name: o.name, attributes: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, Array.from((a as THREE.BufferAttribute).array)])) };
  });
  // Deck heights along every road (as traffic and the streetcar ask), and the ground on a lattice.
  const decks = roads.map(run => run.pts.flatMap((p, i) => {
    const q = run.pts[Math.min(i + 1, run.pts.length - 1)];
    return [0, 0.25, 0.5].map(t => transport.deckAt(p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), run));
  }));
  const b = terrain.bounds, ground: (number | null)[] = [];
  for (let x = b.minX + 3; x < b.maxX; x += 23) for (let z = b.minZ + 3; z < b.maxZ; z += 23) ground.push(terrain.groundAt(x, z), terrain.terrainAt(x, z));
  return {
    meshes, decks, ground, travellers,
    hiddenSource: transport.group.children.find(o => o.name === 'Decks and embedded rails')?.userData.drawnFrom?.count,
    cutting: transport.cutting.map(y => [y.ring.flat(), y.floor(y.ring[0][0], y.ring[0][1])]),
    freightTreads: transport.freightTreads.map(t => t.map(p => [p.s, p.position.x, p.position.y, p.position.z])),
    clear: roads.flatMap(r => r.pts.map(p => transport.clearOfFreight(p[0], p[1]))),
    surface: Array.from(terrain.terrainTriangles.geometry.getAttribute('position').array as Float32Array),
  };
}

describe.skipIf(!staged)('baked downtown streets', () => {
  for (const quality of ['low', 'high'] as const) it(`replays exactly what the browser build draws (${quality})`, async () => {
    const { bake, file, path } = await bakeDowntown(quality);
    // A file round trip, as shipped.
    const encoded = encodeDowntownBake(bake);
    const bundle = encoded.slice().buffer;
    const decoded = decodeDowntownBake(bundle)!;
    expect(decoded.walks.length).toBeGreaterThan(0);
    expect(decoded.walks).toEqual(bake.walks);
    expect(decoded.print).toBe(bake.print);
    const i = bake.transport.meshes.findIndex(m => m.whole);
    expect(i).toBeGreaterThanOrEqual(0);
    const mesh = bake.transport.meshes[i];
    expect(decoded.transport.meshes[i].pos.buffer).toBe(bundle);
    expect(decoded.transport.meshes[i].whole!.buffer).not.toBe(bundle);
    expect(decoded.transport.meshes[i].whole).toEqual(mesh.whole);
    expect(decoded.transport.meshes[i].pos).toEqual(mesh.pos);
    expect(mesh.whole).not.toEqual(mesh.pos);
    // It should cost triangle indices, never a second copy of the full deck.
    const single = encodeDowntownBake({ ...bake, transport: { ...bake.transport,
      meshes: bake.transport.meshes.map(({ whole, ...m }) => m) } });
    expect(encoded.length - single.length).toBeLessThan(mesh.pos.byteLength / 8);
    // A staged street bake must never turn this into a replay-vs-replay comparison.
    Object.assign(downtownBakeStats, { fetched: false, adopted: false });
    const live = await buildDowntown(quality, snapshot);
    expect(downtownBakeStats).toMatchObject({ fetched: false, adopted: false });
    Object.assign(downtownBakeStats, { fetched: false, adopted: false, fallbacks: 0, reason: '' });
    const replayed = await buildDowntown(quality, snapshot, { files: new Map([[path, file]]) });
    expect(downtownBakeStats, 'the bake was not adopted').toMatchObject({ adopted: true, fallbacks: 0 });
    expect(replayed.meshes.map(m => m.name)).toEqual(live.meshes.map(m => m.name));
    for (const [i, m] of live.meshes.entries()) for (const [k, a] of Object.entries(m.attributes)) expect(replayed.meshes[i].attributes[k], `${m.name} ${k}`).toEqual(a);
    expect(replayed.cutting).toEqual(live.cutting);
    expect(replayed.freightTreads).toEqual(live.freightTreads);
    expect(replayed.surface).toEqual(live.surface);
    expect(replayed.ground).toEqual(live.ground);
    expect(live.decks.flat().filter(h => h !== null).length, 'deck heights sampled').toBeGreaterThan(100);
    expect(live.hiddenSource).toBeGreaterThan(0);
    expect(replayed.hiddenSource).toBe(live.hiddenSource);
    expect(replayed.travellers).toEqual(live.travellers);
    expect(replayed.decks).toEqual(live.decks);
    expect(replayed.clear).toEqual(live.clear);
  }, 300_000);

  it('falls back to the in-browser build when the inputs differ', async () => {
    const { bake, path } = await bakeDowntown('low');
    const { gzipSync } = await import('node:zlib');
    const stale = gzipSync(encodeDowntownBake({ ...bake, print: bake.print ^ 1 }));
    Object.assign(downtownBakeStats, { fetched: false, adopted: false, fallbacks: 0, reason: '' });
    await buildDowntown('low', () => null, { files: new Map([[path, stale]]) });
    expect(downtownBakeStats).toMatchObject({ adopted: false, fallbacks: 1, reason: 'different inputs' });
  }, 300_000);
});

it('is off for ?bake=0 and for unpacked or unreleased perf variants', () => {
  expect(downtownBakeOff('')).toBe(false);
  expect(downtownBakeOff('?slab=on')).toBe(false);
  expect(downtownBakeOff('?slab=off')).toBe(true);
  expect(downtownBakeOff('?bake=0')).toBe(true);
  expect(downtownBakeOff('?perf=run&pack=off')).toBe(true);
  expect(downtownBakeOff('?perf=run&release=off')).toBe(true);
  expect(downtownBakeOff('?pack=off')).toBe(false);
});

// Node and a browser can differ in the last bit of a Math result (on 2026-12-08 the rail openings
// came out ~1e-12 m apart), so the print reads derived numbers to 0.1 mm and never the drawn ground.
it('prints the same inputs the same across a last-bit difference, and a millimetre apart differently', () => {
  const ring = [[0, 0], [10, 0], [10, 10]] as const;
  const at = (dx: number) => transportPrint('low', '{}', {
    gridSha256: 'abc',
    openings: [{ start: [-365.67789140420956 + dx, -19.3, 563.08], end: [-370.05, -18.7, 569.78], halfWidthM: 5.2 }],
    join: undefined,
    yields: [{ ring, floor: (x: number) => -2 + x * 1e-3 + dx }],
  }, { plans: [], walls: [], cut: null });
  expect(at(4e-13)).toBe(at(0));
  expect(at(1e-3)).not.toBe(at(0));
});

it('prints the ground patch it was carved with, byte for byte', () => {
  const print = (patch: Uint8Array | null) => transportPrint('low', '{}', { gridSha256: 'abc', openings: [], join: undefined, yields: [], patch }, {});
  expect(print(new Uint8Array([1, 2, 3]))).toBe(print(new Uint8Array([1, 2, 3])));
  expect(print(new Uint8Array([1, 2, 4]))).not.toBe(print(new Uint8Array([1, 2, 3])));
  expect(print(null)).not.toBe(print(new Uint8Array(0)));
});

// A dev A/B switch the replayed draw phase would skip must turn the bake off (downtownBakeOff).
it('knows every dev switch the streets draw phase reads', () => {
  const source = readFileSync(new URL('../terrain/transport.ts', import.meta.url), 'utf8');
  const read = [...source.matchAll(/devOff\('(\w+)'\)/g)].map(m => m[1]);
  expect(read.length).toBeGreaterThan(0);
  expect([...new Set(read)].sort()).toEqual([...DEV_DRAW_FLAGS].sort());
});
