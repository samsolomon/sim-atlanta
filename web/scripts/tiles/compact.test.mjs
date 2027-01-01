import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { addRoad, bank, indices, focusCost, grid, indexed, pinSouth, scale, side,drawnGround,drawnLamps,lightRoad,poolLamps,ROAD_BASE,deckSlabs} from './compact.mjs';
import { decode } from './detail.mjs';

it('keeps the same world chart and position on both sides of a seam', () => {
  const h = new Int16Array(side ** 2).fill(3119);
  const n = new Int16Array(h.length * 3).fill(-32767);
  const a = grid(h,n,2200,-11300), b = grid(h,n,2200,-10500);
  expect(indices().byteLength).toBe(307200);
  expect(a.p.byteLength+a.uv.byteLength+a.n.byteLength).toBe(336973);
  expect(a.n[0]).toBe(-127);
  for (let i=0; i<side; i++) {
    const j = i+side*160;
    expect(a.p[3*j+2]/65535*scale-11300).toBe(b.p[3*i+2]/65535*scale-10500);
    expect(a.p.slice(3*j,3*j+2)).toEqual(b.p.slice(3*i,3*i+2));
    expect(a.uv.slice(2*j,2*j+2)).toEqual(b.uv.slice(2*i,2*i+2));
  }
  h[0] = -1;
  expect(() => grid(h,n,2200,-11300)).toThrow(/outside/);
});

it('pins an inclusive partial join without replacing the interior', () => {
  const source = {heights:new Int16Array(2).fill(3), normals:new Int16Array(6).fill(4), paint:new Uint8Array(18).fill(5)};
  const target = {heights:new Int16Array(4), normals:new Int16Array(12), paint:new Uint8Array(108)};
  pinSouth(target,source);
  for(const [name,data] of Object.entries(source)) {
    expect(target[name].slice(-data.length)).toEqual(data);
    expect(target[name].at(-data.length-1)).toBe(0);
  }
  expect(()=>pinSouth(target,{...source,paint:source.paint.slice(3)})).toThrow(/border/);
});

it('preserves flat faces, colour, window styles and roof triangles', () => {
  const mesh = decode({schema:1,mode:'compact',source:{trees:[],roofs:[],buildings:[
    [[[0,8,0],[6,8,0],[6,8,3]],0,[12,34,56,78,90,12],[0,1,2]]
  ]}});
  const {arrays:a,errors} = indexed(mesh,0,0);
  expect(Math.max(...errors)).toBe(0);
  expect(a.idx.length).toBe(mesh.idx.length);
  expect(a.idx).toBeInstanceOf(Uint16Array);
  for (const [k,i] of a.idx.entries()) {
    const j=mesh.idx[k];
    expect(a.style[i]).toBe(j<12?17:-1);
    for (const attr of ['n','c']) expect(a[attr].slice(3*i,3*i+3)).toEqual(mesh[attr].slice(3*j,3*j+3));
  }
});

it('accounts for both atlas slots, their backing store and an in-flight bitmap', () => {
  const low=focusCost('low',1192179), high=focusCost('high',2127495);
  expect(low.pool).toBe(11946667);
  expect(high.pool).toBe(23.625*1024**2);
  expect(low.reserveAfterPool).toBe(1192179*2+800*800*4);
  expect(high.peak-high.resident).toBe(1152*1152*4);
  expect(()=>focusCost('other',0)).toThrow();
});

it('keeps the six partial eastern leaves inside the approved mask', () => {
  const ix=indices(101);
  expect(ix.length).toBe(100*160*6);
  expect(ix.reduce((a,b)=>Math.max(a,b),0)).toBe(101*161-1);
  const terrain=grid(new Int16Array(101*161),new Int16Array(101*161*3),3000,-11300,101);
  expect(terrain.uv.at(-2)).toBe(30600+3500);
});

