import { StreetHeight } from './street-height';
import { terminalTriangles } from './atlanta-terminal';
import { FollowHold } from '../follow-hold';
import { StripOpening } from './opening';
import { stationFarAllowance } from './station-mount';
import * as clearance from './freight-clearance';
import { drawApproach, farApproachTriangles } from './north-detail';
import { Bridge, sharedCost } from './bridge';
import { lowRailTriangles, wayTriangles } from './north-batches';
import { northWaySteps } from './north-way';
import { armourCost } from './armour-draw';
import { stripLandmarks } from './strip-landmarks';
import { encodePlaceholder, placeholderFile, eastPlaceholderFile } from '../placeholder-data';
import { createHash } from 'node:crypto';
import { Group, MeshBasicMaterial, type Mesh, type Object3D } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { Reader, type Pin, type Ref, type MeshPacket } from './packets';
import { cost, limits, Selection, sum, together } from './selection';
import { railGrid } from './rail-grid.fixture';
import * as northTrack from './north-track';
import * as rim from './rim';
import { geometry } from './upload';
// @ts-expect-error a plain script
import { near } from '../../../scripts/tiles/strip.mjs';
import { child, StripRuntime, type Host } from './runtime';
import type { Row } from './packets';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}
function stage() { return { value: 1, attach: vi.fn(), dispose: vi.fn() }; }
const signal = () => new AbortController().signal;

it('holds a failed group through the late sibling, even after scene replacement', async () => {
  const old = new Selection('low'), next = new Selection('low');
  const late = deferred<void>(), ready = stage();
  const work = old.replace('row', cost(90), cost(45), async () => {
    await together([Promise.reject(Error('corrupt')), late.promise]);
    return ready;
  });
  await Promise.resolve();
  expect(old.total()).toEqual(cost(90));
  old.dispose();
  await expect(work).rejects.toThrow();
  expect(old.total()).toEqual(cost(90));
  await next.replace('row', cost(90), cost(45), async () => ready);
  late.resolve();
  await vi.waitFor(() => expect(old.total()).toEqual(cost(0)));
  expect(ready.attach).toHaveBeenCalledOnce();
  expect(next.total()).toEqual(cost(45));
});

it('rejects before dispatch, and checks the live owner again after upload', async () => {
  const selection = new Selection('low'), owner = new AbortController();
  const prepare = vi.fn(async () => stage());
  owner.abort();
  await expect(selection.replace('base', cost(9), cost(4), prepare, owner.signal)).rejects.toThrow();
  expect(prepare).not.toHaveBeenCalled();
  const outgoing = stage(), incoming = stage(), done = deferred<void>();
  await selection.replace('base', cost(9), cost(4), async () => outgoing);
  const task = selection.replace('base', cost(9), cost(5), async () => { await done.promise; return incoming; });
  selection.cancel('base');
  await expect(task).rejects.toThrow();
  expect(selection.total()).toEqual(cost(13));
  done.resolve();
  await vi.waitFor(() => expect(incoming.dispose).toHaveBeenCalledOnce());
  expect(incoming.attach).not.toHaveBeenCalled();
  expect(outgoing.dispose).not.toHaveBeenCalled();
  selection.dispose();
  selection.dispose();
  expect(outgoing.dispose).toHaveBeenCalledOnce();
});

it.each(['low', 'high'] as const)('keeps the reserve through both orders of overlap on %s', async tier => {
  const s = new Selection(tier);
  const start = vi.fn(async () => stage());
  const cap = limits[tier];
  await s.replace('current', cap, cap, start);
  for (const delta of [cost(1), cost(0,1), cost(0,0,1), cost(-1), cost(NaN)])
    await expect(s.replace('next', delta, cost(0), start)).rejects.toThrow();
  expect(start).toHaveBeenCalledOnce();
  expect(cap.draws).toBe(220);
  expect(cap.bytes).toBe((tier === 'low' ? 98 : 208)*2**20);
});

