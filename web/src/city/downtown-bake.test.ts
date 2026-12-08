import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { dataRoot } from '../terrain/ground-bake.node';
import { decodeDowntownBake, downtownBakeOff, downtownBakeStats, encodeDowntownBake } from './downtown-bake';
import { bakeDowntown, buildDowntown, type BuiltDowntown } from './downtown-bake.node';

const staged = existsSync(new URL('scene/downtown/vignette.json', dataRoot));

/** What a built downtown shows and answers: every transport mesh attribute, deck heights at every
 * tread vertex, the cuttings, and the ground after they are carved. */
function snapshot({ terrain, transport, roads }: BuiltDowntown) {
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
    meshes, decks, ground,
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
    expect(decodeDowntownBake(encodeDowntownBake(bake).slice().buffer)!.print).toBe(bake.print);
    const live = await buildDowntown(quality, snapshot);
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
  expect(downtownBakeOff('?bake=0')).toBe(true);
  expect(downtownBakeOff('?perf=run&pack=off')).toBe(true);
  expect(downtownBakeOff('?perf=run&release=off')).toBe(true);
  expect(downtownBakeOff('?pack=off')).toBe(false);
});
