import { ReadWatch } from '../core/read-watch';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Line, type P2 } from '../vignette/geom';
import { gridAt } from '../square-board/sections';
import { GroundSurface } from './surface';
import { createSurfaceTransport } from './transport';
import { receiverContinuity } from './receiver-continuity';
import type { TerrainCity } from './transport-data';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s11/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));

it('checks receiver interiors and rejects missing height or path data', () => {
  const path: P2[] = [[0,0],[10,0]];
  expect(receiverContinuity([3,1],path,4,x => x)).toEqual({gapM:1,stepM:1});
  expect(receiverContinuity([3,0],path,0,() => null).stepM).toBe(Infinity);
  expect(receiverContinuity([3,0],[],0,() => 0).gapM).toBe(Infinity);
});

it.each(['high','low'] as const)('deckEndGrade and highwayVerticalStep at Bill Kennedy Way on %s', async quality => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async path =>
    new Response(Uint8Array.from(read(String(path).split('/').at(-1)!))));
  const grid = await gridAt('/east-s11', new ReadWatch()).finally(() => fetch.mockRestore());
  const ctx: TerrainCity = JSON.parse(read('context.json').toString());
  const city = auburnTransport(ctx);
  const surface = new GroundSurface(grid,quality);
  const ground = Object.assign(surface.sampleScene.bind(surface),
    {footingTerrain:surface,triangles:quality === 'high' ? surface : undefined});
  const transport = createSurfaceTransport(city,grid,ground);
  try {
    surface.carve(transport.cutting);
    const spans = city.terrainTransport!.roads.filter(r => r.kind === 'bridge' &&
      ['Bill Kennedy Way','Atlanta Beltline Southeast Trail'].includes(r.name ?? ''));
    expect(spans).toHaveLength(3);
    const joints: number[] = [];
    let landings = 0;
    for (const r of spans) {
      const line = new Line(r.pts);
      const y = (s: number) => {
        const p = line.at(s);
        const h = transport.deckAt(p.x,p.z,r);
        expect(h).not.toBeNull();
        return h!;
      };
      for (const end of [false,true]) {
        const toe = end ? r.pts.at(-1)! : r.pts[0];
        const h = y(end ? line.length-.001 : .001);
        expect(Math.abs(h-y(end ? line.length-2 : 2))/2).toBeLessThanOrEqual(.08);
        if (toe[1] === 1178.57) { joints.push(h); continue; }
        const receiver = ctx.roads.find(q => q.cls === r.cls && !q.bridge &&
          q.pts.some(p => p[0] === toe[0] && p[1] === toe[1]))!;
        const result = receiverContinuity(toe,receiver.pts,h,ground);
        expect(result.gapM).toBeLessThan(.01);
        expect(result.stepM).toBeLessThan(.1);
        landings++;
      }
      for (let s=1; s<line.length-1; s++) {
        const p = line.at(s);
        expect(Math.abs(y(s)-y(s+1))).toBeLessThanOrEqual(.08);
        if (p.z >= 1130 && p.z <= 1182) expect(y(s)-ground(p.x,p.z)!-.95).toBeGreaterThan(4.9);
      }
    }
    expect(landings).toBe(4);
    expect(joints).toHaveLength(2);
    expect(Math.abs(joints[0]-joints[1])).toBeLessThan(.01);
    // Unreviewed sites in this row are diagnostics until both approaches
    // have been checked in City. Report once per end or freeway way.
    const warnings: string[] = [];
    for (const r of city.terrainTransport!.roads) {
      if (r.kind !== 'bridge' || spans.includes(r)) continue;
      const line = new Line(r.pts);
      if (line.length < 2) continue;
      for (const end of [false,true]) {
        const p = line.at(end ? line.length-.001 : .001);
        const q = line.at(end ? line.length-2 : 2);
        const a = transport.deckAt(p.x,p.z,r), b = transport.deckAt(q.x,q.z,r);
        if (a !== null && b !== null && Math.abs(a-b) > .16)
          warnings.push(`deckEndGrade ${r.name ?? r.cls} @ ${Math.round(p.x)},${Math.round(p.z)}`);
      }
    }
    const checked = new Set<string>();
    for (const r of city.roads.filter(r => r.cls === 'motorway' && !r.bridge && !r.tunnel)) {
      const line = new Line(r.pts);
      let warned = false;
      for (let s=2; s<line.length; s+=2) {
        const p = line.at(s), q = line.at(s-2);
        const a = ground(p.x,p.z), b = ground(q.x,q.z);
        if (p.x < 3065 || p.x > 3110) {
          if (!warned && a !== null && b !== null && Math.abs(a-b) > .5) {
            warnings.push(`highwayVerticalStep @ ${Math.round(p.x)},${Math.round(p.z)}`);
            warned = true;
          }
          continue;
        }
        checked.add(r.pts[0].join());
        expect(a).not.toBeNull();
        expect(b).not.toBeNull();
        const step = Math.abs(a!-b!);
        expect(step, [p.x,p.z].join()).toBeLessThanOrEqual(.5);
      }
    }
    if (warnings.length) console.warn('Review east-s11',quality,warnings);
    expect(checked.size).toBeGreaterThanOrEqual(4);
  } finally {
    transport.dispose();
    surface.geometry.dispose();
  }
});
