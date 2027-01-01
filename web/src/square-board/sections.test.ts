import { stubGroundContext } from '../terrain/ground-canvas.node';
import { capitolTunnelGround } from '../terrain/capitol-tunnel';
import { capitolTunnelSlots } from '../terrain/capitol-tunnel';
import { slotPlanes } from '../terrain/openings';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { BufferGeometry, InstancedMesh } from 'three';
import { afterEach, beforeEach, expect, it, vi, type MockInstance } from 'vitest';
import { midtownBaseNavd88M, northLookM, SquareMosaic, type NorthView } from '../city/square-mosaic';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { addSection, bounds, midtownRows, connect, joins as allJoins, isEastRow, neighbors, seam, verifySeam, type Area, type Board } from './sections';

/** The joins a board has without ?east=1: its east-row joins come last, so the others keep their indices. */
const joins = (id: Board) => allJoins(id).filter((_, i) => !isEastRow(neighbors[id][i]));

import { buildEastRail, extendRail } from '../city/east-rail';
import { connectorTrafficRoutes } from '../city/connector-traffic-routes';
import { terrainAlignment } from '../city/terrain-rail';
import { alignment } from '../vignette/alignment';

const source = new URL('../../../pipeline/prototypes/', import.meta.url);
function file(id: Board, name: string) {
  const path = id === 'downtown' ? 'downtown-ground' : id === 'king' ? 'king-memorial/ground' : id === 'auburn' ? 'sweet-auburn/ground' : 'square-board/' + id;
  return readFileSync(new URL(path + '/' + name, source));
}
function grid(id: Board) {
  // Downtown carries the Capitol tunnel's north-east portals, as City's own grid does.
  const manifest = JSON.parse(file(id, 'ground.json').toString()), bytes = Uint8Array.from(file(id, 'ground.i16')).buffer;
  return new GroundGrid(manifest, id === 'downtown' ? capitolTunnelGround(manifest, bytes) : bytes);
}
const terrainUnavailable = /^.+ City terrain unavailable$/;
const fixtureFailure = /^\/(brookwood-camera|north-fail|notice-retry|notice-forget)\/scene\/square-board\/.* \((404|503)\)$/;
let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  const originalWarn = console.warn.bind(console);
  warn = vi.spyOn(console, 'warn').mockImplementation((message, ...args) => {
    const error = args[0];
    if (typeof message === 'string' && terrainUnavailable.test(message) &&
        error instanceof Error && fixtureFailure.test(error.message)) return;
    originalWarn(message, ...args);
  });
});
afterEach(() => {
  warn.mockRestore();
  vi.unstubAllGlobals();
});

it('follows both carriageways across seven boards with open northern underpasses and a concealed Capitol cap', () => {
  const cities = Object.values(bounds).map(bounds => ({ bounds, roads: [], buildings: [], rail: [] }));
  const routes = connectorTrafficRoutes(cities[0], cities.slice(1));
  for (const direction of ['northbound', 'southbound'] as const) {
    const through = routes.filter(r => {
      if (r.direction !== direction) return false;
      const ends = [r.line.pts[0][1], r.line.pts.at(-1)![1]].sort((a, b) => a - b);
      return ends[0] < -1699 && ends[1] > 1099;
    });
    expect(through.length).toBeGreaterThanOrEqual(5);
    expect(Math.max(...through.map(route => route.line.length))).toBeGreaterThan(3700);
    for (const route of through) {
      const owners = [...new Set(route.roads)];
      const civic = owners.filter(road => road.pts.some(([x, z]) => x > 350 && x < 405 && z < -1360 && z > -1440));
      expect(civic.length).toBeGreaterThan(0);
      expect(civic.every(road => !road.tunnel)).toBe(true);
    }
    // The south HOV ramp can take its own alignment beside the capped mainlines.
    expect(through.some(route => route.roads.some(road => road.tunnel &&
      road.pts.some(([, z]) => z > 815 && z < 842)))).toBe(true);
  }
});

