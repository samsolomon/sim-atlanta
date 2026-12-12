import { describe, expect, it } from 'vitest';
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh, PerspectiveCamera } from 'three';
import { StreamCity, type StreamHost, heavyRowMB } from './stream-city';

const r16 = { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 };
const station = { minX: -1000, maxX: 1800, minZ: -5700, maxZ: -4900 };

function host(o: { camZ: number; camY?: number; fogFar: number; wanted?: boolean; baseMB?: number }) {
  const area = new Group();
  area.add(new Mesh(new BoxGeometry(1, 1, 1, 60, 60, 60)));
  const mounted = new Map([['r16', { group: area }], ['brookwood-station', { group: new Group() }]]);
  const camera = new PerspectiveCamera(22, 1.6);
  camera.position.set(400, o.camY ?? 1000, o.camZ);
  const unmounts: [string, boolean][] = [];
  const h: StreamHost = {
    boards: [{ id: 'brookwood-station', bounds: station, floor: 'far', pinned: true }, { id: 'r16', bounds: r16, floor: 'white' }],
    mounted: () => mounted, camera, fogFar: () => o.fogFar, inShadow: () => false,
    needed: () => false, wanted: () => !!o.wanted,
    // A scene that leaves no room: any mounted board puts City over budget.
    sceneGeometryMB: () => (o.baseMB ?? 1000) + (mounted.has('r16') ? 1 : 0),
    unmount: (id, inView) => { unmounts.push([id, inView]); mounted.delete(id); },
    low: true,
  };
  return { h, unmounts, mounted };
}

describe('StreamCity', () => {
  it('unmounts an unwanted R16 past the fog once over budget and past the dwell', () => {
    const { h, unmounts } = host({ camZ: 0, fogFar: 1000 });
    const s = new StreamCity(h);
    s.tick(0); s.tick(3000);
    expect(unmounts).toEqual([]);
    s.tick(6000);
    expect(unmounts).toEqual([['r16', false]]);
    expect(s.residency.tier('r16')).toBe('full'); // until City confirms (next tick sees it gone)
    s.tick(7000);
    expect(s.residency.tier('r16')).toBe('white');
  });

  it('keeps R16 while wanted, and while under budget', () => {
    const wanted = host({ camZ: 0, fogFar: 1000, wanted: true });
    const a = new StreamCity(wanted.h);
    for (const t of [0, 6000, 12000]) a.tick(t);
    expect(wanted.unmounts).toEqual([]);
    const roomy = host({ camZ: 0, fogFar: 1000, baseMB: 0 });
    const b = new StreamCity(roomy.h);
    for (const t of [0, 6000, 12000]) b.tick(t);
    expect(roomy.unmounts).toEqual([]);
  });

  it('unmounts in view only past 5 km, with the dissolve (D5)', () => {
    // Inside the fog, 5.7 km from R16's box: allowed, and flagged in view.
    const far = host({ camZ: 0, camY: 10, fogFar: 20000 });
    const a = new StreamCity(far.h);
    a.tick(0); a.tick(6000);
    expect(far.unmounts).toEqual([['r16', true]]);
    // Inside the fog, 1.7 km away: kept.
    const near = host({ camZ: -4000, camY: 10, fogFar: 20000 });
    const b = new StreamCity(near.h);
    b.tick(0); b.tick(6000);
    expect(near.unmounts).toEqual([]);
  });
});

describe('StreamCity leaving', () => {
  it('retries a board whose unmount never completed (a far-form fade took the dissolve)', () => {
    const { h, unmounts, mounted } = host({ camZ: 0, camY: 10, fogFar: 20000 });
    const area = mounted.get('r16')!;
    h.unmount = (id, inView) => { unmounts.push([id, inView]); }; // never completes
    const s = new StreamCity(h);
    s.tick(0); s.tick(6000);
    expect(unmounts.length).toBe(1);
    s.tick(7000); s.tick(8000);
    expect(unmounts.length).toBe(1); // leaving: not asked again
    s.tick(9500);
    expect(unmounts.length).toBe(2); // retried once leaveMs passed (the dwell had already run)
    expect(mounted.get('r16')).toBe(area);
  });
});

