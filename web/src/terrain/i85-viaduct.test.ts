import { describe, expect, it } from 'vitest';
import { eastHighwayApproaches } from '../../../pipeline/prototypes/highway-four/east';
import join from '../../../pipeline/prototypes/ga400/i85-join.json';
import { Builder, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { farI85, i85Viaduct } from './i85-viaduct';
import { placePiers } from './piers';
import type { TerrainCity, TransportRun } from './transport-data';

const ZERO = 323.8, ways = Object.keys(join.ways) as (keyof typeof join.ways)[];
type V = number[];

/** East S1's two I-85 bridge ways as sweet-auburn-transport hands them over, drawn. */
function drawn(id: keyof typeof join.ways) {
  const { levels } = join.ways[id];
  const inside = levels.filter(p => p[0] > 1800 && p[1] > join.z) as number[][];
  const pts = inside.map(p => [p[0], p[1]] as P2);
  const run: TransportRun = { kind: 'bridge', cls: 'motorway', pts };
  const city = i85Viaduct({ bounds: { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 }, roads: [],
    terrainTransport: { version: 1, roads: [run], rail: [] } } as unknown as TerrainCity);
  const builder = new Builder();
  const top = city.terrainTransport!.roads[0].drawTread!(builder, ZERO, () => null);
  const vertex = (i: number) => [builder.pos[3 * i], builder.pos[3 * i + 1], builder.pos[3 * i + 2]];
  return { run: city.terrainTransport!.roads[0], builder, tread: top.map(i => [vertex(i), vertex(i + 1), vertex(i + 2)]) };
}

/** Where the triangles cross a plane p[axis] = at: the other coordinate and the height there. */
function section(faces: V[][], axis: 0 | 2, at: number) {
  return faces.flatMap(f => {
    const hits = f.flatMap((a, i) => {
      const b = f[(i + 1) % 3];
      if (Math.abs(a[axis] - at) < .006) return [a];
      if (Math.abs(b[axis] - at) < .006 || (a[axis] - at) * (b[axis] - at) >= 0) return [];
      const t = (at - a[axis]) / (b[axis] - a[axis]);
      return [a.map((v, j) => v + t * (b[j] - v))];
    });
    const other = 2 - axis;
    hits.sort((p, q) => p[other] - q[other]);
    return hits.length > 1 ? [[hits[0][other], hits.at(-1)![other], hits[0][1], hits.at(-1)![1]]] : [];
  });
}

describe('I-85 from x 1800 to the strip edge', () => {
  it.each(ways)('meets the shared edge at z -6500 on way %s', id => {
    const { builder, tread } = drawn(id), edge = join.ways[id].edge;
    for (let i = 2; i < builder.pos.length; i += 3) expect(builder.pos[i]).toBeGreaterThanOrEqual(join.z - .006);
    const cut = section(tread, 2, join.z);
    expect(Math.min(...cut.map(c => c[0]))).toBeCloseTo(edge.tread[0], 1);
    expect(Math.max(...cut.map(c => c[1]))).toBeCloseTo(edge.tread[1], 1);
    const centre = cut.find(c => c[0] <= edge.x && c[1] >= edge.x)!;
    const height = centre[2] + (edge.x - centre[0]) / (centre[1] - centre[0]) * (centre[3] - centre[2]);
    expect(Math.abs(height + ZERO - edge.drawn)).toBeLessThan(.03);
    for (const [name, lines] of [[PAL.lineYellow, edge.yellow], [PAL.lineWhite, edge.white]] as const) {
      const one = new Builder();
      one.tri([0, 0, 0], [1, 0, 0], [0, 0, 1], name);
      const faces: V[][] = [];
      for (let i = 0; i < builder.pos.length; i += 9)
        if ([0, 1, 2].every(k => Math.abs(builder.col[i + k] - one.col[k]) < 1e-6))
          faces.push([0, 3, 6].map(o => builder.pos.slice(i + o, i + o + 3)));
      const painted = section(faces, 2, join.z);
      for (const [from, to] of lines) {
        const here = painted.filter(c => c[1] > from - .1 && c[0] < to + .1);
        expect(Math.min(...here.map(c => c[0]))).toBeCloseTo(from, 1);
        expect(Math.max(...here.map(c => c[1]))).toBeCloseTo(to, 1);
      }
      expect(painted.every(c => lines.some(([from, to]) => c[0] > from - .05 && c[1] < to + .05))).toBe(true);
    }
  });

  it('carries on from r16 deck heights at x 1800', () => {
    // r16's own two approaches, drawn by the code r16 runs.
    const owners = [[[1717.61, -6327.17], [1800, -6362.07]], [[1800, -6387.04], [1529.01, -6269.26]]] as P2[][];
    const r16 = eastHighwayApproaches({ bounds: { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 },
      roads: owners.map(pts => ({ cls: 'motorway', pts })), terrainTransport: { version: 1, roads: [], rail: [] } } as unknown as TerrainCity);
    const builder = new Builder(), theirs: V[][] = [];
    for (const draw of new Set(r16.terrainTransport!.roads.map(r => r.drawTread!))) for (const i of draw(builder, ZERO, () => null))
      theirs.push([0, 1, 2].map(k => [0, 1, 2].map(j => builder.pos[3 * (i + k) + j])));
    const before = section(theirs, 0, 1800);
    for (const id of ways) {
      const after = section(drawn(id).tread, 0, 1800);
      expect(after.length).toBeGreaterThan(0);
      for (const [z0, z1, y0, y1] of after) for (const [z, y] of [[z0, y0], [z1, y1]]) {
        const near = before.filter(c => z >= c[0] - .5 && z <= c[1] + .5);
        expect(near.length, `no r16 tread beside ${id} z ${z}`).toBeGreaterThan(0);
        expect(Math.min(...near.map(c => Math.abs(y - (c[2] + (z - c[0]) / (c[1] - c[0] || 1) * (c[3] - c[2]))))), `${id} z ${z}`).toBeLessThan(.08);
      }
    }
  });

  it.each(ways)('keeps every bent cap this side of the edge on way %s', id => {
    const { run } = drawn(id);
    const caps = placePiers({ decks: [{ run, deckAt: () => 268 - ZERO, depthM: .95, widthM: 5 * 3.55 + 3.6, span: 40 }],
      ground: () => 255 - ZERO, clear: () => true });
    expect(caps.length).toBeGreaterThan(3);
    for (const cap of caps) for (const across of [-1, 1]) for (const along of [-1, 1])
      expect(cap.z - across * Math.sin(cap.heading) * cap.capWidth / 2 + along * Math.cos(cap.heading) * 1.1).toBeGreaterThanOrEqual(join.z - 1e-6);
  });

  it('keeps a far form with its painted lines, for the row that maps the two ways', () => {
    const bounds = { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -5700 };
    expect(farI85({ bounds, roads: [] }, ZERO)).toBeNull();
    const roads = ways.map(id => ({ cls: 'motorway', bridge: true, pts: join.ways[id].levels.filter(p => p[0] > 1800 && p[1] > join.z).map(p => [p[0], p[1]] as P2) }));
    const far = farI85({ bounds, roads } as unknown as TerrainCity, ZERO)!;
    expect(far.index!.count / 3).toBe(ways.reduce((n, id) => n + drawn(id).builder.pos.length / 9, 0));
    far.dispose();
  });
});