it('assigns the two sharp slots deterministically on a four-way tie', async () => {
  const {nearest}=await import('./strip.mjs');
  const rows=['41/27','40/26','41/26','40/27'].map(key=>{
    const [i,j]=key.split('/').map(Number), x=i*800-30600,z=j*800-32100;
    return {key,coverage:[x,z,x+800,z+800]};
  });
  const order=['40/26','40/27','41/26','41/27'];
  expect(nearest(rows,2200,-10500).map(r=>r.key)).toEqual(order);
  expect(nearest(rows.reverse(),2200,-10500).map(r=>r.key)).toEqual(order);
  expect(nearest(rows,2600,-10900).map(r=>r.key)).toEqual(['41/26']);
});

it('limits R16 overlap to one child, including in-flight work in either order', async () => {
  const {waitsForOverlap}=await import('./strip.mjs');
  const {Admission}=await import('./admission.mjs');
  for(const tier of ['low','high']){
    const ledger=new Admission(tier);
    const take=id=>ledger.reserve({id,cost:{bytes:1,draws:1,triangles:1}});
    const a='strip/0/39/30', b='strip/0/39/31', row='near/r16';
    ledger.retain(take('strip-base'));
    ledger.retain(take('strip-index/800'));
    const r16=take(row);
    expect(waitsForOverlap(ledger,a)).toBe(false);
    const first=take(a);
    expect(waitsForOverlap(ledger,b)).toBe(true);
    ledger.retain(r16);
    ledger.retain(first);
    expect(waitsForOverlap(ledger,b)).toBe(true);
    expect(waitsForOverlap(ledger,'strip-atlas')).toBe(false);
    ledger.release(row);
    expect(waitsForOverlap(ledger,b)).toBe(false);
    const second=take(b);
    expect(waitsForOverlap(ledger,row)).toBe(true);
    ledger.cancel(second);
    expect(waitsForOverlap(ledger,row)).toBe(false);
    ledger.retain(take(b));
    expect(waitsForOverlap(ledger,row)).toBe(true);
    expect(waitsForOverlap(ledger,'near/east-s1')).toBe(false);
  }
});

it('keeps distinct facade styles, plain roofs and the lamp in a single indexed draw',()=>{
  const ring=[[0,14,0],[0,14,8],[12,14,8],[12,14,0]];
  const source={buildings:[[ring,0,[90,65,40,50,45,40],[0,1,2,0,2,3],2]],
    trees:[],roofs:[],lamps:[[18,0,6,true]]};
  const mesh=decode({schema:1,mode:'compact',source});
  const {arrays:a}=indexed(mesh,0,0,source);
  expect(a.style.filter(v=>v===2)).toHaveLength(16);
  expect(a.style.filter(v=>v===-3)).toHaveLength(4);
  expect(a.style.filter(v=>v===-1)).toHaveLength(10);
  expect(a.idx).toHaveLength(42);
  expect(a.idx).toBeInstanceOf(Uint16Array);
  // strip-bake.mjs throws when this falls short of the pooled lamps.
  expect(drawnLamps(a)).toBe(1);
});