describe('StreamCity east gate', () => {
  const rowA = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };
  const rowB = { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -900 };
  const row1 = { minX: -1000, maxX: 1800, minZ: -9000, maxZ: -6500 };
  function eastHost(o: { wantedIds?: string[]; canUnmount?: (id: string) => boolean; mountedIds?: string[] } = {}) {
    const mounted = new Map((o.mountedIds ?? ['r16', 'summerhill-north']).map(id => [id, { group: new Group() }]));
    const camera = new PerspectiveCamera(22, 1.6);
    camera.position.set(2500, 300, -2000);
    const unmounts: [string, boolean][] = [];
    const h: StreamHost = {
      boards: [
        { id: 'r16', bounds: r16, floor: 'white' }, { id: 'summerhill-north', bounds: row1, floor: 'white' },
        { id: 'east-a', bounds: rowA, floor: 'white' }, { id: 'east-b', bounds: rowB, floor: 'white' },
      ],
      mounted: () => mounted, camera, fogFar: () => 20000, inShadow: () => false,
      needed: () => false, wanted: id => (o.wantedIds ?? []).includes(id),
      sceneGeometryMB: () => 0,
      unmount: (id, inView) => { unmounts.push([id, inView]); mounted.delete(id); },
      eastEvicts: ['r16', 'summerhill-north', 'east-a', 'east-b'], eastRows: ['east-a', 'east-b'],
      canUnmount: o.canUnmount,
      low: true,
    };
    return { h, unmounts, mounted };
  }
  const here = { x: 2500, z: -2000 };

  it('holds an east build until R16 and row 1 are back to white, then lets it through', () => {
    const { h, unmounts } = eastHost();
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false);
    s.tick(0); // no dwell, no budget: both go on the first tick, in view of nothing
    expect(unmounts.map(u => u[0]).sort()).toEqual(['r16', 'summerhill-north']);
    // Right after the last unmount, before the next tick clears its record, the build may go.
    expect(s.mayBuildEast('east-a', here, 10)).toBe(true);
  });

  it('evicts a neighbouring east row though City still marks it wanted (its 300 m reach)', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'], wantedIds: ['east-a'] });
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-b', { x: 2500, z: -1500 }, 0)).toBe(false); // 200 m into b
    s.tick(0);
    expect(unmounts.map(u => u[0])).toEqual(['east-a']);
  });

  it('drops the evictions once the east request is gone', () => {
    const { h, unmounts } = eastHost();
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false);
    s.mayBuildEast(null, here, 100); // the camera went elsewhere before the next tick
    s.tick(200);
    expect(unmounts).toEqual([]);
  });

  it('evicts a resident east row when the target crosses to the next one, and builds only the one under the target', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'] });
    const s = new StreamCity(h);
    const inB = { x: 2500, z: -1300 };
    // Row a is resident; both rows are within reach at the seam, but only b is under the target.
    expect(s.mayBuildEast('east-a', inB, 0)).toBe(false);
    expect(s.mayBuildEast('east-b', inB, 0)).toBe(false); // a still resident
    s.tick(0);
    expect(unmounts.map(u => u[0])).toEqual(['east-a']);
    s.tick(1000);
    expect(s.mayBuildEast('east-b', inB, 1000)).toBe(true);
  });

  it('keeps the resident row across a wobble at the seam', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'] });
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-b', { x: 2500, z: -1650 }, 0)).toBe(false); // 50 m into b
    s.tick(0);
    expect(unmounts).toEqual([]);
  });

  it('evicts R16 though a look north still wants it, and asks to end Show full board hold on it', () => {
    let released = 0;
    const { h, unmounts } = eastHost({ wantedIds: ['r16'], mountedIds: ['r16'] });
    h.releaseFullNorth = () => { released++; };
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false);
    expect(released).toBe(1);
    s.tick(0);
    expect(unmounts.map(u => u[0])).toEqual(['r16']);
  });

  it('never evicts row 1 while something wants it, and never waits on a board City cannot unmount', () => {
    const wanted = eastHost({ wantedIds: ['summerhill-north'], mountedIds: ['summerhill-north'] });
    const a = new StreamCity(wanted.h);
    expect(a.mayBuildEast('east-a', here, 0)).toBe(true);
    a.tick(0);
    expect(wanted.unmounts).toEqual([]);
    const held = eastHost({ canUnmount: () => false });
    const b = new StreamCity(held.h);
    expect(b.mayBuildEast('east-a', here, 0)).toBe(true);
    b.tick(0);
    expect(held.unmounts).toEqual([]);
  });

  it('keeps the incoming row\'s own parent: it must be mounted for the row to build', () => {
    // East row s1 stands on R16 (s11 on row 1): evicting the parent would starve the build.
    const { h, unmounts } = eastHost({ mountedIds: ['r16', 'summerhill-north'] });
    h.eastParent = id => (id === 'east-a' ? 'r16' : undefined);
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false); // row 1 still goes first
    s.tick(0);
    expect(unmounts.map(u => u[0])).toEqual(['summerhill-north']);
    expect(s.mayBuildEast('east-a', here, 10)).toBe(true); // R16 stays: the build may go
  });

  it('honours a request the frame loop was paused through, but not a recheck after the request was dropped', () => {
    const paused = eastHost();
    const a = new StreamCity(paused.h);
    expect(a.mayBuildEast('east-a', here, 0)).toBe(false);
    a.tick(60000); // first tick after a long pause
    expect(paused.unmounts.map(u => u[0]).sort()).toEqual(['r16', 'summerhill-north']);
    const dropped = eastHost();
    const b = new StreamCity(dropped.h);
    b.mayBuildEast('east-a', here, 0);
    b.mayBuildEast(null, here, 50);
    expect(b.mayBuildEast('east-a', here, 100, false)).toBe(false); // a queued build asking again
    b.tick(200);
    expect(dropped.unmounts).toEqual([]);
  });

  it('still permits the unmount when the dissolve outlasts the request window (slow frames)', () => {
    // road-lint --east on swiftshader: R16 dissolves for seconds, and permits() ran after incomingMs, called the unmount off, and nothing asked again.
    const { h } = eastHost();
    const unmounted: string[] = [];
    h.unmount = id => { unmounted.push(id); }; // the dissolve: still mounted until it ends
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false);
    s.tick(0);
    // Frames are slow: City's dissolve callback runs long after the request was made, before the next tick.
    expect(s.permits('r16')).toBe(true);
    s.tick(4000);
    s.tick(8000);
    expect(unmounted.sort()).toEqual(['r16', 'summerhill-north']); // once each: the dissolve is not restarted every leaveMs
    s.mayBuildEast(null, here, 4100);
    expect(s.permits('r16')).toBe(false); // the request is gone: the unmount is called off
  });

  it('never evicts R16 or row 1 from under the orbit target, and holds the row until it moves off', () => {
    const { h, unmounts } = eastHost();
    let standing = true;
    h.standsOn = id => standing && id === 'r16';
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false); // row 1 still goes
    s.tick(0);
    expect(unmounts.map(u => u[0])).toEqual(['summerhill-north']);
    expect(s.mayBuildEast('east-a', here, 10)).toBe(false); // never both at once
    standing = false;
    expect(s.mayBuildEast('east-a', here, 1000)).toBe(false);
    s.tick(1000);
    expect(s.mayBuildEast('east-a', here, 1010)).toBe(true);
  });

  it('holds the row while the target stands on a board that is not in yet', () => {
    const { h } = eastHost({ mountedIds: [] });
    // A link: the live target isn't there yet, only the point the camera is headed for.
    h.standsOn = (id, at) => id === 'r16' && at === here;
    expect(new StreamCity(h).mayBuildEast('east-a', here, 0)).toBe(false);
  });

  it('does not hold a link into the row while the live target is still clamped to the board', () => {
    const { h } = eastHost({ mountedIds: [] });
    h.standsOn = (id, at) => id === 'r16' && !at;
    expect(new StreamCity(h).mayBuildEast('east-a', here, 0)).toBe(true);
  });

  it('keeps the resident row the view still holds, though the target stands well into the next', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'] });
    h.eastSeen = () => ({ orbitM: 2000, shares: new Map([['east-a', .3], ['east-b', .4]]) });
    const s = new StreamCity(h), inB = { x: 2500, z: -1300 };
    expect(s.mayBuildEast('east-b', inB, 0)).toBe(false);
    s.tick(100);
    expect(unmounts).toEqual([]);
  });

  it('calls off a swap the view gave up, though the next row is still asked for', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'] });
    let shares = new Map([['east-a', .2], ['east-b', .5]]);
    h.eastSeen = () => ({ orbitM: 2000, shares });
    const s = new StreamCity(h), inB = { x: 2500, z: -1500 };
    expect(s.mayBuildEast('east-b', inB, 0)).toBe(false);
    expect(s.permits('east-a')).toBe(true);
    shares = new Map([['east-a', .4], ['east-b', .5]]);
    expect(s.mayBuildEast('east-b', inB, 10)).toBe(false);
    s.tick(20);
    expect(s.permits('east-a')).toBe(false);
    expect(unmounts).toEqual([]);
  });

  it('builds no second row from the view while something needs the mounted one', () => {
    const { h } = eastHost({ mountedIds: ['east-a'] });
    h.needed = id => id === 'east-a';
    h.eastSeen = () => ({ orbitM: 2000, shares: new Map([['east-a', .15], ['east-b', .25]]) });
    expect(new StreamCity(h).mayBuildEast('east-b', here, 0)).toBe(false);
  });

  it('starts no row from the view while R16 is on screen or held', () => {
    const { h } = eastHost({ mountedIds: ['r16'] });
    let shares = new Map([['east-a', .4]]);
    h.eastSeen = () => ({ orbitM: 2000, shares });
    const s = new StreamCity(h);
    expect(s.seenEastRow(here)).toBe('east-a');
    shares = new Map([['east-a', .4], ['r16', .05]]);
    expect(s.seenEastRow(here)).toBeNull();
    shares = new Map([['east-a', .4]]);
    h.needed = id => id === 'r16';
    expect(s.seenEastRow(here)).toBeNull();
  });

  it('swaps to the row the view has moved to, and leaves R16 under the target alone', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['east-a'] });
    h.eastSeen = () => ({ orbitM: 2000, shares: new Map([['east-b', .4]]) });
    const s = new StreamCity(h);
    expect(s.seenEastRow(here)).toBe('east-b');
    expect(s.mayBuildEast('east-b', here, 0)).toBe(false);
    s.tick(100);
    expect(unmounts.map(u => u[0])).toEqual(['east-a']);
    h.standsOn = id => id === 'r16';
    expect(s.seenEastRow(here)).toBeNull();
  });

  it('does not hold a row whose white is missing: the target could never leave the board for it', () => {
    const { h } = eastHost();
    h.standsOn = id => id === 'r16';
    h.whiteIn = () => false;
    const s = new StreamCity(h);
    expect(s.mayBuildEast('east-a', here, 0)).toBe(false); // row 1 still goes
    s.tick(0);
    expect(s.mayBuildEast('east-a', here, 10)).toBe(true);
  });

  it('sends R16 back once the target leaves it, with the east row already in', () => {
    const { h, unmounts } = eastHost({ mountedIds: ['r16', 'east-a'], wantedIds: ['r16'] });
    let standing = true;
    h.standsOn = id => standing && id === 'r16';
    const s = new StreamCity(h);
    s.tick(0);
    expect(unmounts).toEqual([]);
    standing = false;
    s.tick(1000);
    expect(unmounts.map(u => u[0])).toEqual(['r16']);
  });

  it('leaves everything alone when no east row asks', () => {
    const { h, unmounts } = eastHost();
    const s = new StreamCity(h);
    for (const t of [0, 6000, 12000]) s.tick(t);
    expect(unmounts).toEqual([]); // nothing over budget, no build waiting
  });
});

