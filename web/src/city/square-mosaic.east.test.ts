/**
 * The east strip's loading rules in SquareMosaic (?east=1). addSection is a stand-in that mounts at
 * once, so no data or geometry is involved.
 */
import { expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera } from 'three';
import { StripOpening } from './tiles/opening';
import { Driver } from './tiles/driver';
import { cost, limits, Selection } from './tiles/selection';
import { CITY_EAST_AREAS, inCityArea } from '../core/carry';
import { bounds, eastRows, neighbors, type Area, type Board, type Section, type TrafficArea } from '../square-board/sections';
import { cameraChain, SquareMosaic } from './square-mosaic';
import { eastRowsOn } from './stream/mode';

const asked: Section[] = [];
const pacing = new Map<Section, { backfill?: boolean; openingIdle?: () => boolean }>();
vi.mock('../square-board/sections', async importOriginal => {
  const actual = await importOriginal<typeof import('../square-board/sections')>();
  return {
    ...actual,
    addSection: async (section: Section, mounted: Map<Board, Area>, _q: unknown, _s: unknown, options?: { backfill?: boolean; openingIdle?: () => boolean; turn?: () => Promise<unknown>; ready?: (built: Map<Board,Area>) => unknown }) => {
      await options?.turn?.();
      asked.push(section);
      pacing.set(section, { backfill: options?.backfill, openingIdle: options?.openingIdle });
      const ids: Board[] = section === 'north' || section === 'south' ? [`${section}-band`, `${section}-corner`] : [section];
      const built = new Map<Board,Area>(ids.map(id => {
        const area = { bounds: actual.bounds[id], dispose() { } } as unknown as Area;
        return [id, area];
      }));
      await options?.ready?.(built);
      for (const [id,area] of built) mounted.set(id,area);
      return built;
    },
  };
});

async function visit(east: boolean, x: number, z: number) {
  asked.length = 0;
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, east);
  mosaic.remember(x, z);
  mosaic.approach(x, z, 'low', new AbortController().signal, () => { }, () => { });
  for (let i = 0; i < 30; i++) await new Promise(r => setTimeout(r, 0));
  return mosaic;
}

it('defaults on with streaming and accepts legacy links', () => {
  const on = (q: string) => eastRowsOn(new URLSearchParams(q));
  expect([on(''), on('east=0'), on('east=1'), on('east=1&stream=0'), on('east=1&stream=eager')]).toEqual([true, false, true, false, true]);
  // The rows stand on Midtown rows, so a board without them never offers the east (the Map asks this too).
  expect([on('east=1&board=midtown'), on('east=1&board=square'), on('east=1&board=downtown')]).toEqual([true, false, false]);
});

it('asks for nothing east with east disabled, from any view', async () => {
  for (const [x, z] of [[1790, -2100], [2500, -2100]]) {
    const mosaic = await visit(false, x, z);
    expect(asked).not.toContain('east-s6');
    expect(mosaic.loads('east-s6')).toBe(false);
    expect(mosaic.reaches('east-s6', x, z)).toBe(false);
    expect(mosaic.bounds.maxX).toBe(1800);
  }
});

it('loads the row after its parent, from within 300 m or from a destination deep inside it', async () => {
  for (const [x, z] of [[1550, -2100], [3200, -2100]]) {
    const mosaic = await visit(true, x, z);
    expect(asked).toContain('east-s6');
    expect(asked.indexOf('midtown-south')).toBeGreaterThan(-1);
    expect(asked.indexOf('midtown-south')).toBeLessThan(asked.indexOf('east-s6'));
    // Only as far north as its parent.
    expect(asked).not.toContain('midtown-central');
    // The full-board count leaves the white-floor row out, as it leaves row 1 out.
    expect(mosaic.countedAreas).toBe(mosaic.areas.size - [...mosaic.areas.keys()].filter(id => id.startsWith('east-')).length);
  }
  await visit(true, 1450, -2100);
  expect(asked).not.toContain('east-s6');
});

it('loads S7 after both boards it joins', async () => {
  await visit(true, 3200, -1500);
  expect(asked).toContain('east-s7');
  for (const first of ['north', 'midtown-south'] as const) {
    expect(asked.indexOf(first), first).toBeGreaterThan(-1);
    expect(asked.indexOf(first), first).toBeLessThan(asked.indexOf('east-s7'));
  }
});