function ref(bytes: Uint8Array): Ref {
  return { hash: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
}
const text = (s: string) => new TextEncoder().encode(s);

it('times out a body that stalls after headers and cancels its reader', async () => {
  vi.useFakeTimers();
  const cancel = vi.fn(), prepared = stage();
  const reader = new Reader(async () => new Response(new ReadableStream({ cancel })));
  const s = new Selection('low', 30);
  const work = s.replace('body', cost(10), cost(0), async signal => {
    await reader.packet(ref(text('ok')), signal);
    return prepared;
  });
  const failed = expect(work).rejects.toThrow('deadline');
  await vi.advanceTimersByTimeAsync(31);
  await failed;
  expect(cancel).toHaveBeenCalledOnce();
  expect(prepared.attach).not.toHaveBeenCalled();
  expect(s.total()).toEqual(cost(0));
});

it('verifies the JSON body and the decoded layout separately and refuses redirects', async () => {
  const encoded = JSON.stringify(btoa('ok'));
  const get = vi.fn(async () => new Response(encoded));
  const reader = new Reader(get);
  const spec = { ...ref(text('ok')), base64: ref(text(encoded)) };
  expect(await reader.packet(spec, signal())).toEqual(text('ok').buffer);
  expect(get).toHaveBeenCalledWith('/strip/v1/'+spec.base64.hash+'.json', expect.objectContaining({ redirect: 'error' }));
  await expect(reader.packet({ ...spec, ...ref(text('no')) }, signal())).rejects.toThrow('digest');
  await expect(reader.packet({ ...spec, base64: ref(text('x'.repeat(encoded.length))) }, signal())).rejects.toThrow('digest');
  await expect(reader.packet(ref(text('x')), signal())).rejects.toThrow('Oversized');
});

it('expires the scene on a missing immutable sibling, with no retry or repin', async () => {
  const get = vi.fn(async () => new Response('', { status: 404 }));
  const r = new Reader(get);
  for (let i = 0; i < 2; i++) await expect(r.packet(ref(text('x')), signal())).rejects.toThrow('Expired');
  expect(get).toHaveBeenCalledOnce();
});

it("draws I-85 in all four of High's squares and in none of Low's",()=>{
  const mesh=(hash: string)=>({hash,bytes:1,layout:{idx:['Uint16Array',0,3],p:['Uint16Array',0,9]}}), paint=(hash: string)=>({hash,bytes:1});
  const row={key:'0/41/31',coverage:[2200,-7300,3000,-6500],terrain:mesh('ground'),coarse:mesh('coarse'),skyline:mesh('sky'),
    low:{width:800,mesh:mesh('low'),triangles:5,decoded:20},high:{width:1152,mesh:mesh('high'),triangles:5,decoded:20},
    outer:{mesh:{...mesh('outer'),bytes:11,layout:{idx:['Uint16Array',0,12]}},paint:paint('outer')},
    paint:{192:paint('192'),512:paint('512'),800:paint('800'),1152:paint('1152')}} as unknown as Row;
  const seen=(tier: 'low' | 'high',far=false,from=row)=>[0,1,2,3].map(slot=>{const c=child(from,slot,far,tier);return c.mesh!.hash+' '+c.paint.hash;});
  expect(seen('high')).toEqual(['high 1152','high 1152','outer outer','outer outer']);
  // Low's smaller form (slots 2 and 3) too: its squares have no I-85, so they keep its paint.
  expect(seen('low')).toEqual(['low 800','low 800','low 512','low 512']);
  for(const tier of ['low','high'] as const) expect(seen(tier,true)).toEqual(Array(4).fill('sky 192'));
  // The strip study picks and counts the same squares.
  for(const tier of ['low','high'] as const) for(const slot of [0,1,2,3]) {
    const spec=near(row,slot,tier), size=slot<2 ? spec.width : 512;
    expect(spec.mesh.hash+' '+(spec.paint ?? row.paint[size]).hash).toBe(seen(tier)[slot]);
    expect([spec.triangles,spec.decoded]).toEqual(tier==='high' && slot>1 ? [8,30] : [5,20]);
  }
  const { outer, ...plain }=row;
  expect(outer).toBeDefined();
  expect(seen('high',false,plain as Row)).toEqual(['high 1152','high 1152','low 512','low 512']);
});

it('rejects unknown attribute encodings and out-of-range indices before upload', () => {
  const spec: MeshPacket = { ...ref(new Uint8Array(48)), layout: {
    p: ['Uint16Array',0,6], n: ['Int8Array',12,6], c: ['Uint8Array',18,6],
    style: ['Int8Array',24,2], base: ['Int16Array',26,2], idx: ['Uint16Array',30,3],
  }};
  const bytes = new ArrayBuffer(48);
  const g = geometry(spec, bytes);
  expect(g.attributes.position.normalized).toBe(true);
  expect(g.attributes.aBase.normalized).toBe(false);
  new Uint16Array(bytes)[15] = 2;
  expect(() => geometry(spec, bytes)).toThrow('triangles');
  spec.layout.p[0] = 'Int16Array';
  expect(() => geometry(spec, bytes)).toThrow('attribute');
});

// Exercise the actual scene-owned reader and staging path without an external bake.
function fixture(detail = false) {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  function store(data: Uint8Array<ArrayBuffer>) {
    const r = ref(data);
    files.set('/strip/v1/'+r.hash+'.json', data);
    return r;
  }
  const put = (v: unknown) => store(text(JSON.stringify(v)));
  const hash = 'a'.repeat(64);
  const fallback: MeshPacket = { ...store(new Uint8Array(26)), layout: {
    p: ['Uint16Array',0,3], n: ['Int8Array',6,3], c: ['Uint8Array',9,3],
    style: ['Int8Array',12,1], base: ['Int16Array',14,1], idx: ['Uint16Array',16,3],
  }};
  const grid = detail ? railGrid(800, (x,z) => 13000 + x + z) : undefined;
  const terrain = grid && { ...store(grid.bytes), layout: grid.layout };
  const shared = grid && {800:{...store(new Uint8Array(grid.index.buffer)),layout:{idx:['Uint16Array',0,grid.index.length]}}};
  const paint = {800:store(new Uint8Array(1)),1152:store(new Uint8Array(2))};
  const rows = Array.from({length:36}, (_,k) => {
    const i = k%6, j = Math.floor(k/6), x = -1000 + i*800, z = -11300+j*800;
    const coverage = [x,z,Math.min(3500,x+800),z+800];
    return { crowns: 0, key: [0,37+i,26+j].join('/'), y: 0, coverage, bounds: coverage, fallback, ...(detail ? { terrain, paint } : {}),
      low: { width: 800 }, high: { width: 1152 } };
  });
  const parts = { board: fallback, east: fallback, south: fallback };
  const pin: Pin = { schema: 2, look: put({ release: hash, upper: { '6/0/0': fallback, '5/1/1': fallback },
      rows: { east: [{ key: 'one' }] }, parents: { east: {decoded:0,triangles:0} },
      coverage: { backing: parts, styles: parts, separateBytes:0, separateDraws:0, triangles:0 } }),
    strip: put({ schema: 2, prior: hash, overview: { crownOffset: 1, bytes: 1 }, mask: [-1000,-11300,3500,-6500], rows, shared }) };
  const root = new Group();
  const host: Host = { root, masses: new MeshBasicMaterial(), paint: vi.fn(), upload: vi.fn(async () => {}) };
  const get = vi.fn(async (url: RequestInfo | URL) => new Response(files.get(String(url))));
  return { host, root, pin, get, files, store, put };
}

function packedFixture(land = new Uint8Array(13), detail = false) {
  const f = fixture(detail);
  const {host,pin,files,store,put} = f;
  host.packing = 'mixed';
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  // One shared triangle, one PNG and one crown in the first cell.
  const index = {...store(new Uint8Array(6)),layout:{idx:['Uint16Array',0,3]}};
  const png = new Uint8Array([1,2,3,4]);
  const coarse = {...ref(land),layout:{p:['Uint16Array',0,3],uv:['Uint16Array',6,2],n:['Int8Array',10,3]}};
  const paint = {...ref(png),ext:'png'};
  const url = '/strip/v1/'+paint.hash+'.png';
  files.set(url,png);
  strip.shared = {...strip.shared,far800:index,far500:index};
  for (const row of strip.rows) Object.assign(row,{coarse,paint:{...row.paint,192:paint}});
  strip.rows[0].crowns = 1;
  strip.overview = {...store(new Uint8Array([...land,...png,100,0,100,0,30,0])),
    crownOffset:land.length+png.length,offsets:{[coarse.hash]:0,[paint.hash]:land.length}};
  pin.strip = put(strip);

  const noop = ()=>{}, drawImage = vi.fn(), getImageData = vi.fn();
  const createRadialGradient=vi.fn(()=>({addColorStop:noop}));
  const ctx = {drawImage,getImageData,createRadialGradient,save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,clearRect:noop,fillRect:noop,
    createLinearGradient:()=>({addColorStop:noop}),stroke:noop,closePath:noop,setTransform:noop,moveTo:noop,lineTo:noop,arc:noop,fill:noop};
  vi.stubGlobal('__CITY_STRIP__',true);
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>ctx})});
  vi.stubGlobal('createImageBitmap',async()=>({width:192,height:192,close:noop}));
  return {...f, url, png, drawImage, getImageData, createRadialGradient};
}

// R96 before slicing, painted road pin with all 20 Gold supports approved.
// Include unused colour capacity too, as it is part of the upload.
it('keeps the Low way byte-identical through the yard and main-line cuts', () => {
  const ledger = new Selection('low');
  const build = northWaySteps({tier:'low'}, 'low', undefined, ledger, (1<<20)-1, true);
  const stops = new Set<string>();
  let step = build.next();
  while (!step.done) {
    stops.add(step.value);
    step = build.next();
  }
  const way = step.value;
  try {
    expect(stops.has('Rail cut')).toBe(true);
    expect(stops.has('Armour fan')).toBe(true);
    const g = way.mesh.geometry, hash = createHash('sha256');
    for (const a of [g.attributes.position, g.attributes.normal, g.attributes.color, g.index!]) {
      const {buffer, byteOffset, byteLength} = a.array;
      hash.update(new Uint8Array(buffer, byteOffset, byteLength));
    }
    expect(hash.digest('hex')).toBe('a136c8120708608a9d97f8b7132d477b7afdd2cff313ab4bb9c76ed4319059c9');
  } finally { way.dispose(); ledger.dispose(); }
});

it.each([false, true])('keeps the packed atlas private through the last rail section, cancel = %s', async cancel => {
  const {host, pin, get} = packedFixture();
  const rt = new StripRuntime(pin, host, 'low', get);
  vi.stubGlobal('location', { search: '' });
  const owner = new AbortController(), frame = deferred<FrameRequestCallback>();
  const closed = vi.fn(), finish = vi.fn();
  const now = vi.spyOn(performance, 'now');
  try {
    await rt.bounds();
    const indices = rt.selection.total();
    const work = rt.base(owner.signal, undefined, function* () {
      const start = performance.now();
      vi.stubGlobal('requestAnimationFrame', frame.resolve);
      now.mockReturnValue(start + 20);
      try {
        yield 'supports';
        finish();
      } finally { closed(); }
    });
    const resume = await frame.promise;
    expect(rt.atlas).toBeFalsy();
    expect(host.upload).not.toHaveBeenCalled();
    expect(rt.selection.total().bytes).toBeGreaterThan(indices.bytes);
    if (cancel) owner.abort();
    resume(performance.now());
    if (cancel) {
      await expect(work).rejects.toThrow();
      await vi.waitFor(() => expect(rt.selection.total()).toEqual(indices));
      expect(finish).not.toHaveBeenCalled();
      expect(host.upload).not.toHaveBeenCalled();
      expect(rt.atlas).toBeFalsy();
    } else {
      await work;
      expect(finish).toHaveBeenCalledOnce();
      expect(host.upload).toHaveBeenCalledOnce();
      expect(rt.atlas).toBeTruthy();
    }
    expect(closed).toHaveBeenCalledOnce();
  } finally { now.mockRestore(); rt.dispose(); }
});

