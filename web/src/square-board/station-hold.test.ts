import { stubGroundContext } from '../terrain/ground-canvas.node';
import { existsSync, readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { Mesh, type Object3D, Plane, Vector3 } from 'three';
import { brookwoodGrid } from '../city/brookwood';
import * as seam from '../city/north-seam-neighborhood';
import { mountStationFragments } from '../city/north-seam-neighborhood';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { staged } from '../terrain/step-budget';
import { addSection, bounds, joins, midtownRows, type Area, type Board, type TrafficArea } from './sections';

/**
 * R16's mount carves the yards of the seam buildings into the Station, which is already on screen.
 * Today's seam buildings have no yards, so one is given to them here: the drawn Station ground must
 * not change before the buildings appear, and an abandoned mount must put it back.
 */
const yard = vi.hoisted(() => ({ on: false, failLate: false, extra: null as number[][] | null }));
const CENTRE = [406, -5297] as const;
vi.mock('../city/residential', async importOriginal => {
  const actual = await importOriginal<typeof import('../city/residential')>();
  const { Group } = await import('three');
  return { ...actual, *buildResidential(...args: Parameters<typeof actual.buildResidential>) {
    const homes = yield* actual.buildResidential(...args);
    // The seam uses the combined footprints without a per-site finish callback.
    if (yard.on && !args[1] && args[6]) homes.buildYards = function* () { return ({ group: new Group(), dispose() { },
      yields: [{ ring: [[400, -5300], [412, -5300], [406, -5290]], floor: () => -200 },
        ...(yard.extra ? [{ ring: yard.extra, floor: () => -200 }] : [])] }) as never; };
    return homes;
  } };
});

// A step that throws after the seam cut, near the end of the mount.
vi.mock('../city/mayson-study', async importOriginal => {
  const actual = await importOriginal<typeof import('../city/mayson-study')>();
  return { ...actual, mountMayson: (...args: Parameters<typeof actual.mountMayson>) => {
    if (yard.failLate) throw Error('late mount step failed');
    return actual.mountMayson(...args);
  } };
});

const data = new URL('../../public/data/', import.meta.url);
const bytes = (u: URL) => Uint8Array.from(readFileSync(u)).buffer;
const ready = staged(['brookwood-station', 'r16']) && existsSync(new URL('scene/downtown/ground.json', data));

it.skipIf(!ready)('draws the Station uncut until R16 commits, and puts it back when the mount is abandoned', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8')), bytes(new URL('scene/downtown/ground.i16', data)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const options = { brookwood: async (...[m, b]: Parameters<typeof brookwoodGrid>) => brookwoodGrid(m, b) };
  try {
    vi.stubGlobal('location', { search: '?slice=0' });
    for (const row of ['north', ...midtownRows.slice(0, -1)] as const) await addSection(row, mounted, 'low', new AbortController().signal, options);
    const station = mounted.get('brookwood-station') as TrafficArea;
    // City clips each layer to its live board perimeter (city.ts clipScenery); a stand-in here.
    const perimeter = [new Plane(new Vector3(1, 0, 0), 5000)];
    const clip = (group: Object3D) => group.traverse(o => {
      const m = (o as Mesh).material;
      for (const mat of Array.isArray(m) ? m : m ? [m] : []) mat.clippingPlanes = perimeter;
    });
    mountStationFragments(station, 'low', clip);
    const drawn = () => [station.board.geometry.getAttribute('position').array, station.board.geometry.index!.array] as const;
    const original = drawn(), height = station.terrainAt(...CENTRE)!, carves = station.carved.length;
    // Low's far-board boxes: a seam carve lowers those over the cut; an abandoned mount puts them back.
    const farY0 = () => station.farBoxes.map(b => b.y0);
    const farBefore = farY0();
    // A second cut under one far box's centre, so the carve has a box to lower.
    const under = station.farBoxes.find(b => b.cz > -5690 && b.cz < -4910 && b.hx * b.hz > 50)!;
    yard.extra = [[under.cx - 3, under.cz - 3], [under.cx + 3, under.cz - 3], [under.cx, under.cz + 3]];
    let farLowered = false;
    const uncut = () => drawn()[0] === original[0] && drawn()[1] === original[1];

    // A mount in slices, looked at between frames as a visitor would see it.
    vi.stubGlobal('location', { search: '' });
    yard.on = true;
    let frame = () => { };
    vi.stubGlobal('requestAnimationFrame', (next: FrameRequestCallback) => setImmediate(() => { frame(); next(performance.now()); }));
    const abandon = new AbortController();
    // Frames drawn with the Station carved underneath, and how many of them showed it.
    let carvedFrames = 0, shownEarly = 0;
    const look = () => {
      if (farY0().some((y, i) => y < farBefore[i])) farLowered = true;
      if (station.terrainAt(...CENTRE)! >= height - 1) return;
      carvedFrames++;
      if (!uncut()) shownEarly++;
    };
    // Leave once the Station has been carved underneath.
    frame = () => { look(); if (carvedFrames === 3) abandon.abort(); };
    await expect(addSection('r16', mounted, 'low', abandon.signal, options)).rejects.toThrow();
    expect(carvedFrames).toBeGreaterThanOrEqual(3);
    expect(shownEarly, 'Station ground changed on screen mid-mount').toBe(0);
    expect(uncut()).toBe(true);
    expect(station.terrainAt(...CENTRE)).toBe(height);
    expect(station.carved.length).toBe(carves);
    expect(farBefore.length).toBeGreaterThan(0);
    expect(farLowered, 'the seam carve never lowered a far box, so this check proves nothing').toBe(true);
    expect(farY0()).toEqual(farBefore);

    // Close the generator explicitly at a completed Station cut, without draining it.
    const originalLayers = station.group.children.slice();
    const steps = seam.mountSeamBuildingsSteps;
    const close = vi.spyOn(seam, 'mountSeamBuildingsSteps').mockImplementation(function* (...args) {
      const work = steps(...args);
      for (;;) {
        const part = work.next();
        if (part.done) throw Error('missing Station cut');
        if (part.value === 'seam cut' && station.terrainAt(...CENTRE)! < height - 1) {
          work.return(undefined as never);
          throw Error('closed after Station cut');
        }
        yield part.value;
      }
    });
    frame = () => { };
    try {
      await expect(addSection('r16', mounted, 'low', new AbortController().signal, options)).rejects.toThrow('closed after Station cut');
    } finally { close.mockRestore(); }
    expect(station.terrainAt(...CENTRE)).toBe(height);
    expect(station.group.children.map(o => o.uuid)).toEqual(originalLayers.map(o => o.uuid));
    expect(uncut()).toBe(true);
    expect(farY0()).toEqual(farBefore);

    // A step that fails after the cut puts the Station back too.
    yard.failLate = true;
    frame = () => { };
    await expect(addSection('r16', mounted, 'low', new AbortController().signal, options)).rejects.toThrow('late mount step failed');
    yard.failLate = false;
    expect(uncut()).toBe(true);
    expect(station.terrainAt(...CENTRE)).toBe(height);
    expect(station.carved.length).toBe(carves);

    const stateBeforeR16 = (station.groundSurface as unknown as { carveState?: unknown }).carveState;
    // Looking north again mounts it, and the cut shows with the commit, not before.
    carvedFrames = 0;
    frame = look;
    await addSection('r16', mounted, 'low', new AbortController().signal, options);
    expect(carvedFrames).toBeGreaterThanOrEqual(3);
    expect(shownEarly, 'Station ground changed on screen mid-mount').toBe(0);
    expect(uncut()).toBe(false);
    expect(station.terrainAt(...CENTRE)!).toBeLessThan(height - 1);
    expect(station.carved.length).toBeGreaterThan(carves);

    // Unmounting R16 after its commit (streaming, docs/streaming-plan.md §4) puts the Station back
    // as if R16 had never mounted: the same ground values (new buffers), heights, carves and far boxes.
    const contents = () => [Array.from(drawn()[0]), Array.from(drawn()[1])];
    // The local carve's state (road-kit, #769) is part of the snapshot: an unmount restores it too.
    const carveState = () => (station.groundSurface as unknown as { carveState?: unknown }).carveState;
    const neverCut = [Array.from(original[0]), Array.from(original[1])];
    const r16 = mounted.get('r16') as TrafficArea;
    const stateAtCommit = carveState();
    r16.northMount!.disposeBuildings();
    r16.dispose(); mounted.delete('r16');
    expect(contents()).toEqual(neverCut);
    expect(carveState(), 'carve state not restored').toBe(stateBeforeR16);
    expect(stateAtCommit, "the seam carve left no carve state, so this check proves nothing").not.toBe(stateBeforeR16);
    expect(station.terrainAt(...CENTRE)).toBe(height);
    expect(station.carved.length).toBe(carves);
    expect(farY0()).toEqual(farBefore);

    // Mount it again, then carve the Station a second time (a third area): the kept snapshot is now
    // stale, so the unmount must leave the ground alone rather than undo the later carve too.
    await addSection('r16', mounted, 'low', new AbortController().signal, options);
    expect(station.terrainAt(...CENTRE)!).toBeLessThan(height - 1);
    const later: [number, number][] = [[300, -5300], [306, -5300], [303, -5294]];
    station.carve([{ ring: later, floor: () => -200 }]);
    const afterLater = contents();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => { });
    const again = mounted.get('r16') as TrafficArea;
    again.northMount!.disposeBuildings();
    again.dispose(); mounted.delete('r16');
    expect(warn.mock.calls.some(c => /Station ground changed/.test(String(c[0])))).toBe(true);
    warn.mockRestore();
    expect(contents()).toEqual(afterLater);
    // Remount for the clip checks below.
    await addSection('r16', mounted, 'low', new AbortController().signal, options);

    // Every seam layer, the Station's fragments and both rows' shared buildings with their yards,
    // carries the perimeter clip, so none compiles an unclipped copy of the houses' or yards' program.
    const seamMeshes: Mesh[] = [];
    for (const area of [station, mounted.get('r16')!]) area.group.traverse(o => {
      let p: Object3D | null = o;
      while (p && !/^(Station seam fragments|Shared seam buildings)/.test(p.name)) p = p.parent;
      if (p && (o as Mesh).isMesh) seamMeshes.push(o as Mesh);
    });
    expect(seamMeshes.some(m => m.parent?.name.startsWith('Shared seam buildings') || m.parent?.parent?.name.startsWith('Shared seam buildings'))).toBe(true);
    for (const mesh of seamMeshes) for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
      expect(mat.clippingPlanes, `${mesh.parent?.name} / ${mesh.name}`).toBe(perimeter);
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);