it('loads S1 and S11 without their parent, once the board under that parent is in', async () => {
  for (const [row, x, z, parent, stem] of [['east-s1', 2500, -6100, 'r16', 'brookwood-station'], ['east-s11', 2500, 1300, 'summerhill-north', 'south']] as const) {
    await visit(true, x, z);
    expect(asked, row).toContain(row);
    expect(asked, row).not.toContain(parent);
    // No gap in the mounted board: what the parent stands on comes first.
    expect(asked.indexOf(stem), row).toBeGreaterThan(-1);
    expect(asked.indexOf(stem), row).toBeLessThan(asked.indexOf(row));
  }
});

it('loads a row the camera sees from past its reach, but not on the way to a destination', async () => {
  const look = async (destination: boolean) => {
    asked.length = 0;
    const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
    mosaic.eastSeen = () => 'east-s6';
    if (destination) mosaic.remember(0, -5300);
    mosaic.approach(1000, -2100, 'low', new AbortController().signal, () => { }, () => { });
    for (let i = 0; i < 30; i++) await new Promise(r => setTimeout(r, 0));
  };
  await look(false);
  expect(asked.indexOf('midtown-south')).toBeGreaterThan(-1);
  expect(asked.indexOf('midtown-south')).toBeLessThan(asked.indexOf('east-s6'));
  await look(true);
  expect(asked).not.toContain('east-s6');
});

it('covers the row itself, not the corners of its bounding rectangle', async () => {
  const mosaic = await visit(true, 2500, -2100);
  expect(mosaic.bounds.maxX).toBe(3500);
  // 1500 is the parents' own ground; the rows themselves run the full column, z -6500..1500.
  expect([mosaic.covers(2500, -2100), mosaic.covers(2500, -900), mosaic.covers(2500, -7000), mosaic.covers(1500, -900)]).toEqual([true, true, false, true]);
});

it('carries a 2D view into City only over the built row, and only under the flag', () => {
  expect(CITY_EAST_AREAS).toEqual(eastRows.map(id => bounds[id]));
  expect([inCityArea(2500, -2100, false), inCityArea(2500, -2100, true), inCityArea(2500, -900, true), inCityArea(2500, 1600, true)]).toEqual([false, true, true, false]);
  expect(neighbors['midtown-south'].slice(-2)).toEqual(['east-s6', 'east-s7']);
});

it('lets the orbit target stand on an east row whose white is in, and not before', async () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  const parent = neighbors[eastRows[0]][0];
  mosaic.areas.set(parent, { bounds: bounds[parent] } as unknown as Area);
  const row = bounds[eastRows[0]];
  const inside = { x: (row.minX + row.maxX) / 2, z: (row.minZ + row.maxZ) / 2 };
  // The row isn't loaded and has no white yet: the target is held at the loaded edge.
  expect(mosaic.point(inside.x, inside.z)).not.toEqual(inside);
  mosaic.whiteStands.add(eastRows[0]);
  expect(mosaic.point(inside.x, inside.z)).toEqual(inside);
  // With ?east=0 the white never extends the board.
  const off = new SquareMosaic('/data', true, undefined, undefined, true, false);
  off.areas.set(parent, { bounds: bounds[parent] } as unknown as Area);
  off.whiteStands.add(eastRows[0]);
  expect(off.point(inside.x, inside.z)).not.toEqual(inside);
});

it('keeps R16 out while an east row is resident, even on Show full board', async () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  const row = eastRows[0];
  mosaic.requestFullBoard(true);
  expect(mosaic.holds('r16')).toBe(true); // Show full board holds R16 before any east row
  mosaic.patches.set(row, { bounds: bounds[row], dispose() { } } as never);
  expect(mosaic.holds('r16')).toBe(false); // an east row resident: the hold no longer counts
  mosaic.patches.delete(row);
  expect(mosaic.holds('r16')).toBe(true);
  mosaic.releaseFullNorth();
  expect(mosaic.holds('r16')).toBe(false); // an east row wanted: the hold ends for good
  mosaic.requestFullBoard(true);
  expect(mosaic.holds('r16')).toBe(false); // released and an east row still wanted: Show full board again doesn't bring it back
  const off = new SquareMosaic('/data', true, undefined, undefined, true, false);
  off.requestFullBoard(true);
  off.patches.set(row, { bounds: bounds[row], dispose() { } } as never);
  expect(off.holds('r16')).toBe(true); // with ?east=0 nothing changes
});