it('only prioritises S1 until the first strip material arrives', async () => {
  const {study}=await import('./strip.mjs');
  const {Admission}=await import('./admission.mjs');
  const {vi}=await import('vitest');
  vi.stubGlobal('window',{});
  vi.stubGlobal('location',{search:'?tiles=candidate'});
  try {
    study(new Admission('low'),{});
    const s=window.strip;
    expect(s.takeOpening('east-s11')).toBe(false);
    expect(s.takeOpening('r16')).toBe(false);
    expect(s.takeOpening('east-s1')).toBe(true);
    // No material arrived. A withdrawn request still spent its opportunity.
    expect(s.takeOpening('east-s1')).toBe(false);
    study(new Admission('low'),{});
    window.strip.materials({},{});
    expect(window.strip.takeOpening('east-s1')).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

it('waits for slower sibling cleanup on failure and returns successful results in slot order', async()=>{
  const {joined}=await import('./strip.mjs');
  let finish,done=false;
  const slow=new Promise(resolve=>{finish=resolve;});
  const error=Error('corrupt mesh');
  const check=joined([Promise.reject(error),slow]).finally(()=>{done=true;});
  await new Promise(resolve=>setTimeout(resolve,0));
  expect(done).toBe(false);
  finish('paint');
  await expect(check).rejects.toBe(error);
  expect(await joined([slow,Promise.resolve('mesh')])).toEqual(['paint','mesh']);
});

it('copies exactly the listed packet range and rejects unknown or truncated ranges',async()=>{
  const {unpack}=await import('./strip.mjs');
  const data=new Uint8Array([0,7,9,3]).buffer, overview={offsets:{paint:1}};
  const restored=unpack(data,overview,{hash:'paint',bytes:2});
  expect(new Uint8Array(restored)).toEqual(new Uint8Array([7,9]));
  expect(restored).not.toBe(data);
  expect(()=>unpack(data,overview,{hash:'other',bytes:2})).toThrow();
  expect(()=>unpack(data,overview,{hash:'paint',bytes:4})).toThrow();
});

it('prices concurrent work against pending reservations and the 2 MiB reserve',async()=>{
  const {fits}=await import('./strip.mjs');
  const {Admission,MiB}=await import('./admission.mjs');
  const a=new Admission('low');
  const request=(bytes,draws=2)=>({cost:{bytes,draws,triangles:1}});
  const token=a.reserve({id:'other',...request(90*MiB)});
  expect(fits(a,[request(4*MiB),request(4*MiB)])).toBe(true);
  expect(fits(a,[request(4*MiB),request(4*MiB+1)])).toBe(false);
  expect(fits(a,[request(0,219)])).toBe(false);
  a.cancel(token);
  expect(fits(a,[request(8*MiB+1)])).toBe(true);
});

it.each([false,true])('keeps stale errors but never stamps a replacement overview (corrupt %s)',async corrupt=>{
  const {study}=await import('./strip.mjs');
  const {Admission}=await import('./admission.mjs');
  const {vi}=await import('vitest');
  const {createHash}=await import('node:crypto');
  const {Scene,MeshBasicMaterial}=await import('three');
  const assets=new Map();
  function put(bytes){
    const hash=createHash('sha256').update(bytes).digest('hex');
    assets.set('/strip/'+hash,bytes);
    return {hash,bytes:bytes.length};
  }
  const grid={...put(new Uint8Array(6)),layout:{idx:['Uint16Array',0,3]}};
  const paint=put(new Uint8Array([1]));
  const outline={...put(new Uint8Array(7)),offsets:{[grid.hash]:0,[paint.hash]:6}};
  const rows=Array.from({length:36},(_,i)=>({key:'cell'+i,coverage:[0,0,800,800],
    fallback:grid,coarse:{...grid,layout:{}},paint:{192:paint}}));
  const manifest=put(Buffer.from(JSON.stringify({schema:1,mask:[0,0,800,800],rows,overview:outline,shared:{far800:grid}})));
  const release=[];
  let attempts=0;
  vi.stubGlobal('window',{});
  vi.stubGlobal('location',{search:'?tiles=candidate'});
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>({drawImage(){}})})});
  vi.stubGlobal('createImageBitmap',async()=>({close(){}}));
  vi.stubGlobal('fetch',async url=>{
    if(url.endsWith(outline.hash)){
      const attempt=++attempts;
      if(!corrupt||attempt!==2)await new Promise(resolve=>release.push(resolve));
      if(corrupt&&attempt<=2)return new Response(new Uint8Array(1));
    }
    return new Response(assets.get(url));
  });
  try{
    study(new Admission('low'),manifest);
    const s=window.strip;
    s.connect(new Scene(),'low');
    s.materials(new MeshBasicMaterial(),new MeshBasicMaterial());
    await vi.waitFor(()=>expect(s.ready).toBeTruthy());
    s.move(1,2,34000);
    await vi.waitFor(()=>expect(release.length).toBe(1));
    s.move(3,4,34000);
    release[0]();
    await vi.waitFor(()=>expect(release.length).toBe(2));
    const stale=s.finished;
    release[1]();
    await vi.waitFor(()=>expect(s.live.size).toBe(36));
    expect(stale).toBeNull();
    expect(s.finished).toBeGreaterThanOrEqual(s.stopped);
    expect(s.ledger.pending.size).toBe(0);
    expect(s.failures).toEqual(corrupt?['Error: Strip packet length']:[]);
  }finally{vi.unstubAllGlobals();}
});