it('honours the unsliced comparison for packed rail sections', async () => {
  const {host, pin, get} = packedFixture();
  const rt = new StripRuntime(pin, host, 'low', get);
  vi.stubGlobal('location', { search: '?slice=0' });
  const now = vi.spyOn(performance, 'now');
  const frame = vi.fn();
  try {
    await rt.base(undefined, undefined, function* () {
      vi.stubGlobal('requestAnimationFrame', frame);
      now.mockReturnValue(performance.now() + 20);
      yield 'supports';
    });
    expect(frame).not.toHaveBeenCalled();
    expect(host.upload).toHaveBeenCalledOnce();
  } finally { now.mockRestore(); rt.dispose(); }
});

it("draws a row's own far ground beside rows on the shared one", async () => {
  const {host,root,pin,get,files,store,put} = packedFixture();
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const own = strip.rows[1];
  own.far = 'far/'+own.key;
  strip.shared[own.far] = {...store(new Uint8Array(12)),layout:{idx:['Uint16Array',0,6]}};
  pin.strip = put(strip);
  const runtime = new StripRuntime(pin,host,'low',get);
  const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  const checkHashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
  const readRim = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
  try {
    await bridge.prepare();
    const {tiles} = runtime.atlas!;
    expect(tiles.get(own.key)!.indices).toHaveLength(6);
    expect(tiles.get(strip.rows[0].key)!.indices).toHaveLength(3);
  } finally {
    readRim.mockRestore();
    checkHashes.mockRestore();
    bridge.dispose();
  }
});

it.each([false,true])('charges the full packed Low way across R16 reversals, host first = %s', async first => {
  const {host,root,pin,get} = packedFixture();
  const runtime = new StripRuntime(pin,host,'low',get);
  const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  const checkHashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
  const readRim = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
  const ledger = runtime.selection;
  const charge = vi.spyOn(ledger,'charge');
  const hostCost = cost(100,200,1);
  try {
    if (first) expect(ledger.charge('near/r16',hostCost)).toBe(true);
    await bridge.prepare();
    const way = bridge.way!;
    const full = way.mesh.geometry.index!.count/3;
    const reserved = terminalTriangles.low + wayTriangles + farApproachTriangles + stationFarAllowance.low + armourCost({tier:'low'}).triangles;
    const calls = charge.mock.calls.filter(([id])=>id==='shared').map(([,value])=>value);
    expect(calls).toEqual([calls[0],{...calls[0],triangles:calls[0].triangles-reserved+full}]);
    const before = ledger.total();
    for (const on of [first,!first,first]) {
      if (on) expect(ledger.charge('near/r16',hostCost)).toBe(true);
      else ledger.release('near/r16');
      way.setR16(on);
      expect(way.mesh.geometry.drawRange.count/3).toBeLessThanOrEqual(full);
      expect(ledger.total().triangles).toBe(before.triangles+(Number(on)-Number(first))*hostCost.triangles);
    }
  } finally {
    charge.mockRestore();
    readRim.mockRestore();
    checkHashes.mockRestore();
    bridge.dispose();
  }
});

it.each([['', 249.7], ['?armour=off', 251], ['?armour=pilot', 251]])(
  'publishes the correct coarse height in the stock fan for query %j', async (search, height) => {
    const land = new Uint8Array(13);
    // Interior vertex of 0/41/31, at world x=2300 and z=-6700.
    new Uint16Array(land.buffer,0,3).set([100*40,251*40,600*40]);
    const {host,root,pin,get,createRadialGradient} = packedFixture(land);
    const runtime = new StripRuntime(pin,host,'low',get);
    const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
    // This fixture has one vertex per tile and no production hashes or southern rim.
    const checkHashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
    const readRim = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
    vi.stubGlobal('__CITY_STRIP_TEST__',true);
    vi.stubGlobal('location',{search});
    try {
      await bridge.prepare();
      expect(createRadialGradient.mock.calls.length>0).toBe(search==='');
      const {mesh,offset} = runtime.atlas!.tiles.get('0/41/31')!;
      expect(mesh.geometry.attributes.position.array[offset*3+1]).toBe(height*40);
      const neighbour = runtime.atlas!.tiles.get('0/42/31')!;
      expect(neighbour.mesh.geometry.attributes.position.array[neighbour.offset*3+1]).toBe(251*40);
    } finally {
      readRim.mockRestore();
      checkHashes.mockRestore();
      bridge.dispose();
    }
  });

it('replays Low atlas paint under a season-paint ticket without capturing RGB', async () => {
  const {host,pin,get,files,url,png,drawImage,getImageData} = packedFixture();
  const rt = new StripRuntime(pin,host,'low',get);
  try {
    await rt.base();
    expect(getImageData).not.toHaveBeenCalled();
    const before = rt.selection.total(), replace = vi.spyOn(rt.selection,'replace');
    const charges: number[] = [];
    get.mockImplementation(async path=>{
      if (path===url) charges.push(rt.selection.total().bytes-before.bytes);
      return new Response(files.get(String(path)));
    });
    rt.setSeason(15);
    await vi.waitFor(()=>expect(drawImage).toHaveBeenCalledTimes(72));
    expect(getImageData).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith('season-paint',cost(2*png.length),cost(0),expect.any(Function),expect.any(AbortSignal));
    expect(charges).toEqual(Array(36).fill(2*png.length));
    expect(rt.selection.total()).toEqual(before);
  } finally { rt.dispose(); }
});

it('pins once per scene and publishes all 36 parents after upload, then detaches them', async () => {
  const { host, pin, get } = fixture();
  const runtime = new StripRuntime(pin, host, 'low', get);
  pin.look.hash = 'b'.repeat(64);
  await runtime.base();
  await runtime.base();
  expect(get).toHaveBeenCalledTimes(38);
  expect(host.root.children[0].children).toHaveLength(36);
  expect(host.upload).toHaveBeenCalledOnce();
  runtime.dispose();
  expect(host.root.children).toHaveLength(0);
  expect(runtime.selection.total()).toEqual(cost(0));
});

it('does not publish a corrupt parent set or a stale pair', async () => {
  const { host, pin, get, files } = fixture();
  files.values().next().value![0] = 1;
  await expect(new StripRuntime(pin, host, 'low', get).base()).rejects.toThrow('digest');
  const wrong = text(JSON.stringify({ release: 'b'.repeat(64) }));
  pin.look = ref(wrong);
  files.set('/strip/v1/'+pin.look.hash+'.json', wrong);
  await expect(new StripRuntime(pin, host, 'low', get).base()).rejects.toThrow('Mismatched');
  expect(host.upload).not.toHaveBeenCalled();
  expect(host.root.children).toHaveLength(0);
});

it('disposes a late renderer result after scene replacement', async () => {
  const { host, pin, get } = fixture();
  const entered = deferred<Group>(), late = deferred<void>();
  host.upload = async g => { entered.resolve(g); await late.promise; };
  const scene = new StripRuntime(pin, host, 'low', get);
  const work = scene.base();
  const staged = await entered.promise;
  const free = vi.spyOn((staged.children[0] as import('three').Mesh).geometry, 'dispose');
  scene.dispose();
  await expect(work).rejects.toThrow();
  expect(scene.selection.total().bytes).toBeGreaterThan(0);
  late.resolve();
  await vi.waitFor(() => expect(free).toHaveBeenCalledOnce());
  expect(scene.selection.total().bytes).toBe(0);
  expect(host.root.children).toHaveLength(0);
});