it('asks for R16 only from on it while an east row is resident, so a row just sent back stays out', async () => {
  const settle = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setTimeout(r, 0)); };
  const z = (bounds.r16.minZ + bounds.r16.maxZ) / 2;
  const ask = async (east: boolean, x: number) => {
    // Everything under R16 is in, and with the flag an east row too; the target then stands at x.
    const mosaic = await visit(east, 0, z);
    mosaic.areas.delete('r16');
    mosaic.patches.delete('r16');
    if (east) mosaic.patches.set('east-s1', { bounds: bounds['east-s1'], dispose() { } } as never);
    mosaic.approach(x, z, 'low', new AbortController().signal, () => { }, () => { });
    await settle();
    return (mosaic as unknown as { requested: string[] }).requested.includes('r16');
  };
  expect(await ask(true, bounds.r16.maxX + 50)).toBe(false);
  expect(await ask(true, bounds.r16.maxX - 50)).toBe(true);
  expect(await ask(false, bounds.r16.maxX + 50)).toBe(true); // with ?east=0 the 100 m margin stays
});

it('holds a built R16 for the point the camera was asked to look at, past the orbit target that stops at its edge', async () => {
  const z = (bounds.r16.minZ + bounds.r16.maxZ) / 2;
  const mosaic = await visit(true, 0, z);
  mosaic.patches.set('east-s1', { bounds: bounds['east-s1'], dispose() { } } as never);
  mosaic.approach(bounds.r16.minX + 100, bounds.r16.minZ + 50, 'low', new AbortController().signal, () => { }, () => { });
  expect(mosaic.holds('r16')).toBe(true);
  mosaic.approach(bounds.r16.maxX + 500, z, 'low', new AbortController().signal, () => { }, () => { });
  expect(mosaic.holds('r16')).toBe(false);
});

it('holds R16\'s build until the second east row has left', async () => {
  asked.length = 0;
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  let leaving = true;
  mosaic.rowLeaving = () => leaving;
  const z = (bounds.r16.minZ + bounds.r16.maxZ) / 2;
  mosaic.remember(0, z);
  mosaic.approach(0, z, 'low', new AbortController().signal, () => { }, () => { });
  const wait = () => new Promise(r => setTimeout(r, 250));
  await wait();
  expect(asked).not.toContain('r16');
  leaving = false;
  await wait();
  expect(asked).toContain('r16');
});

it.each([false, true])('waits for the west deck before mounting S1 (strip %s)', async strip => {
  vi.stubGlobal('__CITY_STRIP__',strip);
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  let release!: () => void;
  const west = new Promise<void>(resolve => { release = resolve; });
  const ensureWest = vi.fn(() => west);
  mosaic.ensureWest = ensureWest;
  if (strip) mosaic.bridge = {} as NonNullable<SquareMosaic['bridge']>;
  asked.length = 0;
  try {
    mosaic.remember(2500,-6100);
    mosaic.approach(2500,-6100,'low',new AbortController().signal,()=>{},()=>{});
    await vi.waitFor(()=>expect(asked).toContain('east-s1'));
    expect(ensureWest).toHaveBeenCalledOnce();
    expect(mosaic.areas.has('east-s1')).toBe(false);
    release();
    await vi.waitFor(()=>expect(mosaic.areas.has('east-s1')).toBe(true));
    expect(asked).not.toContain('r16');
  } finally { release(); vi.unstubAllGlobals(); }
});

it('requests the north corner under a fast pan straight into S8, without an explicit link', async () => {
  asked.length = 0;
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  mosaic.approach(3000, -900, 'low', new AbortController().signal, () => {}, () => {});
  await mosaic.idle();
  expect(asked).toEqual(['north', 'east-s8']);
  expect(mosaic.pendingTarget).toBeUndefined();
});

it('holds South until Brookwood detail is in and keeps the Station join before R16', async () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  asked.length = 0;
  mosaic.requestFullBoard(false);
  mosaic.remember(1300, -6000);
  mosaic.priority = new Set(cameraChain(1300, -6000));
  mosaic.approach(1300,-6000,'low',new AbortController().signal,()=>{},()=>{});
  await vi.waitFor(() => expect(mosaic.areas.has('r16')).toBe(true));
  expect(asked).toEqual(['north','midtown-south','midtown-central','midtown-upper','brookwood-south','brookwood-station','r16']);
  mosaic.priority = undefined;
  mosaic.rerun();
  await vi.waitFor(() => expect(asked.at(-1)).toBe('south'));
});

