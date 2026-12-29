import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { GroundSurface } from '../../terrain/surface';
import { GroundGrid } from '../../terrain/grid';
import { norcrossNorthRails } from '../norcross-north-study';
import { northWay } from './north-way';
import { freightClearance } from './freight-clearance';
import { mains, bed } from './north-track';
import { nsRoute } from './buckhead-ns-line';
import { datum } from './station-kit';
import { extensions } from '../north-profile-study';

const freight = { ground: () => -90, clear: () => true };

it('joins both R16 rail pairs and ballast edges in the single High batch', () => {
  const dir = resolve(__dirname, '../../../../pipeline/prototypes/square-board/r16');
  const raw = readFileSync(resolve(dir,'ground.i16'));
  const grid = new GroundGrid(JSON.parse(readFileSync(resolve(dir,'ground.json'),'utf8')), Uint8Array.from(raw).buffer);
  const surface = new GroundSurface(grid, 'high');
  const south = norcrossNorthRails((x,z) => surface.sampleScene(x,z),datum);
  const way = northWay({tier:'high'},'high',freight);
  try {
    const g = way.mesh.geometry;
    const pos = g.attributes.position;
    const r16 = south.mesh.geometry.attributes.position;
    const start = g.drawRange.start;
    const points = new Map<string,number>();
    for (let i=0;i<r16.count;i++) if (r16.getZ(i)<-6498 && r16.getX(i)>1389)
      points.set([r16.getX(i),r16.getZ(i)].join(),r16.getY(i));
    const match = new Map<string,number>();
    for (let i=start; i<g.index!.count; i++) {
      const j = g.index!.getX(i);
      const key = [pos.getX(j),pos.getZ(j)].join();
      if (points.has(key)) {
        const gap = Math.abs(pos.getY(j)-points.get(key)!);
        match.set(key,Math.min(match.get(key) ?? Infinity,gap));
      }
    }
    console.log('R16 worst height gap (m)', Math.max(...match.values()), 'High vertices',pos.count);
    expect(match.size).toBe(12);
    expect(Math.max(...match.values())).toBeLessThan(.00005);
    expect(pos.count).toBeLessThanOrEqual(65535);
    expect(g.groups).toHaveLength(0);
    const far = g.drawRange.count;
    way.freightDetail(2800,-9825,300);
    expect(g.drawRange.count).toBeGreaterThan(far);
    const near = g.drawRange.count;
    way.setR16(true);
    expect(g.drawRange.count).toBeLessThan(near);
    way.setR16(false);
    expect(g.drawRange.count).toBe(near);
    way.freightDetail(2800,-9825,1400);
    expect(g.drawRange.count).toBe(far);
    const [east,west] = nsRoute.map(r=>r.points[0]);
    expect(east[0]-west[0]).toBeCloseTo(4.76,5);
    for (const [i,line] of mains.entries()) {
      const p = line.at(0), approach = extensions[i];
      expect(p.x-east[0]).toBeGreaterThanOrEqual(28.2);
      expect(bed(p.z,i===0)).toBeCloseTo(approach.at(approach.line.length),5);
      expect(bed(p.z,i===0)+datum-east[2]).toBeGreaterThan(2.4);
    }
    for (const {points} of nsRoute) for (const [x,z] of points) {
      way.freightDetail(x,z,200);
      expect(g.drawRange.start).toBeGreaterThanOrEqual(0);
    }
  } finally {
    surface.geometry.dispose();
    way.dispose();
    south.mesh.geometry.dispose();
    south.mesh.material.dispose();
  }
});

it('keeps Low gated and refuses footings on the mains', () => {
  const a=northWay(undefined,'low'), b=northWay(undefined,'low',freight);
  b.freightDetail(2800,-9825,300);
  expect(a.mesh.geometry.index!.count).toEqual(b.mesh.geometry.index!.count);
  a.dispose();
  b.dispose();
  const clear = freightClearance({clearFootprint: () => true} as Parameters<typeof freightClearance>[0]);
  const p = mains[0].at(0);
  expect(clear(p.x,p.z,0,-1,1,1)).toBe(false);
  expect(clear(0,-6500,0,-1,1,1)).toBe(true);
});