it('keeps the construction ticket through native cancellation after the body deadline', async () => {
  vi.useFakeTimers();
  const pending = deferred<void>();
  const reader = new Reader(async () => new Response(new ReadableStream({ cancel: () => pending.promise })));
  const s = new Selection('low', 50);
  const request = s.replace('pending', cost(21), cost(5), async signal => {
    await reader.packet(ref(text('a')), signal);
    return stage();
  });
  const timeout = expect(request).rejects.toThrow('deadline');
  await vi.advanceTimersByTimeAsync(51);
  await timeout;
  expect(s.total()).toEqual(cost(21));
  pending.resolve();
  await vi.advanceTimersByTimeAsync(1);
  expect(s.total()).toEqual(cost(0));
});

it('never starts a scene or its Worker under an already cancelled owner', async () => {
  const { host, get, pin } = fixture();
  const scene = new StripRuntime(pin, host, 'low', get, 8000, AbortSignal.abort());
  await expect(scene.layer('east')).rejects.toThrow('Disposed');
  expect(get).not.toHaveBeenCalled();
});

it('withdraws a pending Worker and ignores late replies', async () => {
  const { unpack } = await import('./upload');
  const stop = vi.fn(), send = vi.fn();
  vi.stubGlobal('Worker', class {
    terminate = stop;
    postMessage = send;
  });
  const controller = new AbortController();
  const task = unpack({ kind: 'compact', data: new ArrayBuffer(10), raw: 100 }, controller.signal);
  expect(send).toHaveBeenCalledOnce();
  controller.abort();
  await expect(task).rejects.toThrow();
  expect(stop).toHaveBeenCalledOnce();
});

it('keeps the previous group when a replacement upload fails or is over budget', async () => {
  const s = new Selection('low'), old = stage();
  await s.replace('set', cost(81), cost(70), async () => old);
  await expect(s.replace('set', cost(limits.low.bytes), cost(0), async () => stage())).rejects.toThrow('budget');
  await expect(s.replace('set', cost(30), cost(20), async () => { throw Error('upload failed'); })).rejects.toThrow('upload');
  expect(s.total()).toEqual(cost(70));
  expect(old.dispose).not.toHaveBeenCalled();
  const next = stage();
  await s.replace('set', cost(30), cost(20), async () => next);
  expect(next.attach.mock.invocationCallOrder[0]).toBeLessThan(old.dispose.mock.invocationCallOrder[0]);
  expect(s.total()).toEqual(cost(20));
});

it.each(['5/1/1','6/0/0'])('charges both upper draws and both index streams for %s',async id=>{
  const {pin,files,host,get}=fixture();
  const payload=new Uint8Array(8);
  const packet={...ref(payload),raw:120,ext:'bin'};
  files.set('/strip/v1/'+packet.hash+'.bin',payload);
  const look=JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.look.hash+'.json')));
  look.upper[id]=packet;
  const data=text(JSON.stringify(look));
  pin.look=ref(data);
  files.set('/strip/v1/'+pin.look.hash+'.json',data);
  vi.stubGlobal('Worker',class {
    onmessage?: (e:unknown)=>void;
    postMessage(){ this.onmessage?.({data:{kind:'upper',idx:new Uint32Array(6),indices:new Uint32Array(9)}}); }
    terminate(){}
  });
  const rt=new StripRuntime(pin,host,'low',get);
  await rt.rows();
  const baseline=rt.selection.total();
  rt.selection.charge('host',cost(0,0,219));
  await expect(rt.layer(id)).rejects.toThrow('draws');
  rt.selection.charge('host',cost(0,limits.low.triangles,0));
  await expect(rt.layer(id)).rejects.toThrow('triangles');
  rt.selection.release('host');
  await rt.layer(id);
  expect(rt.selection.total()).toEqual(cost(baseline.bytes+240,5,2));
  rt.dispose();
});

it.each(['low','high'] as const)('publishes sharp ground across the western join on %s',async tier=>{
  const {host,pin,get}=fixture(true);
  host.paint=()=>({material:host.masses,release(){}});
  const size=tier==='low'?800:1152;
  vi.stubGlobal('createImageBitmap',async()=>({width:size,height:size,close(){}}));
  const rt=new StripRuntime(pin,host,tier,get);
  try {
    await rt.base();
    for (const x of [-900,0,1000,2000]) for (const z of [-6520,-6700,-6801,-6700,-6501]) {
      await rt.select(x,z,false);
      expect(rt.detail?.children.length).toBeGreaterThan(0);
    }
  } finally { rt.dispose(); }
});

it('draws a wall top near only, in its own square\'s ground paint, and charges for it', async () => {
  const {host,pin,get,files,store,put} = fixture(true);
  host.paint = () => ({material:new MeshBasicMaterial(),release(){}});
  vi.stubGlobal('createImageBitmap',async()=>({width:800,height:800,close(){}}));
  const plain = new StripRuntime(pin,host,'low',get);
  await plain.base();
  await plain.select(1800,-7300,false);
  const before = plain.selection.total();
  plain.dispose();
  const data = new Uint8Array(40);
  new Uint16Array(data.buffer,0,9).set([400,11200,800, 400,11240,1200, 800,11200,800]);
  new Uint16Array(data.buffer,20,6).set([1,1,1,2,2,1]);
  new Int8Array(data.buffer,32,8).set([0,127,0,0,127,0,0,127]);
  const packet = new Uint8Array(41);
  packet.set(data);
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const row = strip.rows.find((r: {key: string}) => r.key === '0/40/31');
  row.bank = {...store(packet),layout:{p:['Uint16Array',0,9],uv:['Uint16Array',20,6],n:['Int8Array',32,9]}};
  pin.strip = put(strip);
  const rt = new StripRuntime(pin,host,'low',get);
  try {
    await rt.base();
    const base = rt.selection.total();
    await rt.select(1800,-7300,false);
    const tops: Mesh[] = [];
    rt.detail!.traverse((o: Object3D) => { if (o.name.startsWith('bank/')) tops.push(o as Mesh); });
    expect(tops.map(o => o.name)).toEqual(['bank/'+row.key]);
    const ground = tops[0].parent!.children.find(o => o !== tops[0] && (o as Mesh).material === tops[0].material);
    expect(ground).toBeDefined();
    expect([...tops[0].geometry.index!.array]).toEqual([0,1,2]);
    const total = rt.selection.total();
    expect(total.draws).toBe(before.draws+1);
    expect(total.triangles).toBe(before.triangles+1);
    expect(total.bytes).toBeGreaterThan(before.bytes);
    rt.selection.release('children');
    expect(rt.selection.total()).toEqual(base);
  } finally { rt.dispose(); }
});

it('publishes rail height with the sharp group and invalidates old handles on replacement or release', async () => {
  const {host,pin,get,files} = fixture(true);
  host.paint = () => ({material:host.masses,release(){}});
  vi.stubGlobal('createImageBitmap',async()=>({width:800,height:800,close(){}}));
  const rt = new StripRuntime(pin,host,'low',get);
  await rt.base();
  const base = rt.selection.total();
  expect(rt.railAreas.size).toBe(0);
  await rt.select(1800,-7300,false);
  const prior = rt.railAreas;
  const old = prior.get('0/40/31')!;
  expect(old.groundAt(1400,-7300)).toBeCloseTo(1.2);
  const held = rt.selection.total();
  const terrain = [...files.values()].find(file => file.byteLength === 161 * 161 * 13)!;
  terrain[0] ^= 1;
  await expect(rt.select(1800,-7300,false)).rejects.toThrow('digest');
  terrain[0] ^= 1;
  expect(rt.railAreas.get(old.key)).toBe(old);
  expect(rt.selection.total()).toEqual(held);
  const upload = deferred<void>(), entered = deferred<void>();
  host.upload = async () => { entered.resolve(); await upload.promise; };
  const owner = new AbortController();
  const next = rt.select(1800,-7600,false,owner.signal);
  await entered.promise;
  expect(rt.railAreas).toBe(prior);
  expect(rt.selection.total().bytes).toBeGreaterThan(held.bytes);
  owner.abort();
  await expect(next).rejects.toThrow();
  expect(rt.selection.total().bytes).toBeGreaterThan(held.bytes);
  upload.resolve();
  await vi.waitFor(()=>expect(rt.selection.total()).toEqual(held));
  expect(rt.railAreas.get(old.key)).toBe(old);
  await rt.select(1800,-7300,false);
  expect(rt.railAreas.get(old.key)).not.toBe(old);
  expect(prior.size).toBe(0);
  expect(old.groundAt(1400,-7300)).toBeNull();
  const current = rt.railAreas.get(old.key)!;
  expect(current.groundAt(1400,-7300)).toBeCloseTo(1.2);
  expect(rt.selection.total()).toEqual(held);
  rt.selection.release('children');
  expect(rt.railAreas.size).toBe(0);
  expect(current.groundAt(1400,-7300)).toBeNull();
  expect(rt.selection.total()).toEqual(base);
  await rt.select(1800,-7300,false);
  const reloaded = rt.railAreas.get(old.key)!;
  expect(reloaded.groundAt(1400,-7300)).toBeCloseTo(1.2);
  rt.dispose();
  expect(reloaded.groundAt(1400,-7300)).toBeNull();
  expect(rt.railAreas.size).toBe(0);
});