it('does not start North for King, then retargets to Summerhill while the board fills', async () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  asked.length = 0;
  mosaic.requestFullBoard(false);
  const visit = (x:number,z:number) => {
    mosaic.priority = new Set(cameraChain(x,z));
    mosaic.remember(x,z);
    mosaic.approach(x,z,'low',new AbortController().signal,()=>{},()=>{});
  };
  visit(1400,450);
  await new Promise(r=>setTimeout(r,0));
  expect(asked).toEqual([]);
  visit(0,1250);
  await vi.waitFor(() => expect(asked).toEqual(['south','summerhill-north']));
});

it('selects the real parents for corner, east and Downtown cameras', () => {
  expect(cameraChain(0,0)).toEqual([]);
  expect(cameraChain(1200,0)).toEqual(['king','auburn']);
  expect(cameraChain(2250,0)).toEqual(['king','auburn','east-s9']);
  expect(cameraChain(2250,450)).toEqual(['king','east-s10']);
  expect(cameraChain(2250,-1800)).toEqual(['north-band','north-corner','midtown-south','east-s7']);
  expect(cameraChain(2250,-6000).slice(-2)).toEqual(['brookwood-station','east-s1']);
  expect(cameraChain(2250,1200)).toEqual(['south-band','south-corner','east-s11']);
});

it('keeps the missing parent on Retry without admitting an unrelated row', async () => {
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  asked.length = 0;
  mosaic.requestFullBoard(false);
  mosaic.remember(1300,-6000);
  mosaic.priority = new Set(cameraChain(1300,-6000));
  const failure = vi.fn();
  let fail = true;
  mosaic.beforeMount = async built => {
    if (fail && built.has('midtown-central')) throw Error('missing parent');
  };
  mosaic.approach(1300,-6000,'low',new AbortController().signal,()=>{},failure);
  await vi.waitFor(() => expect(failure).toHaveBeenCalledWith('midtown-central'));
  expect(asked).not.toContain('brookwood-station');
  fail = false;
  mosaic.retryFailed();
  await vi.waitFor(() => expect(mosaic.areas.has('r16')).toBe(true));
  expect(asked.filter(id=>id==='midtown-central')).toHaveLength(2);
  expect(asked).not.toContain('south');
});

it('retargets south during a delayed northern mount without moving back', async () => {
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  asked.length = 0;
  mosaic.requestFullBoard(false);
  let release!: () => void;
  const hold = new Promise<void>(resolve=>{release=resolve;});
  mosaic.beforeMount = async built => { if (built.has('north-band')) await hold; };
  const moved: number[] = [];
  const go = (z:number) => {
    mosaic.priority = new Set(cameraChain(0,z));
    mosaic.remember(0,z);
    mosaic.approach(0,z,'low',new AbortController().signal,(_,p)=>{if (p) moved.push(p.z);},()=>{});
  };
  go(-6000);
  await vi.waitFor(() => expect(asked).toEqual(['north']));
  go(1250);
  release();
  await vi.waitFor(() => expect(moved).toEqual([1250]));
  expect(asked).toEqual(['north','south','summerhill-north']);
});

