import { drawBuckheadNsLine } from './buckhead-ns-line';
import { stationGeometry, stationMount } from './station-mount';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { Color, Float16BufferAttribute, Mesh, MeshLambertMaterial } from 'three';
import { goldClearance } from './freight-clearance';
import { medianPiers } from './buckhead-red';
import { Builder } from '../../vignette/geom';
import { RED_JOIN, ringPoint, trackRing, SOUTH_HOOD_BACK } from './buckhead-bores';
import { approachMask, approachTicket, drawApproach, farApproachTriangles } from './north-detail';
import { northWay } from './north-way';
import type { Packet, Strip } from './packets';
import { RailArea } from './rail-area';
import { cost, limits, Selection } from './selection';
import { roadCost, StripRoad } from './strip-road';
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

it('writes warm Buckhead paving colours into the far way and the mounted near mesh', () => {
  const ledger = new Selection('low');
  const way = northWay({tier:'low'},'low',undefined,ledger);
  const {first,count} = way.stations.find(s => s.id === 'buckhead')!;
  const index = way.mesh.geometry.index!;
  const mount = stationMount('buckhead',way.mesh,index,first,count,ledger);

  function sample(form: 'far' | 'near', tint: string) {
    const {geometry,lamps} = stationGeometry('buckhead',form,'low');
    try {
      const paint = new Color(tint);
      const corners = Array.from({length:lamps.length / 5}, (_, i) => i * 5)
        .filter(i => Math.hypot(lamps[i+1]-paint.r,lamps[i+2]-paint.g,lamps[i+3]-paint.b)<.001);
      expect(corners.length).toBeGreaterThan(0);
      const i = corners.reduce((best, next) => lamps[next+4]<lamps[best+4] ? next : best);
      const [vertex,r,g,b,gain] = lamps.slice(i,i+5);
      const offset = form === 'far' ? index.getX(first)-geometry.index!.getX(0) : 0;
      expect(gain).toBeLessThan(0);
      const warm = new Float16BufferAttribute(3,3).setXYZ(0,r*(1-2.55*gain),g*(1-1.62*gain),b*(1-.40*gain));
      const cool = new Float16BufferAttribute(3,3).setXYZ(0,r*(1-2.3*gain),g*(1-1.55*gain),b*(1-.72*gain));
      return {vertex:vertex+offset,warm:warm.array,cool:cool.array};
    } finally { geometry.dispose(); }
  }

  function check(colour: Float16BufferAttribute, {vertex,warm,cool}: ReturnType<typeof sample>) {
    const actual = colour.array.slice(3*vertex,3*vertex+3);
    expect(actual).toEqual(warm);
    expect(actual).not.toEqual(cool);
  }

  try {
    const distant = sample('far','#d7c0ad');
    const paving = sample('near','#c9c3b6');
    way.night(1);
    check(way.mesh.geometry.getAttribute('color') as Float16BufferAttribute,distant);

    mount.update({x:2138.2,y:-30,z:-10586.4},true,1);
    const near = way.mesh.children.find(child => child instanceof Mesh && child.name === 'Station buckhead') as Mesh;
    expect(near).toBeDefined();
    check(near.geometry.getAttribute('color') as Float16BufferAttribute,paving);
  } finally {
    mount.dispose();
    way.dispose();
  }
});