it('charges pending paint before reopening row admission and retries refused late paint', async () => {
  const { host, pin, get, files } = fixture();
  const store = (bytes: Uint8Array<ArrayBuffer>) => {
    const r = ref(bytes);
    files.set('/strip/v1/'+r.hash+'.json', bytes);
    return r;
  };
  const read = (r: Ref) => JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+r.hash+'.json')));
  const source = Uint8Array.from(encodePlaceholder([]));
  const paint = store(text('{"row":{}}'));
  const look = read(pin.look), strip = read(pin.strip);
  for (const row of strip.rows) row.y = 0;
  look.parents = { east: { decoded: 0, triangles: 0 } };
  Object.assign(look.coverage, { separateBytes: 0, triangles: 0, separateDraws: 0 });
  for (const key of ['board','east','south']) {
    look.coverage.backing[key] = ref(source);
    look.coverage.styles[key] = paint;
  }
  pin.look = store(text(JSON.stringify(look)));
  pin.strip = store(text(JSON.stringify(strip)));
  const rt = new StripRuntime(pin, host, 'low', get);
  const bridge = new Bridge(rt, new Group(), [], strip.mask, { value: 0 }, vi.fn());
  const failed = bridge.paintFailed = vi.fn();
  const room = vi.fn(async () => {});
  let atResume = 0;
  bridge.driver = { makeRoom: room, finishOpening() { atResume = rt.selection.total().bytes; } } as unknown as NonNullable<Bridge['driver']>;
  await bridge.decode(placeholderFile,source.buffer);
  // Simulate an attached but incomplete atlas. The exterior stays
  // intact and the same bridge can retry without a stale base ticket.
  rt.atlas = { tiles: new Map() } as NonNullable<StripRuntime['atlas']>;
  await expect(bridge.prepare()).rejects.toThrow('Incomplete strip rim');
  expect(bridge.ready).toBe(false);
  expect(bridge.rim).toBeUndefined();
  expect(rt.backing).toBeUndefined();
  expect(rt.selection.total()).toEqual(cost(0));
  rt.atlas = undefined;
  await bridge.prepare();
  const base = 36 * 26 * 2;
  const far = sum(stripLandmarks('low').map(l => l.farCost));
  const held = sharedCost(look,'low').bytes + far.bytes + base + (pin.look.bytes+pin.strip.bytes)*4;
  expect(room).toHaveBeenCalledWith(cost(sharedCost(look,'low').bytes+far.bytes+base+36*26+3*8*paint.bytes,
    150024+456+815+lowRailTriangles+36+far.triangles,42+36+far.draws),expect.any(AbortSignal));
  expect(atResume).toBe(held + paint.bytes*8);
  await vi.waitFor(()=>expect(rt.selection.total().bytes).toBe(held+paint.bytes));
  expect(rt.selection.charge('near',cost(limits.low.bytes-rt.selection.total().bytes))).toBe(true);
  await bridge.decode(eastPlaceholderFile,source.buffer);
  await vi.waitFor(()=>expect(failed).toHaveBeenCalledOnce());
  rt.selection.release('near');
  bridge.retryPaint();
  await vi.waitFor(()=>expect(rt.selection.total().bytes).toBe(held+paint.bytes*2));
  const calls = get.mock.calls.length;
  bridge.retryPaint();
  expect(get).toHaveBeenCalledTimes(calls);
  expect(failed).toHaveBeenCalledOnce();
  bridge.dispose();
  expect(rt.selection.total()).toEqual(cost(0));
});

it('rejects a pre-season pin before fetch and a rolled-back index under a new pin', async () => {
  const { pin, get, files } = fixture();
  const reader = new Reader(get);
  await expect(reader.open({...pin, schema:1} as unknown as Pin,signal())).rejects.toThrow('Unsupported');
  expect(get).not.toHaveBeenCalled();
  const original = files.get('/strip/v1/'+pin.strip.hash+'.json')!;
  const index = JSON.parse(new TextDecoder().decode(original));
  const legacy = text(JSON.stringify({...index,schema:1}));
  const strip = ref(legacy);
  files.set('/strip/v1/'+strip.hash+'.json',legacy);
  await expect(reader.open({...pin,strip},signal())).rejects.toThrow('Mismatched');
  await expect(reader.open(pin,signal())).resolves.toHaveProperty('strip.schema',2);
});

it('refuses a crown tail cut short or extending into a neighbouring packet', async () => {
  const { pin, get, files } = fixture();
  const index = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  index.rows[0].crowns = 1;
  for (const bytes of [6,8]) {
    index.overview.bytes = bytes;
    const body = text(JSON.stringify(index)), strip = ref(body);
    files.set('/strip/v1/'+strip.hash+'.json',body);
    await expect(new Reader(get).open({...pin,strip},signal())).rejects.toThrow('Invalid overview crowns');
  }
});

// Two squares of far road on the packed fixture. Four points, so every array has a known size.
function roadFixture(tier: 'low' | 'high' = 'low') {
  const f = packedFixture();
  const { pin, files, host, put } = f;
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const vertices = 4, runs = ['0/41/27','0/41/28'].map(key => ({ key, near: 6, far: 3 }));
  const packet = new Uint8Array(18*vertices+2*18);
  new Uint16Array(packet.buffer,18*vertices).set([0,1,2,1,2,3,0,1,3, 0,1,2,1,2,3,0,1,3]);
  strip.road = { ...ref(packet), ext: 'bin', vertices, runs };
  const url = '/strip/v1/'+strip.road.hash+'.bin';
  files.set(url,packet);
  pin.strip = put(strip);
  let answer: (init?: RequestInit) => Response = () => new Response(files.get(url));
  const get = vi.fn(async (at: RequestInfo | URL, init?: RequestInit) => String(at) === url ? answer(init) : new Response(files.get(String(at))));
  const rt = new StripRuntime(pin,host,tier,get), canvas = new EventTarget();
  const arrays = () => Object.values(rt.atlas!.road!.mesh.geometry.attributes) as import('three').BufferAttribute[];
  return { rt, canvas, arrays, lose: () => canvas.dispatchEvent(new Event('webglcontextlost')),
    answer: (next: typeof answer) => { answer = next; }, packet,
    asked: () => get.mock.calls.filter(([at]) => String(at) === url).length,
    upload: (n = 5) => { for (const a of arrays().slice(0,n)) a.onUploadCallback(); } };
}
// While the packet arrives, a chunk as long as the packet can stand beside the buffer it is copied to.
const roadKept = 24*4, roadPacket = 18*4+2*18, roadTicket = roadPacket+6*4, roadPeak = 2*roadPacket+6*4;