describe('StreamCity keeping east rows (High)', () => {
  const ids = ['east-a', 'east-b', 'east-c', 'east-d'];
  const rect = (i: number) => ({ minX: 1800, maxX: 3500, minZ: i * 800, maxZ: (i + 1) * 800 });
  const at = (id: string) => ({ x: 2500, z: ids.indexOf(id) * 800 + 400 });
  const r16Box = { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 };
  function high(mountedIds: string[], o: { baseMB?: number } = {}) {
    const mounted = new Map(mountedIds.map(id => [id, { group: new Group() }]));
    const camera = new PerspectiveCamera(22, 1.6);
    camera.position.set(2500, 300, 400);
    const unmounts: string[] = [];
    const view = { target: at('east-a'), orbitM: 500, shares: new Map<string, number>(), needed: [] as string[] };
    const inside = (r: { minX: number; maxX: number; minZ: number; maxZ: number }, p: { x: number; z: number }) => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;
    const boards = [{ id: 'r16', bounds: r16Box, floor: 'white' as const }, ...ids.map((id, i) => ({ id, bounds: rect(i), floor: 'white' as const }))];
    const h: StreamHost = {
      boards, mounted: () => mounted, camera, fogFar: () => 100, inShadow: () => false,
      needed: id => view.needed.includes(id), wanted: () => false, sceneGeometryMB: () => o.baseMB ?? 0,
      unmount: id => { unmounts.push(id); mounted.delete(id); },
      eastEvicts: ['r16', ...ids], eastRows: ids, eastCap: 3, target: () => view.target,
      eastSeen: () => ({ orbitM: view.orbitM, shares: view.shares }),
      standsOn: (id, p = view.target) => inside(boards.find(b => b.id === id)!.bounds, p),
      low: false,
    };
    /** Look at a row: the target on it and most of the screen. */
    const look = (s: StreamCity, id: string, now: number) => { view.target = at(id); view.shares = new Map([[id, .6]]); s.tick(now); };
    return { h, view, mounted, unmounts, look };
  }

  it('keeps the rows already built when another is asked for within the cap', () => {
    const { h, unmounts, look } = high(['east-a', 'east-b']);
    const s = new StreamCity(h);
    look(s, 'east-c', 0);
    expect(s.mayBuildEast('east-c', at('east-c'), 10)).toBe(true);
    s.tick(300);
    expect(unmounts).toEqual([]);
  });

  it('drops the least recently viewed row, and only once a fourth is asked for', () => {
    const { h, unmounts, look } = high(['east-a', 'east-b', 'east-c']);
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    look(s, 'east-b', 1000);
    look(s, 'east-a', 2000);
    look(s, 'east-c', 3000);
    expect(unmounts).toEqual([]);
    look(s, 'east-d', 4000);
    expect(s.mayBuildEast('east-d', at('east-d'), 4010)).toBe(false);
    s.tick(4300);
    expect(unmounts).toEqual(['east-b']);
    expect(s.mayBuildEast('east-d', at('east-d'), 4310)).toBe(true);
  });

  it('keeps them past the fog and over budget, and only the current one once zoomed right out', () => {
    const { h, view, unmounts, look } = high(['east-a', 'east-b'], { baseMB: 1000 });
    h.camera.position.set(2500, 300, -20000);
    const s = new StreamCity(h);
    for (const t of [0, 6000, 12000]) look(s, 'east-a', t);
    expect(unmounts).toEqual([]);
    view.orbitM = 6000;
    look(s, 'east-a', 13000);
    expect(unmounts).toEqual(['east-b']);
  });

  it('keeps none built on the full board, with the target off the strip', () => {
    const { h, view, unmounts, look } = high(['east-a', 'east-b']);
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    view.orbitM = 20000;
    view.target = { x: 0, z: 0 };
    view.shares = new Map([['east-a', .05]]);
    s.tick(1000);
    expect(unmounts.sort()).toEqual(['east-a', 'east-b']);
  });

  it('keeps a row the target is still within reach of, so it is not built again at once', () => {
    const { h, view, unmounts, look } = high(['east-a']);
    h.wanted = id => id === 'east-a';
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    view.orbitM = 6500;
    view.target = { x: 1700, z: 400 };
    view.shares = new Map();
    for (const t of [1000, 7000, 13000]) s.tick(t);
    expect(unmounts).toEqual([]);
  });

  it('comes down to one row while the target stands on R16', () => {
    const { h, view, unmounts, look } = high(['east-a', 'east-b', 'east-c']);
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    look(s, 'east-b', 1000);
    look(s, 'east-c', 2000);
    view.target = { x: 0, z: -6000 };
    view.shares = new Map();
    s.tick(3000);
    expect(unmounts).toEqual(['east-a', 'east-b']);
  });

  const weigh = (group: Group, mb: number) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Uint8Array(Math.round(mb * 1048576)), 1));
    group.add(new Mesh(geometry));
  };

  it('drops a heavy row before building beside it, and keeps a light one', () => {
    for (const [mb, gone] of [[heavyRowMB + 1, ['east-a']], [heavyRowMB - 1, []]] as const) {
      const { h, mounted, unmounts, look } = high(['east-a']);
      weigh(mounted.get('east-a')!.group, mb);
      const s = new StreamCity(h);
      look(s, 'east-a', 0);
      look(s, 'east-b', 1000);
      expect(s.mayBuildEast('east-b', at('east-b'), 1010)).toBe(gone.length === 0);
      s.tick(1300);
      expect(unmounts).toEqual(gone);
    }
  });

  it('drops only the heavy row when that also makes room under the cap', () => {
    const { h, mounted, unmounts, look } = high(['east-a', 'east-b']);
    h.eastCap = 2;
    weigh(mounted.get('east-b')!.group, heavyRowMB + 1);
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    look(s, 'east-b', 1000);
    look(s, 'east-c', 2000);
    expect(s.mayBuildEast('east-c', at('east-c'), 2010)).toBe(false);
    s.tick(2300);
    expect(unmounts).toEqual(['east-b']);
    expect(s.mayBuildEast('east-c', at('east-c'), 2310)).toBe(true);
  });

  it('drops no heavy row for looking at a row already built', () => {
    const { h, mounted, unmounts, look } = high(['east-a', 'east-b']);
    weigh(mounted.get('east-b')!.group, heavyRowMB + 1);
    const s = new StreamCity(h);
    look(s, 'east-b', 0);
    look(s, 'east-a', 1000);
    expect(s.mayBuildEast('east-a', at('east-a'), 1010)).toBe(true);
    s.tick(7000);
    expect(unmounts).toEqual([]);
  });

  it('has a row to leave while R16 is called for and two are still up, and never with a cap of one', () => {
    const { h, view, mounted, look } = high(['east-a', 'east-b']);
    h.eastCap = 2;
    h.unmount = () => { }; // the dissolve: still mounted until it ends
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    expect(s.rowToLeave()).toBe(false);
    view.target = { x: 0, z: -6000 };
    expect(s.rowToLeave()).toBe(true);
    mounted.delete('east-b');
    expect(s.rowToLeave()).toBe(false);
    mounted.set('east-b', { group: new Group() });
    h.eastCap = 1;
    expect(s.rowToLeave()).toBe(false);
  });

  it('adds no row past the cap beside needed ones', () => {
    const { h, view } = high(['east-a', 'east-b', 'east-c']);
    view.needed = ['east-a', 'east-b', 'east-c'];
    view.shares = new Map([['east-d', .6]]);
    view.target = at('east-d');
    expect(new StreamCity(h).seenEastRow(view.target)).toBeNull();
  });

  it('free (measurement): every row and R16 stay through heavy rows, R16, the full board and the budget', () => {
    const { h, view, mounted, unmounts, look } = high(['east-a', 'east-b', 'east-c'], { baseMB: 1000 });
    mounted.set('r16', { group: new Group() });
    for (const id of ['east-a', 'east-b', 'east-c']) weigh(mounted.get(id)!.group, heavyRowMB + 1);
    h.eastCap = Infinity;
    h.eastFree = true;
    h.camera.position.set(2500, 300, -20000);
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    look(s, 'east-d', 1000);
    expect(s.mayBuildEast('east-d', at('east-d'), 1010)).toBe(true);
    // On R16, then zoomed right out with the target off the strip.
    view.target = { x: 0, z: -6000 };
    view.shares = new Map();
    for (const t of [2000, 8000]) s.tick(t);
    expect(s.rowToLeave()).toBe(false);
    view.orbitM = 20000;
    view.target = { x: 0, z: 0 };
    for (const t of [14000, 20000]) s.tick(t);
    expect(unmounts).toEqual([]);
    expect(s.permits('r16')).toBe(false);
    expect(s.eastRules).toEqual({ cap: 'all', free: true });
  });

  it('free (measurement): the cap still sends the least recently viewed row, and only that', () => {
    const { h, mounted, unmounts, look } = high(['east-a', 'east-b', 'east-c']);
    mounted.set('r16', { group: new Group() });
    weigh(mounted.get('east-c')!.group, heavyRowMB + 1);
    h.eastFree = true;
    const s = new StreamCity(h);
    look(s, 'east-a', 0);
    look(s, 'east-b', 1000);
    look(s, 'east-c', 2000);
    look(s, 'east-d', 3000);
    s.mayBuildEast('east-d', at('east-d'), 3010);
    s.tick(3300);
    expect(unmounts).toEqual(['east-a']);
    expect(s.eastRules).toEqual({ cap: 3, free: true });
  });

  it('free (measurement): a row does not wait for the target to leave R16', () => {
    for (const free of [false, true]) {
      const { h } = high([]);
      h.eastFree = free;
      expect(new StreamCity(h).mayBuildEast('east-a', { x: 0, z: -6000 }, 0)).toBe(free);
    }
  });
});

