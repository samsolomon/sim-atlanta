import {readFileSync} from 'node:fs';
import {expect, it, vi} from 'vitest';

import {Line, type P2} from '../vignette/geom';
import type {Ribbon} from './connector-corridor';
import type {TransportRun} from './transport-data';
import {deckForks, guardOnFill, slabContact} from './deck-edges';

// CI uses the unmodified kit with only the same additional source ways as
// the offline lab. Vitest isolates this module graph from the shipped owners.
vi.mock('../../../pipeline/prototypes/highway-four/east-ways.json', async importOriginal => {
  const {default: east} = await importOriginal<{default: Record<string, unknown>}>();
  const {default: fixture} = await import('../../scripts/tiles/roads/fixture');
  for (const id of Object.keys(fixture.ways)) if (id in east) throw Error('Duplicate motorway '+id);
  return {default: {...east, ...fixture.ways}};
});
import '../../scripts/tiles/roads/roads.study';

it('keeps the road study on shared terrain code', () => {
  const source = (file: string) => readFileSync(new URL('../../scripts/tiles/roads/'+file, import.meta.url),'utf8');
  expect(source('config.ts')).not.toMatch(/\btransform\s*[:(]|roadInputs|\.replace\s*\(|\/terrain\//);
  expect(source('adapter.ts')).not.toMatch(/\.way\s*[!=]=|\b(?:forks|fitFork|separateEdge|goreOffset|sharedShoulder)\b/);
});

// Synthetic three-station section. The single-lane branch opens on the
// outside of the through lane, opposite the inside forks in the lab.
function section(link: boolean, gaps: number[]) {
  const pts: P2[] = gaps.map((gap,i) => [i*20, gap]);
  const line = new Line(pts);
  const rows = pts.map(([x,gap],i) => ({
    s:line.cum[i], inner:[x,gap+(link?0:-3.55)] as P2, outer:[x,gap+(link?3.55:0)] as P2,
  }));
  const ribbon = {pts,line,rows,link,lanes:1} as Ribbon;
  const run: TransportRun = {kind:'bridge',cls:'motorway',sub:link?'link':undefined,pts,
    deckNavd88M:pts.map(()=>link?102:100)};
  return {ribbon,run};
}

it('shares a partial gap in proportion to both shoulders and leaves the far edge alone',()=>{
  const main=section(false,[0,0,0]), link=section(true,[0,1.25,3]);
  const parts=new Map([[main.ribbon,[main.run]],[link.ribbon,[link.run]]]);
  const joint=new Set([main.run.pts[0].join(',')]);
  const forks=deckForks(parts,joint);
  const ramp=forks.get(link.run)!;
  expect(ramp.offset(link.ribbon.rows[1],2.475)).toBeCloseTo(1.775+.35);
  expect(ramp.offset(link.ribbon.rows[1],-2.475)).toBe(-2.475);
  expect(ramp.offset(link.ribbon.rows[2],2.475)).toBeCloseTo(2.475);
  expect(ramp.surface!(20,1.25)).toBeCloseTo(100);
  expect(deckForks(parts,new Set()).size).toBe(0);
  link.run.deckSurface=()=>102;
  expect(deckForks(parts,joint).size).toBe(0);
});

it('requires shoulder contact over the entire segment and ends the guard at a weighted toe',()=>{
  const main=section(false,[0,0,0]), link=section(true,[1,1,4]);
  const touches=slabContact();
  expect(touches(main.ribbon,link.ribbon,1,[0,0,0],[20,0,0])).toBe(true);
  expect(touches(main.ribbon,link.ribbon,1,[20,0,0],[40,0,0])).toBe(false);
  main.run.rampApproach=true;
  expect(guardOnFill(main.run,1)).toBe(true);
  expect(guardOnFill(main.run,0)).toBe(false);
  main.run.deckWeight=[1,1,0];
  expect(guardOnFill(main.run,1)).toBe(false);
});