it('covers the plain deck while High owns the outer square and restores it on release', async () => {
  const {pin,files,host,get,put,store} = packedFixture(undefined,true);
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const key = '0/40/31';
  const outer = store(new Uint8Array(3));
  for (const row of strip.rows) {
    row.paint[512] = outer;
    if (row.key === key) row.outer = {mesh:row.fallback,paint:outer};
  }
  const packet = new Uint8Array(18*3+2*6);
  new Uint16Array(packet.buffer,18*3).set([0,1,2,0,1,2]);
  strip.road = {...ref(packet),ext:'bin',vertices:3,runs:[{key,near:3,far:3,plain:3}]};
  files.set('/strip/v1/'+strip.road.hash+'.bin',packet);
  pin.strip = put(strip);
  const rt = new StripRuntime(pin,host,'high',get);
  try {
    await rt.base();
    const count = () => rt.atlas!.road!.mesh.geometry.drawRange.count;
    expect(count()).toBe(3);
    host.paint = () => ({material:host.masses,release(){}});
    vi.stubGlobal('createImageBitmap',async (png: Blob) => {
      const size = png.size === 3 ? 512 : 1152;
      return {width:size,height:size,close(){}};
    });
    // North of the boundary, the two northern squares are closest.
    await rt.select(2200,-7400,false);
    expect(rt.detail!.getObjectByName('masses/'+key)).toBeDefined();
    expect(count()).toBe(0);
    rt.selection.release('children');
    expect(count()).toBe(3);
  } finally { rt.dispose(); }
});

it('keeps the far road\'s whole charge until its fifth array is uploaded, then gives back only those bytes', async () => {
  const { rt, arrays, upload } = roadFixture();
  try {
    await rt.base();
    const full = rt.selection.total(), road = rt.atlas!.road!;
    expect(road.mesh.frustumCulled).toBe(false);
    upload(4);
    expect(rt.selection.total()).toEqual(full);
    arrays()[4].onUploadCallback();
    expect(rt.selection.total()).toEqual({ ...full, bytes: full.bytes-roadKept });
    expect(road.mesh.frustumCulled).toBe(true);
    upload();
    expect(rt.selection.total()).toEqual({ ...full, bytes: full.bytes-roadKept });
  } finally { rt.dispose(); }
});

it('asks for nothing when the context is lost before the road was uploaded', async () => {
  const { rt, canvas, lose, asked, arrays } = roadFixture();
  try {
    await rt.base();
    rt.watchContext(canvas);
    const full = rt.selection.total();
    lose();
    await Promise.resolve();
    expect(rt.atlas!.road!.mesh.visible).toBe(true);
    expect(arrays().every(a => a.array.byteLength)).toBe(true);
    expect(asked()).toBe(1);
    expect(rt.selection.total()).toEqual(full);
  } finally { rt.dispose(); }
});

it('takes the road again under one ticket, held through its upload, however often the context is lost', async () => {
  const { rt, canvas, lose, asked, answer, upload, packet } = roadFixture();
  try {
    await rt.base();
    rt.watchContext(canvas);
    upload();
    const rest = rt.selection.total(), road = rt.atlas!.road!, held = deferred<void>();
    answer(() => new Response(new ReadableStream({ async pull(c) { await held.promise; c.enqueue(packet.slice()); c.close(); } })));
    lose();
    await vi.waitFor(() => expect(asked()).toBe(2));
    expect(road.mesh.visible).toBe(false);
    expect(rt.selection.total()).toEqual({ ...rest, bytes: rest.bytes+roadPeak });
    lose();
    lose();
    held.resolve();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(asked()).toBe(2);
    upload(4);
    expect(rt.selection.total()).toEqual({ ...rest, bytes: rest.bytes+roadTicket });
    upload();
    expect(rt.selection.total()).toEqual(rest);
    // And once more from the start.
    answer(() => new Response(packet.slice()));
    lose();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(asked()).toBe(3);
    upload();
    expect(rt.selection.total()).toEqual(rest);
  } finally { rt.dispose(); }
});

it('makes room for the road before it asks for the packet, and asks for the dropped detail once it is uploaded', async () => {
  const { rt, canvas, lose, asked, upload } = roadFixture();
  const room = vi.fn(), done = vi.fn();
  try {
    await rt.base();
    upload();
    rt.watchContext(canvas,{ room, done });
    const rest = rt.selection.total(), road = rt.atlas!.road!;
    expect(rt.selection.charge('host',cost(limits.low.bytes-rest.bytes-roadPeak+1))).toBe(true);
    lose();
    await vi.waitFor(() => expect(room.mock.calls.length).toBeGreaterThan(1));
    expect(asked()).toBe(1);
    expect(road.mesh.visible).toBe(false);
    rt.selection.release('host');
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(asked()).toBe(2);
    expect(done).not.toHaveBeenCalled();
    upload();
    expect(done).toHaveBeenCalledOnce();
    expect(rt.selection.total()).toEqual(rest);
  } finally { rt.dispose(); }
});

it('tries a failed road packet again past the cache, and stops when its release is gone', async () => {
  const { rt, canvas, lose, asked, answer, upload, packet } = roadFixture();
  try {
    await rt.base();
    upload();
    rt.watchContext(canvas);
    const rest = rt.selection.total(), road = rt.atlas!.road!;
    vi.useFakeTimers();
    // The browser's cache holds a bad answer. Only a request that goes past it gets the packet.
    answer(init => init?.cache === 'reload' ? new Response(packet.slice()) : new Response('',{ status: 503 }));
    lose();
    await vi.advanceTimersByTimeAsync(4900);
    expect(asked()).toBe(2);
    expect(rt.selection.total()).toEqual(rest);        // waiting costs nothing
    await vi.advanceTimersByTimeAsync(200);
    vi.useRealTimers();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(asked()).toBe(3);
  } finally { vi.useRealTimers(); rt.dispose(); }
  const gone = roadFixture();
  try {
    await gone.rt.base();
    gone.upload();
    gone.rt.watchContext(gone.canvas);
    const rest = gone.rt.selection.total();
    vi.useFakeTimers();
    gone.answer(() => new Response('',{ status: 404 }));
    gone.lose();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(gone.asked()).toBe(2);
    expect(gone.rt.selection.total()).toEqual(rest);
    expect(gone.rt.atlas!.road!.mesh.visible).toBe(false);
  } finally { vi.useRealTimers(); gone.rt.dispose(); }
});

it.each(['low','high'] as const)('restores the very packet the road was built from on %s, whatever the index offers', async tier => {
  const { rt, canvas, lose, asked, upload } = roadFixture(tier);
  try {
    await rt.base();
    rt.watchContext(canvas);
    upload();
    const rest = rt.selection.total(), road = rt.atlas!.road!;
    // The other tier's road: another file, and longer.
    const { strip } = await (rt as unknown as { pair: Promise<{ strip: { road: object } }> }).pair;
    strip.road = { ...road.spec, hash: 'b'.repeat(64), vertices: 6, bytes: road.spec.bytes+36 };
    lose();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(asked()).toBe(2);
    upload();
    expect(rt.selection.total()).toEqual(rest);
  } finally { rt.dispose(); }
});

it('drops the near squares through the bridge when the road needs their room, and asks for them again', async () => {
  const { rt, canvas, lose, asked, upload } = roadFixture();
  const bridge = new Bridge(rt,new Group(),[],[-1000,-11300,3500,-6500],{ value: 0 },() => {});
  try {
    await rt.base();
    upload();
    const rest = rt.selection.total(), road = rt.atlas!.road!;
    const select = vi.spyOn(rt,'select').mockResolvedValue(undefined);
    bridge.move(2197,-10498,false);
    await vi.waitFor(() => expect(select).toHaveBeenCalledOnce());
    // They leave one byte less than the restore needs.
    const near = cost(limits.low.bytes-rest.bytes-roadPeak+1), detail = stage();
    await rt.selection.replace('children',near,near,async () => detail);
    bridge.watchContext(canvas);
    lose();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(detail.dispose).toHaveBeenCalledOnce();
    expect(asked()).toBe(2);
    expect(select).toHaveBeenCalledOnce();
    upload();
    await vi.waitFor(() => expect(select).toHaveBeenCalledTimes(2));
    expect(select.mock.calls[1].slice(0,3)).toEqual([2197,-10498,false]);
    expect(rt.selection.total()).toEqual(rest);
  } finally { bridge.dispose(); }
});