it.each(['refused','deferred'])('releases the background when cold S2 is %s', async mode => {
  vi.stubGlobal('__CITY_STRIP__',true);
  try {
    asked.length = 0;
    const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
    const blocked = vi.fn(() => asked.includes('south'));
    mosaic.bridge = {driver:{
      async section(id:string,start:()=>Promise<unknown>,dropped:unknown) {
        if (id === 'east-s2') { blocked(); throw dropped; }
        return start();
      },
      validate() {},
      canReserve: () => true,
    }} as unknown as NonNullable<SquareMosaic['bridge']>;
    if (mode === 'deferred') mosaic.eastGate = id => {
      if (id !== 'east-s2') return true;
      blocked();
      return false;
    };
    mosaic.requestFullBoard(false);
    mosaic.remember(2450,-5300);
    mosaic.priority = new Set(cameraChain(2450,-5300));
    const resumed = vi.fn(() => queueMicrotask(() => mosaic.rerun()));
    mosaic.onPriorityReleased = resumed;
    const failure = vi.fn();
    mosaic.approach(2450,-5300,'low',new AbortController().signal,()=>{},failure);
    await vi.waitFor(() => expect(mosaic.areas.has('south-band')).toBe(true));
    expect(blocked.mock.results[0]?.value).toBe(false);
    expect(resumed).toHaveBeenCalledOnce();
    expect(mosaic.priority).toBeUndefined();
    expect(mosaic.areas.has('brookwood-station')).toBe(true);
    expect(mosaic.areas.has('east-s2')).toBe(false);
    expect(failure).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});

it('publishes the camera row after S2 leaves on the full-board east walk', async () => {
  vi.stubGlobal('__CITY_STRIP__', true);
  vi.stubGlobal('location', { search: '' });
  try {
    const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
    const ledger = new Selection('low');
    const target = { x: 2300, z: -5150 };
    const r16 = cost(50_603_044, 676_315, 95);
    // R91 July desktop tickets. Cover, indices and style reservations
    // are combined here because they stay pinned throughout the walk.
    ledger.charge('pinned', cost(50_296_892, 672_684, 98));
    ledger.charge('street', cost(308_505, 6_400, 6));
    ledger.charge('near/east-s1', cost(13_848_624, 257_781, 25));
    ledger.charge('near/east-s2', cost(17_805_532, 376_293, 33));
    for (const id of ['north-band', 'north-corner', 'south-band', 'south-corner',
      'midtown-south', 'midtown-central', 'midtown-upper', 'brookwood-south',
      'brookwood-station', 'east-s1', 'east-s2'] as const) {
      const area = { bounds: bounds[id], dispose() {} } as unknown as TrafficArea;
      mosaic.areas.set(id, area);
      mosaic.patches.set(id, area);
    }
    const managed = ['r16', 'east-s1', 'east-s2', 'east-s3'] as const;
    const driver = new Driver({
      boards: managed.map(id => ({ id, bounds: bounds[id], floor: 'white' })),
      eastRows: ['east-s1', 'east-s2', 'east-s3'], low: true,
      camera: new PerspectiveCamera(), fogFar: () => 5000, sceneGeometryMB: () => 0,
      inShadow: () => false, target: () => target,
      standsOn: (id, {x, z} = target) => {
        const b = bounds[id as Board];
        return x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
      },
      mounted: () => new Map(managed.filter(id => mosaic.areas.has(id)).map(id => [id, { group: new Group() }])),
      needed: id => mosaic.holds(id as Board), wanted: () => false,
      canUnmount: () => true, unmount() {},
    }, {
      pending: () => undefined, ready: () => true, unavailable: () => false,
      retry: () => mosaic.rerun(), yieldNorth: () => false, reclaim() {}, resumeDetail() {},
    }, ledger, undefined, true);
    vi.spyOn(driver, 'validate').mockImplementation(() => {});
    mosaic.bridge = { driver, yielding: false } as NonNullable<SquareMosaic['bridge']>;
    mosaic.eastGate = (id, point, record) => driver.mayBuildEast(id, point, 0, record);
    mosaic.requestFullBoard();
    const refused: string[] = [];
    const charge = ledger.charge.bind(ledger);
    vi.spyOn(ledger, 'charge').mockImplementation((id, ask) => {
      const accepted = charge(id, ask);
      if (!accepted && id === 'near/east-s3') {
        const total = ledger.total();
        const field = (['bytes', 'triangles', 'draws'] as const).find(k =>
          total[k] + ask[k] - (k === 'triangles' ? ledger.reservedTriangles('street') : 0) > limits.low[k]);
        refused.push(field ?? 'unknown');
      }
      return accepted;
    });
    // A mocked section has no geometry to measure. Apply R16's recorded resident
    // charge at publication, after the real Driver acquired its build peak.
    const move = () => mosaic.approach(target.x, target.z, 'low', new AbortController().signal,
      mounted => { if (mounted.has('r16')) ledger.charge('near/r16', r16); }, () => {});
    const leave = async (id: Board) => {
      mosaic.areas.delete(id);
      mosaic.patches.delete(id);
      driver.leave(id);
      move();
      await mosaic.idle();
    };

    move();
    await mosaic.idle();
    await leave('east-s1');
    target.z = -4860;
    await leave('east-s2');
    expect(mosaic.areas.has('r16')).toBe(false);
    expect(driver.cameraClaim).toBeUndefined();
    target.z = -4500;
    move();
    await mosaic.idle();

    expect(mosaic.areas.has('east-s3'), `S3 refusals: ${refused.join(', ')}`).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('admits background work on a definitive failure and takes the claim back on Retry', async () => {
  vi.stubGlobal('__CITY_STRIP__',true);
  try {
    const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
    const target = {x:2450,z:-1550};
    const managed = ['east-s7','east-s8'] as const;
    const driver = new Driver({
      boards: managed.map(id=>({id,bounds:bounds[id],floor:'white'})),
      eastRows: [...managed], low:true, camera:new PerspectiveCamera(),
      fogFar:()=>5000, sceneGeometryMB:()=>0, inShadow:()=>false,
      target:()=>target, standsOn:id=>id==='east-s7', needed:()=>false,
      wanted:()=>false, eastSeen:()=>({orbitM:700,shares:new Map([['east-s8',.7]])}),
      mounted:()=>new Map(managed.filter(id=>mosaic.patches.has(id)).map(id=>[id,{group:new Group()}])),
      canUnmount:()=>false, unmount(){},
    },{
      pending:()=>undefined, failed:id=>mosaic.hasFailed(id), ready:()=>true,
      unavailable:()=>false, yieldNorth:()=>false, retry:()=>mosaic.rerun(),
      reclaim(){},resumeDetail(){},
    },new Selection('low'));
    vi.spyOn(driver,'validate').mockImplementation(()=>{});
    mosaic.bridge = {driver,yielding:false} as NonNullable<SquareMosaic['bridge']>;
    mosaic.eastGate = (id,point,record)=>driver.mayBuildEast(id,point,0,record);
    mosaic.eastSeen = ()=> 'east-s8';
    let fail = true;
    const claims: (string|undefined)[] = [];
    mosaic.beforeMount = async built => {
      if (!built.has('east-s7')) return;
      claims.push(driver.cameraClaim);
      if (fail) throw Error('S7 request failed');
    };
    const failure = vi.fn();
    mosaic.approach(target.x,target.z,'low',new AbortController().signal,()=>{},failure);
    await mosaic.idle();
    expect(failure).toHaveBeenCalledWith('east-s7');
    expect(driver.cameraClaim).toBeUndefined();
    mosaic.rerun();
    await mosaic.idle();
    expect(mosaic.patches.has('east-s8')).toBe(true);
    fail = false;
    mosaic.retryFailed();
    await mosaic.idle();
    expect(mosaic.patches.has('east-s7')).toBe(true);
    expect(claims).toEqual(['east-s7','east-s7']);
    expect(driver.cameraClaim).toBeUndefined();
  } finally { vi.unstubAllGlobals(); }
});

it.each(['east-s7','east-s9'] as const)('admits background rows while %s is missing its parent', id => {
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  const {minX,maxX,minZ,maxZ} = bounds[id];
  const driver = new Driver({
    boards:[{id,bounds:bounds[id],floor:'white'},{id:'r16',bounds:bounds.r16,floor:'white'}],
    eastRows:[id], low:true, camera:new PerspectiveCamera(),
    fogFar:()=>5000, sceneGeometryMB:()=>0,inShadow:()=>false,
    target:()=>({x:(minX+maxX)/2,z:(minZ+maxZ)/2}), standsOn:board=>board===id,
    needed:()=>false,wanted:()=>false,mounted:()=>new Map(),canUnmount:()=>false,unmount(){},
  },{
    pending:()=>undefined,ready:()=>false,unavailable:()=>false,
    requestable: (row:string) => mosaic.canRequestRow(row),
    retry(){},yieldNorth:()=>false,reclaim(){},resumeDetail(){},
  },new Selection('low'));
  expect(driver.canReserve('r16')).toBe(true);
});

it('publishes Station then R16 before backfilling from the camera outward', async () => {
  vi.stubGlobal('__CITY_STRIP__',true);
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  try {
    asked.length = 0;
    mosaic.requestFullBoard(false);
    mosaic.remember(1300,-6000);
    mosaic.priority = new Set(mosaic.directChain('r16'));
    mosaic.approach(1300,-6000,'low',new AbortController().signal,()=>{
      if (mosaic.areas.has('r16')) mosaic.finishPriority();
    },()=>{});
    await mosaic.idle();
    expect(asked.slice(0,2)).toEqual(['brookwood-station','r16']);
    expect(asked.filter(id=>id!=='south')).toEqual(['brookwood-station','r16','brookwood-south','midtown-upper','midtown-central','midtown-south','north']);
  } finally { vi.unstubAllGlobals(); }
});

it('completes large visible foreground before distant gaps and offscreen backfill', async () => {
  vi.stubGlobal('__CITY_STRIP__',true);
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  try {
    asked.length = 0;
    mosaic.requestFullBoard(false);
    mosaic.remember(328,-2322);
    mosaic.priority = new Set(mosaic.directChain('midtown-south'));
    mosaic.approach(328,-2322,'low',new AbortController().signal,()=>{
      if (mosaic.priority?.size===1) {
        expect(mosaic.extendVisible(new Map([['north-band',.23],['midtown-central',.25],['midtown-upper',.11]]),{x:2500,z:300})).toBe(true);
      } else if (mosaic.areas.has('midtown-upper')) mosaic.finishPriority();
    },()=>{});
    await mosaic.idle();
    expect(asked.slice(0,4)).toEqual(['midtown-south','north','midtown-central','midtown-upper']);
  } finally { vi.unstubAllGlobals(); }
});

it('paints North before the queued South build after touching a direct opening', async () => {
  vi.stubGlobal('__CITY_STRIP__', true);
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  let paint: FrameRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { paint = cb; return 1; });
  try {
    asked.length = 0;
    mosaic.requestFullBoard(false);
    mosaic.remember(328, -2322);
    mosaic.priority = new Set(mosaic.directChain('midtown-south'));
    mosaic.approach(328, -2322, 'low', new AbortController().signal, () => {
      if (mosaic.areas.has('north-band')) {
        mosaic.touched = true;
        mosaic.finishPriority();
      } else {
        mosaic.extendVisible(new Map([['north-band', .23]]), { x: 2500, z: 300 });
      }
    }, () => {});
    await vi.waitFor(() => expect(paint).toBeDefined());
    expect(asked).toEqual(['midtown-south', 'north']);
    paint!(0);
    await mosaic.idle();
    expect(asked).toContain('south');
  } finally { vi.unstubAllGlobals(); }
});

it('restores normal South pacing while a failed direct Midtown row waits for Retry', async () => {
  vi.stubGlobal('__CITY_STRIP__', true);
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  try {
    pacing.clear();
    mosaic.requestFullBoard(false);
    mosaic.remember(328, -3920);
    mosaic.priority = new Set(mosaic.directChain('midtown-upper'));
    mosaic.beforeMount = async built => {
      if (built.has('midtown-upper')) throw Error('503');
    };
    mosaic.approach(328, -3920, 'low', new AbortController().signal, () => {}, () => mosaic.finishPriority());
    await mosaic.idle();
    mosaic.rerun();
    await mosaic.idle();
    expect(mosaic.hasFailed('midtown-upper')).toBe(true);
    expect(pacing.get('south')).toEqual({ backfill: false, openingIdle: undefined });
    mosaic.beforeMount = undefined;
    mosaic.retryFailed();
    await mosaic.idle();
    expect(mosaic.areas.has('midtown-upper')).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});

it('moves the new camera row ahead of backfill without publishing the old target', async () => {
  vi.stubGlobal('__CITY_STRIP__',true);
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  let release!: () => void;
  const hold = new Promise<void>(r=>{release=r;});
  try {
    asked.length = 0;
    mosaic.requestFullBoard(false);
    const targets:number[] = [];
    mosaic.beforeMount = async built => { if (built.has('brookwood-station')) await hold; };
    const go = (id:Board) => {
      const z=(bounds[id].minZ+bounds[id].maxZ)/2;
      mosaic.remember(200,z);
      mosaic.priority = new Set(mosaic.directChain(id));
      mosaic.approach(200,z,'low',new AbortController().signal,(_,p)=>{if(p)targets.push(p.z);},()=>{});
      return z;
    };
    go('brookwood-station');
    await vi.waitFor(()=>expect(asked).toEqual(['brookwood-station']));
    const z=go('midtown-central');
    release();
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station','midtown-central']);
    expect(targets).toEqual([z]);
  } finally { release(); vi.unstubAllGlobals(); }
});

it.each(['ready','failed'])('holds direct R16 from before reveal through a cold cover attempt (%s)', async outcome => {
  vi.stubGlobal('__CITY_STRIP__', true);
  try {
    const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
    let release!: () => void;
    const cold = new Promise<void>(resolve => { release = resolve; });
    const host = {
      mask: [-1000,-11300,3500,-6500] as [number,number,number,number], ready: false,
      prepare: vi.fn(async () => {
        await cold;
        if (outcome === 'failed') throw Error('offline');
        host.ready = true;
      }),
    };
    const opening = mosaic.openingStrip = new StripOpening(host,vi.fn(),vi.fn());
    asked.length = 0;
    mosaic.remember(1300,-6000);
    mosaic.requestFullBoard(false);
    mosaic.priority = new Set(mosaic.directChain('r16'));
    mosaic.approach(1300,-6000,'low',new AbortController().signal,()=>{},()=>{});
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station']);
    expect(mosaic.awaitingCover).toBe(true);
    expect(host.prepare).not.toHaveBeenCalled();
    opening.reveal();
    expect(mosaic.waitForDirectCover()).toBe(true);
    mosaic.rerun();
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station']);
    expect(host.prepare).toHaveBeenCalledOnce();
    release();
    await opening.start();
    expect(mosaic.waitForDirectCover()).toBeFalsy();
    mosaic.rerun();
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station','r16']);
    expect(host.prepare).toHaveBeenCalledOnce();
  } finally { vi.unstubAllGlobals(); }
});

it('waits out the temporary strip opening peak before requesting direct R16', async () => {
  vi.stubGlobal('__CITY_STRIP__',true);
  try {
    const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
    const bridge = {stagingCover:true};
    mosaic.bridge = bridge as NonNullable<SquareMosaic['bridge']>;
    asked.length = 0;
    mosaic.remember(1300,-6000);
    mosaic.requestFullBoard(false);
    mosaic.priority = new Set(mosaic.directChain('r16'));
    mosaic.approach(1300,-6000,'low',new AbortController().signal,()=>{},()=>{});
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station']);
    expect(mosaic.awaitingCover).toBe(true);
    bridge.stagingCover = false;
    mosaic.rerun();
    await mosaic.idle();
    expect(asked).toEqual(['brookwood-station','r16']);
  } finally { vi.unstubAllGlobals(); }
});

it('only gives early far colour to an untouched, covered direct target once it lands', () => {
  const mosaic = new SquareMosaic('/data', true, undefined, undefined, true, true);
  const opening = { x: 1000, z: -3600 };
  const ready = () => mosaic.atDirectOpening(opening, opening, true, false);
  mosaic.directChain('midtown-upper');
  expect(ready()).toBe(false);
  mosaic.areas.set('midtown-upper', { bounds: bounds['midtown-upper'] } as Area);
  expect(ready()).toBe(true);
  expect(mosaic.atDirectOpening(opening, opening, false, false)).toBe(false);
  expect(mosaic.atDirectOpening(opening, opening, true, true)).toBe(false);
  expect(mosaic.atDirectOpening({ ...opening, x: 1001 }, opening, true, false)).toBe(false);
  mosaic.touched = true;
  expect(ready()).toBe(false);
  mosaic.touched = false;
  mosaic.directChain('r16');
  mosaic.areas.set('r16', { bounds: bounds.r16 } as Area);
  expect(ready()).toBe(false);
});

it('restores the full dependency chain when leaving a direct row for S7', async () => {
  const mosaic = new SquareMosaic('/data',true,undefined,undefined,true,true);
  expect(mosaic.directChain('midtown-south')).toEqual(['midtown-south']);
  expect(mosaic.directChain('east-s7')).toBeUndefined();
  expect(mosaic.direct).toBeUndefined();
  mosaic.areas.set('midtown-south', { bounds: bounds['midtown-south'] } as Area);
  mosaic.priority = new Set(cameraChain(2450,-1800));
  const gate = vi.fn(() => true);
  mosaic.eastGate = gate;
  mosaic.remember(2450,-1800);
  mosaic.approach(2450,-1800,'low',new AbortController().signal,()=>{},()=>{});
  expect(gate.mock.calls.flat()).not.toContain('east-s7');
  await mosaic.idle();
  expect(gate.mock.calls.flat()).toContain('east-s7');
});

it('offers one far poll per mount after a second at rest, even after a drag', async () => {
  vi.stubGlobal('__CITY_STRIP__', true);
  try {
    const target = { x: 1000, z: -3600 };
    for (const [follow, drag, ms, eligible] of [
      [true, false, 2000, false], [false, true, 2000, false], [false, false, 999, false], [false, false, 1000, true],
    ] as const) {
      const mosaic = await visit(true, target.x, target.z);
      expect(asked.length).toBeGreaterThan(0);
      mosaic.touched = true;
      expect(mosaic.wideOpening(target, null, false, follow, drag, ms)).toBe(eligible);
      expect(mosaic.wideOpening(target, null, false, false, false, 2000)).toBe(false);
    }
  } finally { vi.unstubAllGlobals(); }
});