it.each(['low','high'] as const)('retains every signed %s branch face in the indexed R16 prefix', tier => {
  const ledger = new Selection(tier);
  const way = northWay({tier},tier,freight,ledger);
  try {
    way.setR16(true);
    const g = way.mesh.geometry, index = g.index!, positions = g.attributes.position;
    const expected = new Builder();
    drawApproach(expected,tier,0);
    expect(index.array).toBeInstanceOf(Uint16Array);
    const end = g.drawRange.start + g.drawRange.count;
    const actual: number[] = [];
    for (let i=end-3*farApproachTriangles; i<end; i++) {
      const j = index.getX(i);
      actual.push(positions.getX(j),positions.getY(j),positions.getZ(j));
    }
    expect(actual).toEqual(expected.pos.map(Math.fround));
    const points = new Map<string,number>();
    for (let i=0; i<actual.length; i+=3) {
      const key = actual.slice(i,i+3).join();
      points.set(key,(points.get(key) ?? 0)+1);
    }
    for (const side of [0,1] as const) for (const offset of [-1.6,1.6]) {
      for (const z of [RED_JOIN,-11300]) {
        const corner = ringPoint(trackRing('RED',side,z),offset,0).map(Math.fround).join();
        expect(points.get(corner)).toBe(z===RED_JOIN ? 3 : offset<0 ? 2 : 1);
      }
    }
    expect(way.stations.map(s=>s.count/3)).toEqual([134,tier==='low'?76:80]);
    for (const {id,first,count} of way.stations) {
      const {geometry} = stationGeometry(id,'far',tier);
      const expected = geometry.index!.array;
      const offset = index.getX(first)-expected[0];
      expect(Array.from(index.array.slice(first,first+count))).toEqual(Array.from(expected,i=>offset+i));
      geometry.dispose();
    }
    if (tier==='high') {
      const expected = new Builder();
      drawBuckheadNsLine(expected,freight.ground,freight.clear,null);
      const start = way.stations[0].first-expected.pos.length/3;
      const packed = [];
      for (let i=start;i<way.stations[0].first;i++) {
        const j=index.getX(i);
        packed.push(positions.getX(j),positions.getY(j),positions.getZ(j));
      }
      expect(packed).toEqual(expected.pos.map(Math.fround));
    }
    console.log(tier,'resident vertices',positions.count);
  } finally {
    way.dispose();
    ledger.dispose();
  }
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
  const bytes = (p: Packet) => Uint8Array.from(p.base64
    ? Buffer.from(JSON.parse(readFileSync(resolve(path,p.base64.hash+'.json'),'utf8')),'base64')
    : readFileSync(resolve(path,p.hash+'.bin'))).buffer;
  const spec = strip.road!;
  const material = new MeshLambertMaterial();
  const road = new StripRoad(spec,bytes(spec),strip.rows,material,null,tier);
  const approved = goldClearance(road);
  try {
    console.log('Approved Gold supports',approved.toString(2));
    expect(approved).toBe((1<<20)-1);
    for (const z of medianPiers) for (const side of [0,1] as const) {
      const p = trackRing('RED',side,z);
      expect(road.clearFootprint(p.x,z,p.dx,p.dz,1,.75)).toBe(true);
    }
  } finally {
    road.mesh.geometry.dispose();
    material.dispose();
  }
  const areas = strip.rows.filter(r=>['0/40/30','0/40/29','0/41/29','0/41/28','0/40/28','0/41/27','0/40/27','0/41/26','0/40/26','0/42/27','0/42/26'].includes(r.key)).map(row=>{
    const index=strip.shared[row.coverage[2]-row.coverage[0]===500 ? '500' : '800'];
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
  const way = northWay({tier},tier,freight,ledger,approved);
  try {
    expect(ground(2628.37,-8641.70)).not.toBeNull();
    const far = way.mesh.geometry;
    way.approachDetail(3,1,ground);
    const near = way.mesh.geometry;
    expect(near).not.toBe(far);
    const count = ledger.total().triangles + farApproachTriangles;
    console.log(tier, pin.strip.hash.slice(0,8), 'approach triangles',count,'near bytes',ledger.total().bytes);
    expect(count).toBeGreaterThan(tier==='low'?4140:11958);
    expect(ground(2025,-11200)).not.toBeNull();
    way.approachDetail(7,2,ground);
    expect(way.mesh.geometry).not.toBe(far);
    const extra = ledger.total().triangles + farApproachTriangles - count;
    expect(extra).toBeGreaterThan(tier==='low'?5000:12900);
    console.log(tier,'Red replaces 218 with',extra+218,'triangles, batch bytes',ledger.total().bytes);
    const prior = ledger.total().triangles;
    way.approachDetail(15,3,ground);
    expect(way.mesh.geometry).not.toBe(far);
    const gold = ledger.total().triangles - prior + 120;
    expect(gold).toBeGreaterThan(2000);
    console.log(tier,'Gold replaces 120 with',gold,'triangles, batch bytes',ledger.total().bytes);
    way.releaseApproach();
    expect(way.mesh.geometry).toBe(far);
    expect(ledger.total()).toEqual(cost(0));
  } finally {
    way.dispose();
    ledger.dispose();
  }
});

it('requests the Gold deck only at local distance with a published Gold leaf', () => {
  const areas = new Map([['0/42/27',{}]]);
  expect(approachMask(3089,-10127,250,areas)).toBe(8);
  expect(approachMask(3089,-10127,1201,areas)).toBe(0);
  expect(approachMask(3089,-10127,250,new Map([['0/40/30',{}]]))).toBe(0);
  expect(approachMask(1400,-6500,250,areas)).toBe(0);
});

it('holds the grey across the bore, switch and both branch ribbons without adding faces', () => {
  const colours = new Set();
  let count=0;
  drawApproach({quad(_a,_b,_c,_d,colour){ colours.add(colour); count+=2; }},'high',0);
  expect(colours).toEqual(new Set(['#98958c']));
  expect(count).toBe(728);
});

it('adds only the protected Low freight ribbon, retaining it after denial and R16 return', () => {
  const ledger=new Selection('low');
  const before=northWay({tier:'low'},'low',undefined,ledger);
  const way=northWay({tier:'low'},'low',undefined,ledger,0,true);
  try {
    const far=way.mesh.geometry;
    const delta=(far.index!.count-before.mesh.geometry.index!.count)/3;
    console.log('Protected Low ribbon',delta);
    expect(delta).toBe(336);
    way.approachDetail(0,1,()=>-90,[3088,-10128]);
    expect(ledger.total().triangles).toBeGreaterThan(500);
    way.setR16(true);
    expect(way.mesh.geometry).toBe(far);
    way.setR16(false);
    expect(ledger.charge('busy',cost(limits.low.bytes))).toBe(true);
    way.approachDetail(0,1,()=>-90,[3088,-10128]);
    expect(way.mesh.geometry).toBe(far);
  } finally {
    way.dispose();
    before.dispose();
    ledger.dispose();
  }
});

it('adds the hood to protected High freight inside the same 16-bit draw', () => {
  const ledger=new Selection('high');
  const before=northWay({tier:'high'},'high',freight,ledger);
  const way=northWay({tier:'high'},'high',freight,ledger,0,true);
  try {
    const g=way.mesh.geometry;
    expect(g.index!.count-before.mesh.geometry.index!.count).toBe(42*3);
    expect(g.attributes.position.count).toBeLessThan(65535);
    expect(g.index!.array).toBeInstanceOf(Uint16Array);
    expect(way.ribbon).toBe(false);
  } finally {
    way.dispose();
    before.dispose();
    ledger.dispose();
  }
});