it('asks again for near squares that were refused while the road held their room, and leaves a running load alone', async () => {
  const { rt, canvas, lose, answer, upload, packet } = roadFixture();
  const bridge = new Bridge(rt,new Group(),[],[-1000,-11300,3500,-6500],{ value: 0 },() => {});
  try {
    await rt.base();
    upload();
    const road = rt.atlas!.road!, ledger = rt.selection;
    // The squares fit beside the road's ticket by themselves, and not while it is held.
    const select = vi.spyOn(rt,'select').mockImplementation(async () => { if (ledger.charged('road-restore')) throw Error('Strip budget exceeded'); });
    bridge.watchContext(canvas);
    vi.useFakeTimers();
    answer(() => new Response(new ReadableStream({ pull(c) { return new Promise(resolve => setTimeout(() => { c.enqueue(packet.slice()); c.close(); resolve(); },6000)); } })));
    lose();
    bridge.move(2197,-10498,false);
    await vi.advanceTimersByTimeAsync(5900);
    expect(select).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(200);
    vi.useRealTimers();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    expect(select).toHaveBeenCalledTimes(4);
    upload();
    await vi.waitFor(() => expect(select).toHaveBeenCalledTimes(5));
    expect(select.mock.calls[4].slice(0,3)).toEqual([2197,-10498,false]);
    // A second loss while a load is under way: the road's end does not start that load over.
    select.mockImplementation(() => new Promise(() => {}));
    answer(() => new Response(packet.slice()));
    bridge.move(2197,-9698,false);
    expect(select).toHaveBeenCalledTimes(6);
    lose();
    await vi.waitFor(() => expect(road.mesh.visible).toBe(true));
    upload();
    await Promise.resolve();
    expect(ledger.charged('road-restore')).toBe(false);
    expect(select).toHaveBeenCalledTimes(6);
  } finally { vi.useRealTimers(); bridge.dispose(); }
});

it('gives the near squares their room back between failed tries, and tries less often while the server is down', async () => {
  const { rt, canvas, lose, asked, answer, upload } = roadFixture();
  const done = vi.fn();
  try {
    await rt.base();
    upload();
    rt.watchContext(canvas,{ done });
    const rest = rt.selection.total();
    vi.useFakeTimers();
    answer(() => new Response('',{ status: 503 }));
    lose();
    // Waits of 5, 10, 20, 40 and then 60 seconds. Look one second into each.
    let tries = 0;
    for (const seconds of [1,5,10,20,40,60,60]) {
      await vi.advanceTimersByTimeAsync(seconds*1000);
      tries++;
      expect(asked()).toBe(1+tries);
      expect(done).toHaveBeenCalledTimes(tries);
      expect(rt.selection.total()).toEqual(rest);
    }
  } finally { vi.useRealTimers(); rt.dispose(); }
});

it('restores Lenox through denial, a replacement way index and a Low reclaim', async () => {
  const {host,root,pin,get} = packedFixture();
  const runtime = new StripRuntime(pin,host,'low',get);
  const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:1},()=>{});
  const hashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
  const rimRead = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
  const ledger = runtime.selection;
  const camera = {x:3143,y:140,z:-10205};
  const areas = vi.spyOn(runtime,'railAreas','get');
  try {
    await bridge.prepare();
    const way = bridge.way!;
    const {first,count} = way.stations.find(s=>s.id==='lenox')!;
    const indices = () => Array.from(way.mesh.geometry.index!.array.slice(first,first+count));
    const initial = indices();
    bridge.stationDetail(camera);
    expect(ledger.charged('station:lenox')).toBe(false);
    areas.mockReturnValue(new Map([['0/42/27',{key:'0/42/27',bounds:{minX:3000,maxX:3500,minZ:-10500,maxZ:-9700},groundAt:()=>-60,roadHeight:()=>null}]]));
    expect(ledger.charge('busy',cost(limits.low.bytes-ledger.total().bytes))).toBe(true);
    bridge.stationDetail(camera);
    expect(indices()).toEqual(initial);
    ledger.release('busy');
    bridge.stationDetail(camera);
    expect(ledger.charged('station:lenox')).toBe(true);
    expect(new Set(indices()).size).toBe(1);
    way.approachDetail(8,1,()=>-60);
    bridge.stationDetail(camera);
    expect(ledger.charged('near/buckhead-track')).toBe(true);
    expect(new Set(indices()).size).toBe(1);
    // Drop station readiness without replacing the active track index.
    // A stale swap target would restore the hidden base buffer only.
    bridge.stationDetail();
    expect(ledger.charged('near/buckhead-track')).toBe(true);
    expect(indices()).toEqual(initial);
    expect(root.getObjectByName('Station lenox')).toBeUndefined();
    bridge.stationDetail(camera);
    expect(new Set(indices()).size).toBe(1);
    bridge.reclaim();
    expect(indices()).toEqual(initial);
    expect(ledger.charged('station:lenox')).toBe(false);
    expect(root.getObjectByName('Station lenox')).toBeUndefined();
  } finally {
    areas.mockRestore();
    hashes.mockRestore();
    rimRead.mockRestore();
    bridge.dispose();
  }
});

it('passes Low pier approvals from the packed atlas callback into the Gold deck', async () => {
  const {host,root,pin,get} = packedFixture();
  const runtime = new StripRuntime(pin,host,'low',get);
  const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  const hashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
  const rimRead = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
  // This fixture has no road packet. The pinned test checks the actual
  // footprints. Here give the packed callback every approval.
  const approval = vi.spyOn(clearance,'goldClearanceSteps').mockImplementation(function* () { return 0xfffff; });
  try {
    await bridge.prepare();
    expect(approval).toHaveBeenCalledTimes(1);
    const way = bridge.way!;
    const far = way.mesh.geometry.index!.count;
    const ground = () => -100;
    let expected = 0;
    drawApproach({quad(){expected+=6;}},'low',8,ground,0xfffff);
    way.approachDetail(8,1,ground);
    expect(way.mesh.geometry.index!.count-far).toBe(expected-3*farApproachTriangles);
  } finally {
    approval.mockRestore();
    hashes.mockRestore();
    rimRead.mockRestore();
    bridge.dispose();
  }
});

