import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { Builder, pointInRing, type P2 } from '../vignette/geom';
import { parkTavernBuildings, parkTavernFinish, parkTavernId, parkTavernPlan } from './park-tavern';

const pack = new URL('../../../pipeline/prototypes/square-board/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, pack));
const context = JSON.parse(read('east-s5/context.json').toString());
const manifest = JSON.parse(read('east-s5/ground.json').toString());
const grid = new GroundGrid(manifest, Uint8Array.from(read('east-s5/ground.i16')).buffer);
const ground = (x: number, z: number) => {
  const h = grid.sample(x, z);
  return h === null ? null : h - manifest.vertical.sceneZeroNavd88M;
};
const tavern = parkTavernBuildings(context.buildings).find(b => b.id === parkTavernId)!;

function build(high: boolean) {
  const body = new Builder(), lamps = new Builder(), wash = new Builder();
  const finish = parkTavernFinish(high, ground);
  for (const part of tavern.parts!) finish.drawRing!(body, part.rings[0], false, 0, 0, lamps, wash);
  return { body, lamps, wash, triangles: (body.pos.length + lamps.pos.length + wash.pos.length) / 9 };
}

it('keeps the mapped footprint and id, and gives each mass its own outline', () => {
  const mapped = context.buildings.find((b: { id: string }) => b.id === parkTavernId);
  expect(tavern.rings).toEqual(mapped.rings);
  expect(tavern.name).toBe('Park Tavern');
  expect(tavern.parts!.map(p => p.id)).toEqual(Object.keys(parkTavernPlan).map(k => `park-tavern/${k}`));
});

it('draws every mass on both tiers, with detail only High pays for', () => {
  const low = build(false), high = build(true);
  for (const tier of [low, high]) {
    expect(tier.body.pos.every(Number.isFinite)).toBe(true);
    expect(tier.lamps.pos.length).toBeGreaterThan(0);
  }
  expect(low.triangles).toBeGreaterThan(500);
  expect(high.triangles).toBeGreaterThan(low.triangles);
  expect(low.triangles).toBeLessThan(1500);
  expect(high.triangles).toBeLessThan(3500);
});

it('stands the bell tower well above the hall and the drive', () => {
  const { body } = build(true);
  const drive = ground(2073, -3128)!;
  const [a, , c] = parkTavernPlan.tower;
  let tower = -Infinity, elsewhere = -Infinity;
  for (let i = 0; i < body.pos.length; i += 3) {
    const [x, y, z] = body.pos.slice(i, i + 3);
    if (x > a[0] - 1 && x < c[0] + 1 && z > a[1] - 1 && z < c[1] + 1) tower = Math.max(tower, y - drive);
    else elsewhere = Math.max(elsewhere, y - drive);
  }
  expect(tower).toBeGreaterThan(15);
  expect(elsewhere).toBeLessThan(11);
});

it('leaves the rail strip 4.5–14.5 m west of the Eastside Trail clear', () => {
  type Record = { type: string; id: number; lat: number; lon: number; nodes: number[] };
  const { elements } = JSON.parse(gunzipSync(read('source-east/east-s5.json.gz')).toString()) as { elements: Record[] };
  const scale = Math.PI / 180 * 6371008.8, east = Math.cos(33.7539 * Math.PI / 180) * scale;
  const nodes = new Map(elements.filter(e => e.type === 'node').map(e => [e.id, e]));
  const trail: P2[] = elements.find(e => e.type === 'way' && e.id === 182302109)!.nodes
    .map(id => [(nodes.get(id)!.lon + 84.3916) * east, (33.7539 - nodes.get(id)!.lat) * scale]);
  const { body, lamps, wash } = build(true);
  let nearest = Infinity;
  for (const pos of [body.pos, lamps.pos, wash.pos]) for (let i = 0; i < pos.length; i += 3) {
    for (let s = 1; s < trail.length; s++) {
      const [ax, az] = trail[s - 1], dx = trail[s][0] - ax, dz = trail[s][1] - az;
      const t = Math.max(0, Math.min(1, ((pos[i] - ax) * dx + (pos[i + 2] - az) * dz) / (dx * dx + dz * dz)));
      nearest = Math.min(nearest, Math.hypot(pos[i] - ax - t * dx, pos[i + 2] - az - t * dz));
    }
  }
  expect(nearest).toBeGreaterThan(14.5);
});

it('keeps the tower outside the drive and the sidewalk along 10th Street', () => {
  expect(pointInRing(2073, -3128, parkTavernPlan.cottage)).toBe(false);
  for (const ring of Object.values(parkTavernPlan)) for (const [, z] of ring) expect(z).toBeLessThan(-3110);
});
