import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Reader } from './packets';
import { geometry, shared, landOriginY } from './upload';
import { railCut } from './north-track';
import { yieldArmourCoarse } from './armour-ground';
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { expect, it } from 'vitest';
import { StreetHeight } from './street-height';
import type { Tile } from './atlas';

function fixture() {
  const geometry = new BufferGeometry();
  // One unrelated vertex before the tile, two sloping triangles and a skirt.
  geometry.setAttribute('position', new BufferAttribute(new Uint16Array([
    0,0,0, 0,400,0, 400,800,0, 400,400,400, 0,400,400, 0,2000,0,
  ]),3,true));
  const mesh = new Mesh(geometry);
  mesh.position.set(-10,-5,-20);
  const tile: Tile = {mesh, offset:1, count:5, shown:true, start:0,
    indices:new Uint16Array([0,1,2, 0,3,2, 0,1,4])};
  const source = { atlas:{tiles:new Map([['a',tile]])},
    railAreas:new Map<string,{groundAt(): number | null}>() };
  const heights = new StreetHeight(source, [{key:'a',coverage:[-10,-20,0,-10]}]);
  return {source,tile,heights};
}

it('uses the drawn diagonal, block offset and origin, ignoring skirts and hidden cells', () => {
  const {tile,heights} = fixture();
  expect(heights.at(-2,-18,'ground')).toBeCloseTo(11);
  expect(heights.at(-8,-12,'ground')).toBeCloseTo(5);
  expect(heights.at(0,-10,'ground')).toBe(5);
  expect(heights.at(-10,-20,'ground')).toBe(5);
  expect(heights.at(-11,-20,'ground')).toBeNull();
  tile.shown = false;
  expect(heights.at(-2,-18,'ground')).toBeNull();
});

it('invalidates cached profiles on same-key replacement, release and base disposal', () => {
  const {source,tile,heights} = fixture();
  const original = heights.revision;
  expect(heights.revision).toBe(original);
  source.railAreas = new Map([['a',{groundAt:()=>12}]]);
  tile.shown = false;
  expect(heights.at(-2,-18,'ground')).toBe(12);
  const first = heights.revision;
  expect(first).toBeGreaterThan(original);
  source.railAreas = new Map([['a',{groundAt:()=>14}]]);
  expect(heights.revision).toBeGreaterThan(first);
  expect(heights.at(-2,-18,'ground')).toBe(14);
  const replacement = heights.revision;
  source.railAreas.clear();
  tile.shown = true;
  expect(heights.revision).toBeGreaterThan(replacement);
  expect(heights.at(-2,-18,'ground')).toBeCloseTo(11);
  const released = heights.revision;
  source.atlas.tiles.clear();
  expect(heights.revision).toBeGreaterThan(released);
  expect(heights.at(-2,-18,'ground')).toBeNull();
});

it('never substitutes terrain for a missing deck or unknown surface', () => {
  const {heights} = fixture();
  const deck = {deck:'lane'};
  expect(heights.at(-2,-18,undefined)).toBeNull();
  expect(heights.at(-2,-18,deck)).toBeNull();
  const before = heights.revision;
  heights.setDecks(id=>id==='lane' ? 18 : null);
  expect(heights.revision).toBeGreaterThan(before);
  expect(heights.at(-2,-18,deck)).toBe(18);
  expect(heights.at(-2,-18,{deck:'cut'})).toBeNull();
  heights.setDecks();
  expect(heights.at(-2,-18,deck)).toBeNull();
});

it.runIf(process.env.CITY_STRIP_ROOT)('samples drawn coarse triangles across all pinned cells', async () => {
  const root = process.env.CITY_STRIP_ROOT!;
  const reader = new Reader(async url => new Response(Uint8Array.from(readFileSync(join(root,String(url))))));
  const signal = new AbortController().signal;
  const {strip} = await reader.open(JSON.parse(readFileSync(join(root,'pin.json'),'utf8')),signal);
  const tiles = new Map<string,Tile>();
  const heights = new StreetHeight({railAreas:new Map(), atlas:{tiles}},strip.rows);
  let worst = 0;
  for (const row of strip.rows) {
    const [x,z,right] = row.coverage;
    const ref = strip.shared[row.far ?? 'far'+(right-x)];
    const index = shared(ref,await reader.packet(ref,signal));
    const g = geometry(row.coarse,await reader.packet(row.coarse,signal),index);
    railCut(row.key,g);
    yieldArmourCoarse(row,g);
    const mesh = new Mesh(g);
    mesh.position.set(x,landOriginY,z);
    const p=g.attributes.position;
    tiles.set(row.key,{mesh,indices:index.array as Uint16Array,offset:0,start:0,count:p.count,shown:true});
    let samples=0;
    for (let i=0;i<index.count;i+=51) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      const u=x+(p.getX(a)+p.getX(b)+p.getX(c))*65535/120;
      const v=z+(p.getZ(a)+p.getZ(b)+p.getZ(c))*65535/120;
      if (u<=x || v<=z || u>=right || v>=row.coverage[3]) continue;
      const h=heights.at(u,v,'ground');
      if (h===null) throw Error('Missing coarse triangle in '+row.key);
      worst=Math.max(worst,Math.abs(h-landOriginY-(p.getY(a)+p.getY(b)+p.getY(c))*65535/120));
      samples++;
    }
    expect(samples).toBeGreaterThan(0);
  }
  expect(tiles.size).toBe(36);
  expect(worst).toBeLessThan(1e-6);
},30000);
