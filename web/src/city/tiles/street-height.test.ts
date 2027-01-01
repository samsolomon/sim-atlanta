import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Reader } from './packets';
import { geometry, shared, landOriginY } from './upload';
import { railCut } from './north-track';
import { yieldArmourCoarse } from './armour-ground';
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { expect, it } from 'vitest';
import { drawApproach } from './north-detail';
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

// Frozen full scan from before the moving index. Preserve even rounding at
// shared edges, overlapping elevations, skirt vertices and the outer bounds.
function exhaustive({ mesh, offset, indices }: Tile, x: number, z: number) {
  const p = mesh.geometry.attributes.position.array;
  const u = (x-mesh.position.x)*40, v = (z-mesh.position.z)*40;
  let top: number | null = null;
  for (let i=0; i<indices.length; i+=3) {
    const a=3*(offset+indices[i]), b=3*(offset+indices[i+1]), c=3*(offset+indices[i+2]);
    const dx=u-p[a], dz=v-p[a+2];
    const bx=p[b]-p[a], bz=p[b+2]-p[a+2], cx=p[c]-p[a], cz=p[c+2]-p[a+2];
    const det=bx*cz-bz*cx;
    if (!det) continue; // vertical skirts
    const s=(dx*cz-dz*cx)/det, t=(bx*dz-bz*dx)/det;
    if (s < -1e-9 || t < -1e-9 || s+t > 1+1e-9) continue;
    const y=mesh.position.y+((1-s-t)*p[a+1]+s*p[b+1]+t*p[c+1])/40;
    if (top === null || y > top) top=y;
  }
  return top;
}

it('matches a full scan across window moves, coincident faces, holes and overflow', () => {
  const {heights,tile} = fixture();
  // Duplicate the first triangle with a higher corner, leaving a triangular hole.
  tile.indices = new Uint16Array([0,1,2, 4,1,2, 0,1,4]);
  for (let i=-40; i<=0; i++) for (let j=-80; j<=-40; j++) {
    const x=i/4, z=j/4;
    expect(heights.at(x,z,'ground')).toBe(exhaustive(tile,x,z));
  }
  expect(heights.at(-10,-11,'ground')).toBeNull();
  const dense = fixture();
  dense.tile.indices = new Uint16Array([...Array(257).fill([0,1,2]).flat(),4,1,2]);
  expect(dense.heights.at(-10,-20,'ground')).toBe(45);
});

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
  // Grid includes all edge ties. The last shown coarse cell wins at a seam.
  let checked=0;
  const check = (x:number,z:number) => {
    let expected: number | null = null;
    for (const {coverage:[l,t,r,b],key} of strip.rows) {
      if (x>=l && x<=r && z>=t && z<=b) expected=exhaustive(tiles.get(key)!,x,z);
    }
    const y=heights.at(x,z,'ground');
    if (!Object.is(y,expected)) throw Error(`Height at ${x},${z}: ${y} vs ${expected}`);
    checked++;
    return y;
  };
  for (let z=-11300; z<=-6500; z+=10)
    for (let x=-1000; x<=3500; x+=10) check(x,z);
  const grid=checked;
  for (const tier of ['low','high'] as const)
    drawApproach({quad(){}},tier,15,check,(1<<20)-1);
  console.log('Bit-identical heights',grid,'grid',checked-grid,'approach');
  expect(checked-grid).toBeGreaterThan(60000);
  expect(tiles.size).toBe(36);
  expect(worst).toBeLessThan(1e-6);
},120000);