it.each(['progress', 'stall', 'drop', 'dispose', 'early Follow'] as const)('packed opening with a slow overview: %s', async mode => {
  const {host,pin,files,get} = packedFixture();
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const path = '/strip/v1/'+strip.overview.hash+'.json';
  const bytes = files.get(path)!;
  const cancel = vi.fn();
  let body!: ReadableStreamDefaultController<Uint8Array>;
  const started = deferred<void>();
  const runtime = new StripRuntime(pin,host,'low',async url => {
    if (String(url) !== path || body) return get(url);
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) { body = controller; started.resolve(); }, cancel,
    }));
  });
  await runtime.rows();
  vi.useFakeTimers();
  const note = vi.fn(), hold = new FollowHold();
  const hostBase = { mask:strip.mask, get ready() { return !!runtime.backing; },
    prepare: vi.fn(()=>runtime.base()) };
  const gate = new StripOpening(hostBase,note,vi.fn());
  const train = (z:number,t:number) => gate.holdTrain({ id:'gold',x:900,z,heading:0 }, {x:490,z:-3025},
    {active:true,ready:true,unavailable:false,bounds:{minX:-1000,maxX:1800,minZ:-6500,maxZ:-5700}}, hold,t,t);
  const early = mode==='early Follow';
  if (early) {
    gate.reveal();
    expect(train(-3900,0)).toBe(false);
    expect(hostBase.prepare).not.toHaveBeenCalled();
    expect(train(-3925,1000)).toBe(false);
    expect(hostBase.prepare).toHaveBeenCalledOnce();
  }
  const work = early ? gate.start() : runtime.base().then(()=>null, error=>error);
  await started.promise;
  const peak = runtime.selection.total().bytes;
  expect(peak).toBeLessThanOrEqual(limits.low.bytes);
  body.enqueue(bytes.subarray(0,1));
  await vi.advanceTimersByTimeAsync(6000);
  body.enqueue(bytes.subarray(1,2));
  await vi.advanceTimersByTimeAsync(6000);
  expect(runtime.selection.total().bytes).toBe(peak);
  expect(cancel).not.toHaveBeenCalled();
  if (mode==='progress' || early) {
    if (early) {
      // The cab reaches the seam after the old deadline, while the same
      // overview is still arriving. Failed openings would refuse this hold.
      expect(train(-6501,13000)).toBe(true);
      expect(note).not.toHaveBeenCalled();
    }
    body.enqueue(bytes.subarray(2));
    body.close();
    expect(await work).toBe(early ? true : null);
    if (early) {
      expect(train(-6502,13100)).toBe(false);
      expect(hostBase.prepare).toHaveBeenCalledOnce();
      expect(note).not.toHaveBeenCalled();
    }
  } else if (mode==='dispose') {
    runtime.dispose();
    expect(await work).toMatchObject({name:'AbortError'});
    expect(cancel).toHaveBeenCalledOnce();
    expect(runtime.backing).toBeUndefined();
    return;
  } else {
    if (mode==='stall') {
      body.enqueue(new Uint8Array());
      await vi.advanceTimersByTimeAsync(2001);
      expect(cancel).toHaveBeenCalledOnce();
    } else body.error(Error('offline'));
    expect(await work).toMatchObject(mode==='stall' ? {name:'TimeoutError'} : {message:'offline'});
    expect(runtime.backing).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await runtime.base();
  }
  expect(runtime.backing).toBeDefined();
  runtime.dispose();
});

it.each(['low','high'] as const)('charges only the guaranteed fallback tree saving on %s',async tier=>{
  const {host,pin,get,files,put,store}=packedFixture();
  const strip=JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const bundle=files.get('/strip/v1/'+strip.overview.hash+'.json')!;
  const tree=new Uint8Array(16+39*2);
  const skyline={...ref(tree),layout:{...strip.rows[0].fallback.layout,idx:['Uint16Array',16,39]}};
  const {crownOffset,offsets}=strip.overview;
  strip.overview={...store(new Uint8Array([...bundle.slice(0,crownOffset),...tree,...bundle.slice(crownOffset)])),
    crownOffset:crownOffset+tree.length,offsets:{...offsets,[skyline.hash]:crownOffset}};
  for (const i of [0,30]) Object.assign(strip.rows[i],{skyline,cornerTrees:[[0,0,1]]});
  pin.strip=put(strip);
  const rt=new StripRuntime(pin,host,tier,get);
  try {
    await rt.base();
    // 36 terrain triangles. Two trees 4 km apart cannot share Low's window.
    expect(rt.selection.total().triangles).toBe(36+(tier==='low'?13:26));
  } finally { rt.dispose(); }
});

it.each(['low','high'] as const)('gates the %s Lenox hood on the protected NS bake marker', async tier => {
  let base=0;
  for (const nsFreight of [undefined,'lenox-v1']) {
    const {host,root,pin,get,files,put}=packedFixture();
    const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
    pin.strip = put({...strip,nsFreight});
    const runtime = new StripRuntime(pin,host,tier,get);
    const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
    const hashes = vi.spyOn(northTrack,'checkRailTerrain').mockImplementation(()=>{});
    const rimRead = vi.spyOn(rim,'readRim').mockReturnValue(()=>undefined);
    // The fake terrain has only one triangle per square.
    const height = vi.spyOn(StreetHeight.prototype,'at').mockReturnValue(-90);
    const charge = vi.spyOn(runtime.selection,'charge');
    try {
      await bridge.prepare();
      const way=bridge.way!;
      expect(way.ribbon).toBe(tier==='low' && !!nsFreight);
      const triangles=way.mesh.geometry.index!.count/3;
      if (!nsFreight) base=triangles;
      else expect(triangles-base).toBe(tier==='low' ? 396 : 42);
      if (tier==='high') continue;
      const calls=charge.mock.calls.filter(([id])=>id==='shared').map(([,value])=>value);
      const reserved=terminalTriangles.low+wayTriangles+farApproachTriangles+stationFarAllowance.low+
        armourCost({tier:'low'}).triangles+(nsFreight?396:0);
      expect(calls[1].triangles).toBe(calls[0].triangles-reserved+way.mesh.geometry.index!.count/3);
    } finally {
      height.mockRestore();
      charge.mockRestore();
      hashes.mockRestore();
      rimRead.mockRestore();
      bridge.dispose();
    }
  }
});

it('publishes a packed base even when local upload alone takes longer than 8 s', async () => {
  const {pin,host,get} = packedFixture();
  const entered = deferred<void>(), finish = deferred<void>();
  host.upload = async () => { entered.resolve(); await finish.promise; };
  const rt = new StripRuntime(pin,host,'low',get);
  await rt.rows();
  vi.useFakeTimers();
  const work = rt.base().catch(error => error);
  await entered.promise;
  await vi.advanceTimersByTimeAsync(12000);
  finish.resolve();
  expect(await work).toBeUndefined();
  expect(rt.backing).toBeDefined();
  rt.dispose();
});

it.each(['indices','strip-base'])('ends stalled %s at 8 s and allows a slow manual Retry after drain', async id => {
  const {pin,host,get,files} = fixture();
  const strip = JSON.parse(new TextDecoder().decode(files.get('/strip/v1/'+pin.strip.hash+'.json')));
  const url = '/strip/v1/'+(id==='indices' ? pin.strip : strip.rows[0].fallback).hash+'.json';
  const started = deferred<void>(), drain = deferred<void>();
  const uploading = deferred<void>(), finish = deferred<void>();
  host.upload = async () => { uploading.resolve(); await finish.promise; };
  const cancel = vi.fn(()=>drain.promise);
  let first = true;
  const rt = new StripRuntime(pin,host,'low',async path => {
    if (String(path)!==url || !first) return get(path);
    first = false;
    return new Response(new ReadableStream({ start() { started.resolve(); }, cancel }));
  },8000,undefined,true);
  const bridge = new Bridge(rt,new Group(),[],strip.mask,{value:0},vi.fn());
  const prepare = vi.spyOn(bridge,'prepare');
  const note = vi.fn(), publish = vi.fn(), frame = vi.fn();
  const gate = new StripOpening(bridge,note,publish);
  vi.useFakeTimers();
  try {
    if (id==='indices') gate.waitForBoard(frame);
    else gate.visit(2138,-10586);
    const work = gate.start();
    await started.promise;
    await vi.advanceTimersByTimeAsync(7999);
    expect(cancel).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(cancel).toHaveBeenCalledOnce();
    expect(rt.selection.total().bytes).toBeGreaterThan(0);
    expect(prepare).toHaveBeenCalledOnce();
    expect(await work).toBe(false);
    expect(note).toHaveBeenCalledWith(expect.stringContaining('couldn’t load'));
    expect(publish).not.toHaveBeenCalled();
    drain.resolve();
    // The sibling look index is verified by native WebCrypto, which the fake clock does not drive: wait for it to settle.
    await vi.waitFor(() => expect(rt.selection.total()).toEqual(cost(0)), { timeout: 5000 });
    const retry = gate.retry();
    await uploading.promise;
    await vi.advanceTimersByTimeAsync(9000);
    finish.resolve();
    expect(await retry).toBe(true);
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(publish).toHaveBeenCalledOnce();
    expect(frame).toHaveBeenCalledTimes(id==='indices' ? 2 : 0);
    expect(note).toHaveBeenCalledOnce();
    expect(host.root.children).toHaveLength(1);
  } finally { drain.resolve(); bridge.dispose(); }
  expect(rt.selection.total()).toEqual(cost(0));
});