it('adds a road to its own square without a draw, a bigger index or a change to what is there', () => {
  const square = {p:Uint16Array.of(1,2,3),n:Int8Array.of(0,127,0),c:Uint8Array.of(9,9,9),
    idx:Uint16Array.of(0,0,0),style:Int8Array.of(17),base:Int16Array.of(5)};
  const road = {v:[10,11,12,0,127,0,23,24,28, 20,21,22,0,-127,0,99,91,79, 30,31,32,127,0,0,149,141,124],idx:[0,1,2]};
  const out = addRoad(square,road);
  expect([...out.p]).toEqual([1,2,3,10,11,12,20,21,22,30,31,32]);
  expect([...out.n]).toEqual([0,127,0,0,127,0,0,-127,0,127,0,0]);
  expect([...out.c]).toEqual([9,9,9,23,24,28,99,91,79,149,141,124]);
  expect(out.idx).toEqual(Uint16Array.of(1,2,3,0,0,0));
  expect([...out.style]).toEqual([17,-1,-1,-1]);
  expect([...out.base]).toEqual([5,1,1,1]);
  expect(addRoad(square,undefined)).toBe(square);
  expect(() => addRoad(square,{...road,idx:[0,1,3]})).toThrow('Invalid road');
  expect(() => addRoad({...square,style:new Int8Array(65534)},road)).toThrow('overflows');
});

it('puts a wall top on its own square, facing up, with the paint under it', () => {
  // The square at -1000,-11300. Units are the road's: 300 m out and 100 m down.
  const at = (x,y,z) => [(x+300)*40,(y-323.8+100)*40,(z+300)*40].map(Math.round);
  const v = [...at(10,280,20),...at(10,281,30),...at(20,280,20)];
  const g = bank(v,-1000,-11300);
  expect([...g.p]).toEqual([400,11200,800, 400,11240,1200, 800,11200,800]);
  expect([...g.uv]).toEqual([29610,43380, 29610,43370, 29620,43380]);
  expect(g.n[1]).toBeGreaterThan(120);
  expect(g.n[2]).toBeLessThan(0);
  expect(() => bank([...v.slice(0,3),...v.slice(6),...v.slice(3,6)],-1000,-11300)).toThrow('faces down');
  expect(() => bank([...at(-1,280,20),...v.slice(3)],-1000,-11300)).toThrow('outside');
  expect(() => bank(v.slice(1),-1000,-11300)).toThrow('Invalid bank');
  // A bed over the road takes one lawn's paint.
  const both = bank(v,-1000,-11300,v,[-700,-11000]);
  expect([...both.uv]).toEqual([...g.uv, 29900,43100, 29900,43100, 29900,43100]);
  expect([...both.p]).toEqual([...g.p,...g.p]);
  expect(() => bank([],-1000,-11300,v)).toThrow('without a lawn');
});