it('rejects a mismatched interior node on the committed R16 to Brookwood Station seam', () => {
  const north = grid('r16'), station = grid('brookwood-station');
  const edge = seam('r16', 'brookwood-station');
  expect(edge).toEqual({ minX: -1000, maxX: 1800, z: -5700 });
  verifySeam(north, station, edge);

  const bytes = Uint8Array.from(file('r16', 'ground.i16')).buffer;
  const cells = new DataView(bytes);
  const { rows, cols, bounds, stepM } = north.manifest;
  const x = 400;
  const offset = 2 * ((rows - 1) * cols + (x - bounds.minX) / stepM);
  cells.setInt16(offset, cells.getInt16(offset, true) + 1, true);
  expect(() => verifySeam(new GroundGrid(north.manifest, bytes), station, edge)).toThrow(/400,-5700/);
});

const tunnelCuts = capitolTunnelSlots().map(slotPlanes);
const inTunnelCut = (x: number, z: number) => tunnelCuts.some(c => c.planes.slice(0, 4).every(p => p(x, 0, z) >= -0.01));
it.each(['high', 'low'] as const)('preserves all exterior and internal seam nodes and midpoints on %s', async quality => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const badCorner = Uint8Array.from(file('south-corner', 'ground.i16'));
  // x=1400 at z=640 is on the last tested neighbor (King), after the band's edges pass.
  new DataView(badCorner.buffer).setInt16(2 * 80, -32768, true);
  const manifest = JSON.parse(file('south-corner', 'ground.json').toString());
  manifest.sha256 = createHash('sha256').update(badCorner).digest('hex');
  let midtownUnavailable = true;
  let fault: 'checksum' | 'seam' | null = 'checksum';
  vi.stubGlobal('fetch', async (url: string) => {
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (id === 'midtown-south' && name === 'context.json' && midtownUnavailable) return new Response(null, { status: 503 });
    const data = Uint8Array.from(file(id as Board, name));
    if (id === 'north-band' && name === 'context.json') {
      const crowns = JSON.parse(readFileSync(new URL('expanded-canopy/crowns.json', source), 'utf8'));
      return Response.json({ ...JSON.parse(new TextDecoder().decode(data)),
        trees: crowns[id].trees.slice(0, 3), treeLowCount: 1 });
    }
    // The seams are a property of the ground; the Midtown rows' thousands of
    // buildings only slow this test down. Keep the two Brookwood fallbacks it checks.
    if (name === 'context.json' && midtownRows.some(row => row === id)) {
      const context = JSON.parse(new TextDecoder().decode(data));
      return Response.json({ ...context, buildings: context.buildings.filter((b: { id: string }, i: number) => i === 0 || b.id === 'osm:way:265350477') });
    }
    if (fault && id === 'south-corner') {
      if (name === 'ground.i16') return new Response(badCorner.buffer);
      if (fault === 'seam' && name === 'ground.json') return Response.json(manifest);
    }
    return new Response(data.buffer);
  });
  const mounted = new Map<Board, Area>();
  try {
    for (const id of ['downtown', 'king', 'auburn'] as const) {
      const g = grid(id), context = { bounds: bounds[id], buildings: [], roads: [], rail: [] };
      connect(mounted, new Map([[id, createDowntownTerrain(g, context, [], { quality, bottomY: -48, join: joins(id) })]]));
    }
    const signal = new AbortController().signal;
    function walls() {
      return [...mounted].flatMap(([id, area]) => joins(id).map((_, i) =>
        area.board.getObjectByName(i ? 'joining edge ' + i : 'joining edge')!.visible));
    }
    if (quality === 'low') {
      vi.stubGlobal('__CITY_STRIP__', true);
      await expect(addSection('midtown-south', mounted, quality, signal)).rejects.toThrow(/requires north-band/);
      // The direct path reaches the intentionally unavailable row without its parent.
      await expect(addSection('midtown-south', mounted, quality, signal, { standalone: true })).rejects.toThrow(/503/);
      await expect(addSection('east-s7', mounted, quality, signal, { standalone: true })).rejects.toThrow(/requires north-band/);
    }
    const originalWalls = walls();
    for (const error of [/checksum/, /1400,640/]) {
      // A seam that fails validation after the patches are built must dispose them all.
      const disposed = vi.spyOn(BufferGeometry.prototype, 'dispose');
      await expect(addSection('south', mounted, quality, signal)).rejects.toThrow(error);
      if (fault === 'seam') expect(disposed.mock.calls.length).toBeGreaterThan(20);
      disposed.mockRestore();
      expect([...mounted.keys()]).toEqual(['downtown', 'king', 'auburn']);
      expect(walls()).toEqual(originalWalls);
      fault = 'seam';
    }
    fault = null;
    for (const d of quality === 'high' ? ['north', 'south'] as const : ['south', 'north'] as const) {
      await addSection(d, mounted, quality, signal);
      if (mounted.size === 5) expect(mounted.has(d === 'north' ? 'south-corner' : 'north-corner')).toBe(false);
    }
    const trunks = mounted.get('north-band')!.scenery.children.find(
      mesh => mesh instanceof InstancedMesh && mesh.geometry.type === 'CylinderGeometry',
    ) as InstancedMesh;
    expect(trunks.count).toBe(quality === 'high' ? 3 : 1);
    const hasLeafMesh = (id: Board, geometry: string) => mounted.get(id)!.scenery.children.some(
      mesh => mesh instanceof InstancedMesh && mesh.geometry.type === geometry,
    );
    expect(hasLeafMesh('north-band', 'OctahedronGeometry')).toBe(true);
    expect(hasLeafMesh('downtown', 'DodecahedronGeometry')).toBe(true);
    let boardArea = 0;
    for (const [id, area] of mounted) {
      const b = bounds[id];
      boardArea += (b.maxX - b.minX) * (b.maxZ - b.minZ);
      for (const [i, edge] of joins(id).entries()) {
        // The north band's far edge is exterior. The south band's edge to row 1 is no join without south rows.
        const exterior = id === 'north-band' && 'z' in edge && edge.z === -1700;
        const wall = id === 'south-band' && 'z' in edge && edge.z === 1100 ? undefined : exterior;
        expect(area.board.getObjectByName(i ? 'joining edge ' + i : 'joining edge')?.visible).toBe(wall);
        // Without a join there, Low keeps its coarse ground along that edge (today's board).
        if (wall === undefined) continue;
        const vertical = 'x' in edge;
        for (let v = vertical ? edge.minZ : edge.minX; v <= (vertical ? edge.maxZ : edge.maxX); v += 2.5) {
          const x = vertical ? edge.x : v, z = vertical ? v : edge.z;
          // The Capitol tunnel's north-east mouths are cut across the z = 700 seam on both boards.
          if (inTunnelCut(x, z)) continue;
          const h = area.grid.sample(x, z)!;
          expect(area.groundAt(x, z)! + 323.8).toBeCloseTo(h, 4);
        }
      }
    }
    expect(boardArea).toBe(2800 ** 2);
    const north = mounted.get('north-band')!;
    const northWall = north.board.getObjectByName('joining edge 2')!;
    await expect(addSection('midtown-south', mounted, quality, signal)).rejects.toThrow(/503/);
    expect(northWall.visible).toBe(true);
    expect(mounted.size).toBe(7);
    midtownUnavailable = false;
    const added = await addSection('midtown-south', mounted, quality, signal);
    const tile = added.get('midtown-south')!;
    for (let x = -1000; x <= 1800; x += 2.5)
      expect(tile.groundAt(x, -1700)).toBeCloseTo(north.groundAt(x, -1700)!, 4);
    expect(tile.board.getObjectByName('joining edge')!.visible).toBe(false);
    expect(north.board.getObjectByName('joining edge 2')!.visible).toBe(false);
    for (const [index, id] of midtownRows.slice(1).entries()) {
      const previous = mounted.get(midtownRows[index])!;
      const row = (await addSection(id, mounted, quality, signal)).get(id)!;
      for (let x = -1000; x <= 1800; x += 2.5)
        expect(row.groundAt(x, row.bounds.maxZ)).toBeCloseTo(previous.groundAt(x, row.bounds.maxZ)!, 4);
      expect(previous.board.getObjectByName('joining edge 1')!.visible).toBe(false);
      expect(row.board.getObjectByName('joining edge')!.visible).toBe(false);
      const heights = new Int16Array(Uint8Array.from(file(id, 'ground.i16')).buffer);
      expect(heights.reduce((min, h) => Math.min(min, h), Infinity) * 0.1).toBeGreaterThan(midtownBaseNavd88M);
    }
    expect(mounted.size).toBe(13);
    expect(mounted.get('r16')!.bounds).toEqual({ minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 });
    const station = mounted.get('brookwood-station')!;
    for (const id of ['osm:way:265350477', 'osm:way:38978515']) {
      const fallback = station.group.getObjectByName(id)!;
      expect(fallback.visible).toBe(true);
      expect(fallback.children.length).toBeGreaterThan(0);
    }
  } finally { for (const area of mounted.values()) area.dispose(); }
// A deliberate thirteen-board integration test. It takes about 0.9 s alone; with three
// full suites running at once it reached 5.3 s, so it gets a measured budget rather
// than the 5 s default.
}, 20_000);