describe('StreamCity keeping the pair at a row seam (Low)', () => {
  const ids = ['east-a', 'east-b', 'east-c', 'east-d'];
  const rect = (i: number) => ({ minX: 1800, maxX: 3500, minZ: i * 800, maxZ: (i + 1) * 800 });
  /** The east-b / east-c edge is z 1600. */
  const inB = { x: 2500, z: 1400 }, inC = { x: 2500, z: 1800 };
  function low(mountedIds: string[], target = inB, o: { low?: boolean } = {}) {
    const mounted = new Map(mountedIds.map(id => [id, { group: new Group() }]));
    const camera = new PerspectiveCamera(22, 1.6);
    camera.position.set(2500, 300, 400);
    const unmounts: string[] = [];
    const view = { target, orbitM: 500, shares: new Map<string, number>(), needed: [] as string[] };
    const boards = [{ id: 'r16', bounds: { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 }, floor: 'white' as const },
      ...ids.map((id, i) => ({ id, bounds: rect(i), floor: 'white' as const }))];
    const h: StreamHost = {
      boards, mounted: () => mounted, camera, fogFar: () => 100, inShadow: () => false,
      needed: id => view.needed.includes(id), wanted: () => false, sceneGeometryMB: () => 0,
      unmount: id => { unmounts.push(id); mounted.delete(id); },
      eastEvicts: ['r16', ...ids], eastRows: ids, eastCap: 2, target: () => view.target,
      eastSeen: () => ({ orbitM: view.orbitM, shares: view.shares }),
      standsOn: (id, p = view.target) => { const r = boards.find(b => b.id === id)?.bounds; return !!r && p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ; },
      low: o.low ?? true,
    };
    const build = (id: string) => mounted.set(id, { group: new Group() });
    return { h, view, mounted, unmounts, build, s: new StreamCity(h) };
  }
  const weigh = (group: Group, mb: number) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Uint8Array(mb * 1048576), 1));
    group.add(new Mesh(g));
  };

  it('builds the row across the nearest edge before the target gets there', () => {
    const { s, unmounts } = low(['east-b']);
    s.tick(0);
    expect(s.mayBuildEast('east-c', inB, 10)).toBe(true);
    s.tick(300);
    expect(unmounts).toEqual([]);
  });

  it('sends a third row out before the partner builds, not after', () => {
    const { s, unmounts } = low(['east-a', 'east-b']);
    s.tick(0);
    expect(s.mayBuildEast('east-c', inB, 10)).toBe(false);
    s.tick(300);
    expect(unmounts).toEqual(['east-a']);
    expect(s.mayBuildEast('east-c', inB, 310)).toBe(true);
  });

  it('keeps the place of a partner still to build when both are asked for', () => {
    const { s, unmounts } = low(['east-a']);
    s.tick(0);
    expect(s.mayBuildEast('east-b', inB, 10)).toBe(false);
    expect(s.mayBuildEast('east-c', inB, 10)).toBe(false);
    s.tick(300);
    expect(unmounts).toEqual(['east-a']);
    expect(s.mayBuildEast('east-b', inB, 310)).toBe(true);
    expect(s.mayBuildEast('east-c', inB, 310)).toBe(true);
  });

  it('keeps a heavy partner', () => {
    const { s, mounted, unmounts } = low(['east-b'], inC);
    weigh(mounted.get('east-b')!.group, heavyRowMB + 1);
    s.tick(0);
    expect(s.mayBuildEast('east-c', inC, 10)).toBe(true);
    s.tick(300);
    expect(unmounts).toEqual([]);
  });

  it('refuses a third row the view picks', () => {
    const { s, view } = low(['east-b', 'east-c']);
    view.shares = new Map([['east-d', .7]]);
    s.tick(0);
    expect(s.mayBuildEast('east-d', inB, 10)).toBe(false);
  });

  it('leaves High, and a target R16 or a wide view has claimed, as they were', () => {
    const high = low(['east-b'], inB, { low: false });
    high.s.tick(0);
    expect(high.s.mayBuildEast('east-c', inB, 10)).toBe(false);
    const crowded = low(['east-b']);
    crowded.view.needed = ['r16'];
    crowded.s.tick(0);
    expect(crowded.s.mayBuildEast('east-c', inB, 10)).toBe(false);
    const wide = low(['east-b']);
    wide.view.orbitM = 6000;
    wide.s.tick(0);
    expect(wide.s.mayBuildEast('east-c', inB, 10)).toBe(false);
  });

  it('holds one east row, not the pair, while row 1 is in reach', () => {
    const { h, s, unmounts } = low(['east-b']);
    h.eastEvicts = ['r16', 'summerhill-north', ...ids];
    h.wanted = id => id === 'summerhill-north';
    s.tick(0);
    // Without row 1 this builds (the partner across the edge); beside it, it would be three boards.
    expect(s.mayBuildEast('east-c', inB, 10)).toBe(false);
    expect(unmounts).toEqual([]);
  });

  it('holds no pair while a needed row outside it would make three', () => {
    const { s, view } = low(['east-a', 'east-b']);
    view.needed = ['east-a'];
    s.tick(0);
    expect(s.mayBuildEast('east-c', inB, 10)).toBe(false);
  });
});