it('splits a road only where lamps reach, without cracks, and lights one level', () => {
  const at = (x, y, z) => [(x + 300) * 40, (y + 100) * 40, (z + 300) * 40, 0, 127, 0, 23, 24, 28];
  // Two triangles of a 40 by 14 m carriageway, then a third far from any lamp.
  const road = {v: [at(0, 0, 0), at(40, 0, 0), at(40, 0, 14), at(0, 0, 14), at(300, 0, 0), at(340, 0, 0), at(340, 0, 14)].flat(),
    idx: [0, 2, 1, 0, 3, 2, 4, 6, 5]};
  const out = lightRoad(road, [[10, -2]], {x: 0, z: 0, step: 5});
  const spot = i => out.v.slice(9 * i, 9 * i + 3).map(n => n / 40 - 0).map((n, k) => n - [300, 100, 300][k]);
  const edges = new Map();
  for (let i = 0; i < out.idx.length; i += 3) for (let k = 0; k < 3; k++) {
    const key = [out.idx[i + k], out.idx[i + (k + 1) % 3]].map(j => String(spot(j))).sort().join('|');
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  // An edge used once must lie on the rectangle's rim: an inner one would be a crack.
  for (const [key, uses] of edges) if (uses === 1) {
    const [a, b] = key.split('|').map(p => p.split(',').map(Number));
    expect([0, 40, 300, 340].some(x => a[0] === x && b[0] === x) || [0, 14].some(z => a[2] === z && b[2] === z)
      || (a[0] >= 300 && b[0] >= 300), key).toBe(true);
  }
  expect(out.idx.length).toBeGreaterThan(road.idx.length);
  expect(out.idx.filter(i => spot(i)[0] >= 300)).toHaveLength(3);
  expect(Math.max(...out.base)).toBeGreaterThan(ROAD_BASE + 300);
  // The same lamp on a deck over this road lights none of it.
  const deck = {outline: [[0, -5], [20, -5], [20, 5], [0, 5]], origin: [0, 0], plane: [0, 0, 6]};
  const under = lightRoad(road, [[10, -2]], {x: 0, z: 0, step: 5, decks: [deck]});
  expect(new Set(under.base)).toEqual(new Set([ROAD_BASE]));
  // Nor does a lamp standing 6 m above it, as on the rim of a cut.
  expect(new Set(lightRoad(road, [[10, -2, 6]], {x: 0, z: 0, step: 5}).base)).toEqual(new Set([ROAD_BASE]));
  expect(Math.max(...lightRoad(road, [[10, -2, 1]], {x: 0, z: 0, step: 5}).base)).toBeGreaterThan(ROAD_BASE + 300);
  // A wall beside the lamp stays dark.
  const wall = {v: road.v.map((n, i) => i % 9 === 4 ? 0 : i % 9 === 5 ? 127 : n), idx: road.idx};
  expect(new Set(lightRoad(wall, [[10, -2]], {x: 0, z: 0, step: 5}).base)).toEqual(new Set([ROAD_BASE]));
});

it('lights the deck under a lamp by the height the lamp stands at, not the terrain far below', () => {
  const at = (x, z) => [(x + 300) * 40, (6 + 100) * 40, (z + 300) * 40, 0, 127, 0, 23, 24, 28];
  const deck = {v: [at(0, 0), at(20, 0), at(20, 14)].flat(), idx: [0, 2, 1]};
  const lamps = poolLamps([[10, -2, 90, 6]], [], () => 0);
  expect(lamps).toEqual([[10, -2, 6]]);
  expect(Math.max(...lightRoad(deck, lamps, {x: 0, z: 0, step: 5}).base)).toBeGreaterThan(ROAD_BASE + 300);
  expect(poolLamps([[1, 2, 0]], [[3, 9, 4]], () => -5)).toEqual([[1, 2, -5], [3, 4, 9]]);
});

it('lights from the height a lamp is drawn at: a raised post, or the ground between nodes', () => {
  const road = quad(roadAt(0, 0), 0, 20, 0, 14);
  // A baked post 5 m above the road is out of reach, though the terrain node under it is level with it.
  const post = poolLamps([], [[10, 5, -2]], () => 0);
  expect(Math.max(...lightRoad(road, post, {x: 0, z: 0, step: 5}).base)).toBe(ROAD_BASE);
  // One 5 m cell, its north-west to south-east diagonal at 0 and the other corners at 6 m and 2 m.
  const h = Int16Array.of(3238, 3298, 3258, 3238), at = (u, v) => drawnGround(h, 2, 0, 0, u, v);
  expect(at(2.5, 2.5)).toBeCloseTo(0);
  expect(at(4, 1)).toBeCloseTo(3.6);
  expect(at(1, 4)).toBeCloseTo(1.2);
  expect(at(5, 5)).toBeCloseTo(0);
});

// Road rows in square packet units: 1/40 m from 300 m outside the square and 100 m below City's zero.
const roadAt = (sx, sz) => (x, y, z) => [(x - sx + 300) * 40, (y + 100) * 40, (z - sz + 300) * 40, 0, 127, 0, 23, 24, 28].map(Math.round);
const quad = (at, x0, x1, z0, z1, y0 = 0, y1 = y0) =>
  ({v: [at(x0, y0, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y0, z1)].flat(), idx: [0, 2, 1, 0, 3, 2]});

it('cuts an edge two squares share the same way on both sides', () => {
  // A lamp on a 20 m edge of the square seam: flat road west of it, a steep slope east of it.
  const lamps = [[800, 10, 0]];
  const seam = (road, sx) => {
    const out = lightRoad(road, lamps, {x: sx, z: 0, step: 3, error: .1});
    const points = [];
    for (let i = 0; i < out.base.length; i++)
      if (out.v[9 * i] / 40 - 300 + sx === 800) points.push([out.v[9 * i + 2] / 40 - 300, out.base[i]].join());
    return [...new Set(points)].sort();
  };
  const west = seam(quad(roadAt(0, 0), 780, 800, 0, 20), 0);
  const east = seam(quad(roadAt(800, 0), 800, 812, 0, 20, 0, 15), 800);
  expect(west.length).toBeGreaterThan(2);
  expect(east).toEqual(west);
});

it('lights the road beside the bank lamp past the Lenox deck, by the decks as drawn', () => {
  const drawn = JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/ga400/decks-drawn.json', import.meta.url))).decks;
  // Inside the survey outline, 0.94 m past the drawn deck, on the wall bank. The road beside it lies
  // 1.5 m lower: by the survey outline the lamp would be on the deck, a level above this road.
  const lamp = [1984.5, -10939.3, -30.59], at = roadAt(1400, -11300);
  const road = quad(at, 1985.5, 1986.5, -10940.3, -10939.3, -32.1);
  const out = lightRoad(road, [lamp], {x: 1400, z: -11300, step: 1, decks: deckSlabs(drawn)});
  expect(Math.max(...out.base)).toBeGreaterThan(ROAD_BASE + 500);
});

// A wall face, its normal level, on the same packet rows.
const wallAt = at => (x, y, z) => [...at(x, y, z).slice(0, 3), 127, 0, 0, 23, 24, 28];
/** The road's vertices on the seam at x = 800, as z and light: what shading along the seam sees. */
const onSeam = (out, sx) => [...new Set(out.base.flatMap((light, i) =>
  out.v[9 * i] / 40 - 300 + sx === 800 && out.v[9 * i + 4] > 90 ? [[out.v[9 * i + 2] / 40 - 300, light].join()] : []))].sort();
const slivers = out => {
  const at = i => out.v.slice(9 * i, 9 * i + 3).join();
  return [...Array(out.idx.length / 3).keys()].filter(t => new Set([0, 1, 2].map(k => at(out.idx[3 * t + k]))).size < 3);
};

it('cuts a rim edge the same whichever face on it is listed first', () => {
  // The lamp at the middle of a 20 m seam, and a steep face sharing the edge with the road.
  const at = roadAt(0, 0), wall = wallAt(at);
  const v = [wall(800, 0, 0), wall(800, 0, 20), wall(800, -4, 20), at(780, 0, 0), at(800, 0, 0), at(800, 0, 20)].flat();
  const run = idx => lightRoad({v, idx}, [[800, 10, 0]], {x: 0, z: 0, step: 3, error: .1});
  const first = run([0, 1, 2, 3, 5, 4]), second = run([3, 5, 4, 0, 1, 2]);
  expect(onSeam(first, 0)).toContain([10, ROAD_BASE + 850].join());
  expect(onSeam(first, 0)).toEqual(onSeam(second, 0));
  expect(slivers(first)).toEqual([]);
});

it('cuts a shared edge alike when a thin face has its corner at the midpoint', () => {
  // The edge rises 25 mm, so its midpoint rounds onto the thin wall's third corner.
  const lamps = [[800, 10, 0]];
  const side = (sx, x0, thin) => {
    const at = roadAt(sx, 0), wall = wallAt(at), far = x0 < 800 ? x0 : 800 - x0 + 800;
    const v = [at(far, 0, 0), at(800, 0, 0), at(800, .025, 20), wall(800, 0, 0), wall(800, .025, 20), wall(800, 0, 10)].flat();
    const road = x0 < 800 ? [0, 2, 1] : [0, 1, 2];
    return lightRoad({v, idx: thin ? [...road, 3, 4, 5] : road}, lamps, {x: sx, z: 0, step: 3, error: .1});
  };
  const west = side(0, 780, true), east = side(800, 820, false);
  expect(onSeam(west, 0)).toContain([10, ROAD_BASE + 850].join());
  expect(onSeam(west, 0)).toEqual(onSeam(east, 800));
  expect(slivers(west)).toEqual([]);
});

/** `faces` (each three rows) in a seeded order with each one's corners rotated. */
const permuted = (faces, seed) => {
  const random = n => (seed = seed * 48271 % 2147483647) % n;
  const order = faces.map(f => f);
  for (let i = order.length - 1; i > 0; i--) { const j = random(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const rows = order.flatMap(f => { const k = random(3); return [0, 1, 2].map(n => f[(n + k) % 3]); });
  return {v: rows.flat(), idx: rows.map((_, i) => i)};
};
/** A wall face's three rows, its normal level. */
const wallRows = points => points.map(p => [...p.slice(0, 3), 127, 0, 0, 23, 24, 28]);
const halfway = (a, b) => a.map((n, k) => Math.floor((n + b[k]) / 2));
/** The road's points on the edge p to q (world packet units) as [share of the way, light], in order. */
const along = (out, sx, sz, p, q) => {
  const d = [q[0] - p[0], q[2] - p[2]], points = out.base.flatMap((light, i) => {
    const u = out.v[9 * i] + sx * 40 - p[0], w = out.v[9 * i + 2] + sz * 40 - p[2];
    const s = (u * d[0] + w * d[1]) / (d[0] ** 2 + d[1] ** 2);
    return out.v[9 * i + 4] > 90 && s >= 0 && s <= 1 && Math.hypot(u - s * d[0], w - s * d[1]) < 2 ? [[s, light]] : [];
  });
  return [...new Map(points.map(n => [n.join(), n])).values()].sort((m, n) => m[0] - n[0] || m[1] - n[1]);
};

it('cuts a seam alike for every order of its faces and corners', () => {
  // Thin walls with corners at the edge's midpoint and quarter point, which rounding puts on it.
  const west = roadAt(0, 0), a = west(800, 0, 0), b = west(800, .025, 20), mid = halfway(a, b);
  const faces = [wallRows([a, b, mid]), wallRows([a, mid, halfway(a, mid)]), [west(780, 0, 0), b, a]];
  const lamp = [[800, 10, 0]], options = {x: 0, z: 0, step: 3, error: .1};
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) seen.add(JSON.stringify(along(lightRoad(permuted(faces, seed), lamp, options), 0, 0, a, b)));
  expect(seen.size).toBe(1);
  const points = JSON.parse([...seen][0]);
  for (let i = 1; i < points.length; i++) expect((points[i][0] - points[i - 1][0]) * 20).toBeLessThanOrEqual(3);
});

it('fails the bake rather than splitting past its cap', () => {
  const at = roadAt(0, 0);
  expect(() => lightRoad(quad(at, 780, 800, 0, 20), [[800, 10, 0]], {x: 0, z: 0, cap: 3})).toThrow('Road split overflows');
});

it('lights every edge two GA 400 or I-85 squares share alike, in every order of the faces', () => {
  let swept = 0;
  const differ = [];
  for (const name of ['mainline', 'i85']) {
    const roads = JSON.parse(gunzipSync(readFileSync(new URL(`../../../pipeline/prototypes/ga400/${name}.json.gz`, import.meta.url))));
    // Each square's boundary edges of upward faces, keyed by where they are in the world.
    const edges = new Map();
    for (const [key, {v, idx}] of Object.entries(roads)) {
      const [, c, r] = key.split('/').map(Number), sx = 2200 + (c - 41) * 800, sz = -8100 + (r - 30) * 800;
      const width = c === 42 ? 500 : 800;
      const rims = [[0, 12000], [0, 12000 + 40 * width], [2, 12000], [2, 12000 + 40 * 800]];
      const corner = i => v.slice(9 * i, 9 * i + 9);
      for (let t = 0; t < (idx?.length ?? 0); t += 3) for (let k = 0; k < 3; k++) {
        const face = [0, 1, 2].map(n => corner(idx[t + (k + n) % 3])), [a, b] = face;
        if (!(a[4] > 90 && b[4] > 90) || !rims.some(([axis, at]) => a[axis] === at && b[axis] === at)) continue;
        const world = p => [p[0] + sx * 40, p[1], p[2] + sz * 40].join();
        const at = [world(a), world(b)].sort().join('|');
        if (!edges.has(at)) edges.set(at, new Map());
        if (!edges.get(at).has(key)) edges.get(at).set(key, {sx, sz, width, a, b, faces: []});
        edges.get(at).get(key).faces.push(face);
      }
    }
    for (const [at, sides] of edges) {
      if (sides.size !== 2) continue;
      const [p, q] = at.split('|').map(s => s.split(',').map(Number));
      if (Math.hypot(...p.map((n, k) => n - q[k])) <= 120) continue;
      swept++;
      // A lamp on the middle of the edge.
      const lamp = [(p[0] + q[0]) / 80 - 300, (p[2] + q[2]) / 80 - 300, (p[1] + q[1]) / 80 - 100];
      // Thin walls on one side, then the other, their corners where the edge's halves round to.
      for (const thin of [0, 1]) {
        const lines = [...sides.values()].map(({sx, sz, width, a, b, faces}, side) => {
          const mid = halfway(a, b);
          const walls = side === thin ? [wallRows([a, b, mid]), wallRows([a, mid, halfway(a, mid)])] : [];
          const orders = [1, 2, 3, 4, 5, 6].map(seed => along(lightRoad(permuted([...walls, ...faces], seed), [lamp],
            {x: sx, z: sz, size: [width, 800], error: .1}), sx, sz, p, q));
          if (new Set(orders.map(o => JSON.stringify(o))).size > 1) differ.push([name, at, thin, 'order']);
          return orders[0];
        });
        // What shows is the light along the edge, straight between each side's points.
        const shade = (line, s) => {
          const i = Math.max(1, line.findIndex(n => n[0] >= s)), [[a, m], [b, n]] = [line[i - 1], line[i]];
          return b > a ? m + (n - m) * (s - a) / (b - a) : n;
        };
        const [one, other] = lines;
        if ([...one, ...other].some(([s]) => Math.abs(shade(one, s) - shade(other, s)) > 5)) differ.push([name, at, thin, 'side']);
      }
    }
  }
  expect(swept).toBe(79);
  expect(differ).toEqual([]);
}, 60000);