it('stops a direct R16 camera at a failed predecessor and resumes the pending target on retry', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const requested: string[] = [];
  let available = false;
  vi.stubGlobal('fetch', async (url: string) => {
    // Its own data root: a load left over from another test cannot touch this one's record.
    if (!url.startsWith('/brookwood-camera/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (name === 'context.json') {
      requested.push(id);
      if (!available && id === 'midtown-upper') return new Response(null, { status: 503 });
      // Camera routing depends on the boards, not their thousands of buildings.
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const mosaic = new SquareMosaic('/brookwood-camera', true);
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const target = { x: -81, z: -6100 };
  let reached: typeof target | undefined;
  const errors: string[] = [];
  const advance = () => mosaic.approach(0, 0, 'low', signal, (_, point) => { if (point) reached = point; }, d => errors.push(d));
  try {
    advance();
    expect(requested).toEqual([]);
    mosaic.remember(target.x, target.z);
    advance();
    // Await the loads themselves rather than polling against a wall-clock limit.
    await mosaic.idle();
    expect(errors).toEqual(['midtown-upper']);
    advance();
    expect(requested).toEqual(['north-band', 'north-corner', 'midtown-south', 'midtown-central', 'midtown-upper']);
    expect(mosaic.point(target.x, target.z).z).toBe(-3300);
    expect(reached).toBeUndefined();
    available = true;
    mosaic.cancelTarget();
    advance();
    mosaic.remember(target.x, target.z);
    advance();
    await mosaic.idle();
    expect(reached).toEqual(target);
    expect(requested.filter(id => midtownRows.some(row => row === id))).toEqual([
      'midtown-south', 'midtown-central', 'midtown-upper', 'midtown-upper', 'brookwood-south', 'brookwood-station', 'r16',
    ]);
  } finally { mosaic.dispose(); downtown.dispose(); }
});

it('leaves R16 out of the default full board until the camera looks north', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const requested: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('/north-look/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (name === 'context.json') {
      requested.push(id);
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const mosaic = new SquareMosaic('/north-look', true);
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const errors: string[] = [];
  // A far orbit keeps R16 unloaded even with the row in view; the mosaic applies the distance.
  const view = (orbitM: number, inView: boolean) => (): NorthView => ({ orbitM, inView: () => inView });
  const advance = (look: () => NorthView) =>
    mosaic.approach(400, -1500, 'low', signal, () => {}, d => errors.push(d), look);
  try {
    mosaic.requestFullBoard(false);
    advance(view(20_000, true));
    await mosaic.idle();
    advance(view(800, false));
    await mosaic.idle();
    expect(errors).toEqual([]);
    expect(requested).toContain('brookwood-station');
    expect(requested).not.toContain('r16');
    expect(mosaic.framedNorthEdge()).toBe(-5700);
    expect(mosaic.framedNorthEdge(true)).toBe(-6500);
    // The orbit can still travel into the unloaded row.
    expect(mosaic.northEdge).toBe(-6500);
    advance(view(northLookM, true));
    await mosaic.idle();
    expect(requested.filter(id => id === 'r16')).toEqual(['r16']);
    expect(mosaic.framedNorthEdge()).toBe(-6500);
  } finally { mosaic.dispose(); downtown.dispose(); }
}, 20_000);

it('loads R16 for a followed vehicle near it, from loads already under way, without moving the camera', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const requested: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('/north-seek/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (name === 'context.json') {
      requested.push(id);
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const publication: string[] = [];
  const mosaic = new SquareMosaic('/north-seek', true, undefined, direction => {
    if (direction === 'r16') publication.push('capture');
    return { prepare: () => undefined };
  });
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const reached: unknown[] = [];
  const train = { x: -81, z: -6100 };
  const follow = () => mosaic.approach(train.x, train.z, 'low', signal, (added, point) => {
    if (added.has('brookwood-station')) publication.push('Station');
    if (point) reached.push(point);
  }, () => {});
  // Schedule a competing approach after connect writes areas but before the mount callback.
  const set = mosaic.areas.set.bind(mosaic.areas);
  vi.spyOn(mosaic.areas, 'set').mockImplementation((id, area) => {
    const result = set(id, area);
    if (id === 'brookwood-station') queueMicrotask(() => {
      if (!mosaic.patches.has(id)) publication.push('gap');
      follow();
    });
    return result;
  });
  try {
    // The default full board is under way when the follow arrives.
    mosaic.requestFullBoard(false);
    mosaic.approach(400, -1500, 'low', signal, (_, point) => { if (point) reached.push(point); }, () => {});
    mosaic.seek(train);
    expect(mosaic.pending(train)).toBe(true);
    follow();
    await mosaic.idle();
    expect(publication).toEqual(['gap', 'Station', 'capture']);
    expect(requested.filter(id => id === 'r16')).toEqual(['r16']);
    expect(mosaic.areas.has('r16')).toBe(true);
    expect(mosaic.pending(train)).toBe(false);
    expect(reached).toEqual([]);
  } finally { mosaic.dispose(); downtown.dispose(); }
}, 20_000);

it.each(['north-band', 'midtown-upper', 'r16'])('stops waiting for a followed vehicle once %s fails to load', async broken => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('/north-fail/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (id === broken) return new Response(null, { status: 404 });
    if (name === 'context.json') {
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const mosaic = new SquareMosaic('/north-fail', true);
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const train = { x: -81, z: -6100 };
  const errors: string[] = [];
  const advance = () => mosaic.approach(train.x, train.z, 'low', signal, () => {}, d => errors.push(d));
  try {
    mosaic.seek(train);
    advance();
    expect(mosaic.pending(train)).toBe(true);
    await mosaic.idle();
    // City keeps asking every frame while it follows; the failed row stays failed.
    advance();
    await mosaic.idle();
    expect(errors).toEqual([broken === 'north-band' ? 'north' : broken]);
    expect(mosaic.areas.has('r16')).toBe(false);
    expect(mosaic.pending(train)).toBe(false);
  } finally { mosaic.dispose(); downtown.dispose(); }
}, 20_000);

const staged = new URL('../../public/data/', import.meta.url);
const railInputs = ['ga/routes.json', 'scene/downtown/scene.json', 'scene/king-memorial/corridor.json'];
it.skipIf(!railInputs.every(path => existsSync(new URL(path, staged))))('joins the existing guideway beds at the downtown–King edge within 2 cm', () => {
  const [routes, manifest, pack] = railInputs.map(path => JSON.parse(readFileSync(new URL(path, staged), 'utf8')));
  const downtown = grid('downtown'), king = grid('king');
  const zero = downtown.manifest.vertical.sceneZeroNavd88M;
  const id = 'marta:path:155177';
  const west = terrainAlignment(alignment(routes, manifest, bounds.downtown, id), id, manifest, downtown);
  const east = buildEastRail(extendRail(manifest, routes), routes, pack, (x, z) => {
    const h = king.sample(x, z);
    return h == null ? null : h - zero;
  }, zero);
  try {
    let lo = 0, hi = west.line.length;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (west.line.at(mid).x < bounds.king.minX) lo = mid;
      else hi = mid;
    }
    expect(west.line.at(lo).x).toBeCloseTo(bounds.king.minX, 5);
    expect(Math.abs(west.elev(lo) - east.bed(east.sSeam))).toBeLessThan(0.02);
  } finally { east.dispose(); }
});

it('retries only a failed row from the notice, where the last request stood, and never when none failed', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const requested: string[] = [];
  let available = false;
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('/notice-retry/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (name === 'context.json') {
      requested.push(id);
      if (!available && id === 'midtown-central') return new Response(null, { status: 503 });
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const mosaic = new SquareMosaic('/notice-retry', true);
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const errors: string[] = [];
  try {
    mosaic.retryFailed(); // nothing requested, nothing failed: no load
    expect(requested).toEqual([]);
    mosaic.remember(-81, -4000);
    mosaic.approach(0, 0, 'low', signal, () => {}, d => errors.push(d));
    await mosaic.idle();
    expect(errors).toEqual(['midtown-central']);
    expect(mosaic.areas.has('midtown-central')).toBe(false);
    available = true;
    mosaic.retryFailed();
    await mosaic.idle();
    expect(mosaic.areas.has('midtown-central')).toBe(true);
    expect(requested.filter(id => id === 'midtown-central')).toHaveLength(2);
    const before = requested.length;
    mosaic.retryFailed(); // no failures left
    await mosaic.idle();
    expect(requested.length).toBe(before);
    expect(warn.mock.calls.filter(([message]) => terrainUnavailable.test(message))).toEqual([
      ['midtown-central City terrain unavailable', expect.objectContaining({ message: expect.stringContaining('(503)') })],
    ]);
  } finally { mosaic.dispose(); downtown.dispose(); }
});

it('reports a failed row it stops asking for, so its notice and Retry go away', async () => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    if (!url.startsWith('/notice-forget/')) return new Response(null, { status: 404 });
    const [, id, name] = url.match(/square-board\/([^/]+)\/(.+)$/)!;
    if (name === 'context.json') {
      if (id === 'midtown-central') return new Response(null, { status: 503 });
      const context = JSON.parse(file(id as Board, name).toString());
      return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
    }
    return new Response(Uint8Array.from(file(id as Board, name)).buffer);
  });
  const mosaic = new SquareMosaic('/notice-forget', true);
  const downtown = createDowntownTerrain(grid('downtown'), {
    bounds: bounds.downtown, roads: [], rail: [], buildings: [],
  }, [], { quality: 'low', join: joins('downtown') });
  mosaic.areas.set('downtown', downtown);
  const signal = new AbortController().signal;
  const forgotten: string[] = [];
  mosaic.onForget = d => forgotten.push(d);
  try {
    mosaic.remember(-81, -4000);
    mosaic.approach(0, 0, 'low', signal, () => {}, () => {});
    await mosaic.idle();
    mosaic.approach(0, 0, 'low', signal, () => {}, () => {}); // still wanted: kept
    expect(forgotten).toEqual([]);
    mosaic.cancelTarget();
    mosaic.approach(0, 0, 'low', signal, () => {}, () => {}); // the camera gave the row up
    expect(forgotten).toEqual(['midtown-central']);
  } finally { mosaic.dispose(); downtown.dispose(); }
});

it('clears loading when capturing the row throws before any files are read', async () => {
  const mosaic = new SquareMosaic('/capture', true, undefined, () => { throw Error('capture failed'); });
  const failed: string[] = [];
  mosaic.remember(-81, -4000);
  mosaic.approach(0, 0, 'low', new AbortController().signal, () => {}, id => failed.push(id));
  await mosaic.idle();
  expect(failed).toContain('north');
  expect(mosaic.building).toBe(false);
});
