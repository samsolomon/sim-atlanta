import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { SOUTH_HOOD_BACK } from './buckhead-bores';
import { approachMask, approachTicket, drawApproach, farApproachTriangles } from './north-detail';
import { northWay } from './north-way';
import type { MeshPacket, Strip } from './packets';
import { RailArea } from './rail-area';
import { cost, limits, Selection } from './selection';
import { roadCost } from './strip-road';
import { geometry, shared } from './upload';

const freight = { ground: () => -90, clear: () => true };

it('requires local published leaves and removes split detail at the join and overview', () => {
  const areas = new Map([['0/41/29',{}],['0/40/30',{}]]);
  expect(approachMask(2650,-6100,250,areas)).toBe(0);
  expect(approachMask(1410,-6530,200,areas)).toBe(0);
  expect(approachMask(2140,-8106,220,areas)).toBe(3);
  expect(approachMask(2650,-8650,220,areas)).toBe(3);
  expect(approachMask(2650,-8650,1210,areas)).toBe(0);
  expect(approachMask(2650,-8650,220,new Map())).toBe(0);
});

it.each(['low','high'] as const)('keeps a single indexed draw through %s approach admission, eviction and denial', tier => {
  const ledger = new Selection(tier);
  const way = northWay({tier},tier,freight,ledger);
  try {
    const far = way.mesh.geometry;
    const material = way.mesh.material;
    let triangles = 0;
    drawApproach({quad(){triangles+=2;}},tier,0);
    expect(triangles).toBe(farApproachTriangles);
    const base = far.drawRange.count;
    way.approachDetail(3,1,()=>-64);
    const near = way.mesh.geometry;
    expect(near).not.toBe(far);
    expect(near.groups).toHaveLength(0);
    // Count individual rail and ballast vertices at the hood back.
    // The roof and the two wall tops also terminate on this plane.
    const p = near.attributes.position, rings = new Map<string,number>();
    for (let i=0; i<p.count; i++) {
      if (p.getZ(i)!==SOUTH_HOOD_BACK || p.getX(i)<2050 || p.getX(i)>2080 || p.getY(i)<-64 || p.getY(i)>-63.8) continue;
      const key = [p.getX(i),p.getY(i)].join();
      rings.set(key,(rings.get(key) ?? 0)+1);
    }
    expect(rings.size).toBe(12);
    expect(Math.min(...rings.values())).toBeGreaterThanOrEqual(2);
    expect(way.mesh.material).toBe(material);
    expect(near.drawRange.count-base).toBe(ledger.total().triangles*3);
    expect(ledger.total().draws).toBe(0);
    expect(near.index!.array instanceof Uint32Array).toBe(tier==='high');
    way.freightDetail(2600,-8640,210);
    way.night(1);
    way.advanceArmour(20000);
    way.approachDetail(3,1,()=>-64);
    expect(way.mesh.geometry).toBe(near);
    way.approachDetail(3,2,()=>-65);
    expect(way.mesh.geometry).not.toBe(near);
    way.setR16(true);
    expect(way.mesh.geometry).toBe(far);
    expect(ledger.charged(approachTicket)).toBe(false);
    way.setR16(false);
    way.freightDetail(2600,-8640,2000);
    expect(far.drawRange.count).toBe(base);
    expect(ledger.charge('other',cost(limits[tier].bytes))).toBe(true);
    way.approachDetail(3,2,()=>-64);
    expect(way.mesh.geometry).toBe(far);
  } finally {
    way.dispose();
    ledger.dispose();
  }
});

const root = process.env.CITY_STRIP_ROOT;
it.skipIf(!root).each(['low','high'] as const)('seats the %s batch on the road pin and drops the returns on exit', tier => {
  const path = resolve(root!,'strip/v1');
  const pin = JSON.parse(readFileSync(resolve(root!,'road-pin.json'),'utf8'));
  const strip: Strip = JSON.parse(readFileSync(resolve(path,pin.strip.hash+'.json'),'utf8'));
  if (tier === 'low') {
    // High retains the previous full working index. Compare the same road
    // packet without paint grouping so the saving comes only from capacity.
    const full = roadCost(strip.road!, null, 'high');
    const compact = roadCost(strip.road!, null, 'low');
    const saved = full.bytes - compact.bytes;
    expect(compact).toEqual({ ...full, bytes: compact.bytes });
    expect(saved).toBeGreaterThanOrEqual(96 * farApproachTriangles);
    console.log('Low road bytes saved', saved, 'net after far rail', saved - 96 * farApproachTriangles);
  }
  const bytes = (p: MeshPacket) => Uint8Array.from(p.base64
    ? Buffer.from(JSON.parse(readFileSync(resolve(path,p.base64.hash+'.json'),'utf8')),'base64')
    : readFileSync(resolve(path,p.hash+'.bin'))).buffer;
  const areas = strip.rows.filter(r=>['0/40/30','0/40/29','0/41/29','0/41/28','0/40/28'].includes(r.key)).map(row=>{
    const index=strip.shared['800'];
    return new RailArea(row,geometry(row.terrain,bytes(row.terrain),shared(index,bytes(index))));
  });
  const ground = (x:number,z:number) => {
    for (const area of areas) {
      const y = area.groundAt(x,z);
      if (y!==null) return y;
    }
    return null;
  };
  const ledger = new Selection(tier);
  const way = northWay({tier},tier,freight,ledger);
  try {
    expect(ground(2628.37,-8641.70)).not.toBeNull();
    const far = way.mesh.geometry;
    way.approachDetail(3,1,ground);
    const near = way.mesh.geometry;
    expect(near).not.toBe(far);
    const count = ledger.total().triangles + farApproachTriangles;
    console.log(tier, pin.strip.hash.slice(0,8), 'approach triangles',count,'near bytes',ledger.total().bytes);
    expect(count).toBeGreaterThan(tier==='low'?4140:11958);
    way.releaseApproach();
    expect(way.mesh.geometry).toBe(far);
    expect(ledger.total()).toEqual(cost(0));
  } finally {
    way.dispose();
    ledger.dispose();
  }
});
