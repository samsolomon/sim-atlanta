import { expect, it } from 'vitest';
import type { RowRailRun } from '../model/types';
import { Builder } from '../vignette/geom';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { drawRowRailGround, drawRowRailBridges, type RowTrackIndex } from './row-rail';
import { runSync } from '../core/slice';

const bounds = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
const options = { zero: 323.8, high: false };
const bridge: RowRailRun = {
  id: 'osm:way:145076183', kind: 'bridge', cls: 'standard_gauge',
  mode: 'freight', heightTier: 'inferred', pts: [[20, 10], [100, 40]],
};

it('reports a clipped bridge whose seam height cannot be sampled', () => {
  const draw = () => drawRowRailBridges(new Builder(), [bridge], x => x === bounds.maxX ? null : 4, bounds, options);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: missing ground sample at 100, 40');
});

it('gives both Low turnout legs the same railhead at their mapped junction', () => {
  const builder = new Builder(), tracks: RowTrackIndex = new Map();
  runSync(drawRowRailGround(builder, [
    { id: 'osm:way:4', pts: [[20, 20], [20, 40], [20, 60]] },
    { id: 'osm:way:5', pts: [[20, 40], [25, 60]] },
  ], () => 2, false, tracks));
  const a = tracks.get('osm:way:4')![0], b = tracks.get('osm:way:5')![0];
  expect(a.line.pts[1]).toEqual(b.line.pts[0]);
  expect(a.railheadAt(a.line.cum[1])).toBeCloseTo(b.railheadAt(0));
  const geometry = builder.geometry(), material = new MeshBasicMaterial();
  const model = new Mesh(geometry, material);
  const hit = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 10, z), new Vector3(0, -1, 0)).intersectObject(model)[0].point.y;
  try {
    expect(hit(20, 20.4)).toBeGreaterThan(hit(20, 20.2));
    expect(hit(20 - .7175, 20.4)).toBeCloseTo(a.railheadAt(.4));
    expect(hit(20 + .7175, 20.4)).toBeCloseTo(a.railheadAt(.4));
    expect(hit(21.45, 20.2)).toBeGreaterThan(2);
    expect(hit(21.45, 20.2)).toBeCloseTo(hit(20, 20.2));
  } finally {
    geometry.dispose();
    material.dispose();
  }
});

it('keeps the Low geometry for twenty 1.2 km tracks below 50,000 triangles', () => {
  const builder = new Builder(), tracks: RowTrackIndex = new Map();
  const yard = Array.from({ length: 20 }, (_, i) =>
    ({ id: `osm:way:${i + 1}` as const, pts: [[5 * i, 0], [5 * i, 1200]] as [number, number][] }));
  runSync(drawRowRailGround(builder, yard, () => 0, false, tracks));
  expect(tracks.size).toBe(20);
  expect(builder.vertices / 3).toBe(29_600);
});

it.each([false, true])('keeps a neighbouring ballast cutting out of the other track bed (High %s)', high => {
  const cuts = runSync(drawRowRailGround(new Builder(), [
    { id: 'osm:way:7', pts: [[20, 40], [80, 40]] },
    { id: 'osm:way:8', pts: [[20, 45], [80, 45]] },
  ], (_x, z) => z === 40 ? 2 : z === 45 ? 2.35 : 3.8, high, new Map(), bounds));
  const coversNeighbour = cuts.filter(({ ring }) => {
    const turns = ring.map(([x, z], i) => {
      const [x1, z1] = ring[(i + 1) % ring.length];
      return (x1 - x) * (44 - z) - (z1 - z) * (35.1 - x);
    });
    return turns.every(t => t > 0) || turns.every(t => t < 0);
  });
  expect(coversNeighbour).toHaveLength(1);
  expect(coversNeighbour[0].floor(35.1, 44)).toBeCloseTo(2.43);
});

it('reports a zero-length bridge before sampling its deck', () => {
  const draw = () => drawRowRailBridges(new Builder(), [{ ...bridge, pts: [[100, 40], [100, 40]] }], () => 4, bounds, options);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: zero-length clip');
});

it('keeps both ballast shoulders over a bank where a steep approach cannot be cut', () => {
  const builder = new Builder(), tracks: RowTrackIndex = new Map();
  const bank = (x: number, z: number) => 2 - (z - 20) * .3 + Math.abs(x - 20) * .45;
  runSync(drawRowRailGround(builder, [{ id: 'osm:way:6', pts: [[20, 20], [20, 40]] }],
    bank, false, tracks, bounds));
  const track = tracks.get('osm:way:6')![0];
  expect(track.railheadAt(2.5) - .09).toBeGreaterThan(bank(21.48, 22.5));
  expect(track.railheadAt(7.5) - .09).toBeGreaterThan(bank(18.52, 27.5));
});

it('renders a profiled bridge at the same height on both sides of a clipped seam', () => {
  const west = new Builder(), east = new Builder();
  const other: RowRailRun = { ...bridge, pts: [[100, 40], [175, 68.125]], deckNavd88M: [330, 332] };
  drawRowRailBridges(west, [{ ...bridge, deckNavd88M: [328, 330] }], () => null, bounds, options);
  drawRowRailBridges(east, [other], () => null, { ...bounds, minX: 100, maxX: 200 }, options);
  for (const builder of [west, east]) expect(builder.pos.length).toBeGreaterThan(0);
  // The two ends share the same tread height on each shoulder, including the
  // 2.1 m lateral offset made by the deck renderer at the seam centrepoint.
  const seam = (positions: number[]) => {
    const points = [];
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = positions.slice(i, i + 3);
      if (Math.abs((x - 100) + .375 * (z - 40)) < .00001 && Math.abs(y - 6.2) < .00001) {
        points.push(x.toFixed(5) + ',' + z.toFixed(5));
      }
    }
    return [...new Set(points)].sort();
  };
  expect(seam(west.pos)).toHaveLength(2);
  expect(seam(west.pos)).toEqual(seam(east.pos));
});

it('fades only clipped Norcross yard legs, preserving the turnout and both directions', () => {
  const draw = (id:string, reverse=false) => {
    const b = new Builder();
    const pts: [number,number][] = [[1411.7,-6500],[1407.77,-6491.26],[1393.4,-6457.41]];
    runSync(drawRowRailGround(b,[{id:'osm:way:'+id,pts:reverse?pts.reverse():pts}],()=>0,false,new Map()));
    return b;
  };
  for (const reverse of [true,false]) {
    const control=draw('874902980',reverse);
    for (const id of ['874902967','874902978','874902979','886365920']) {
      const b=draw(id,reverse);
      expect(b.pos).toEqual(control.pos);
      expect(b.col).not.toEqual(control.col);
      for (let i=0;i<b.pos.length;i+=3) {
        if (b.pos[i+2]>-6492) expect(b.col[i]).toBe(control.col[i]);
      }
    }
  }
});
