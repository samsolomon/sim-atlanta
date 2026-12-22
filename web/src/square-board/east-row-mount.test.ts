import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { staged } from '../terrain/step-budget';
import { addSection, bounds, disconnect, joins, neighbors, type Area, type Board, type TrafficArea } from './sections';

const data = new URL('../../public/data/', import.meta.url);
const bytes = (u: URL) => Uint8Array.from(readFileSync(u)).buffer;
const ready = staged(['north-band', 'north-corner', 'midtown-south', 'east-s6']);

it.skipIf(!ready)('mounts S6 on Midtown south, and unmounts it again leaving no trace', async () => {
  const ctx: object = new Proxy(function () { }, { get: () => ctx, apply: () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8'));
  const grid = new GroundGrid(manifest, bytes(new URL('scene/downtown/ground.i16', data)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    await addSection('north', mounted, 'low', signal, { eastRows: true });
    await addSection('midtown-south', mounted, 'low', signal, { eastRows: true });
    const parent = mounted.get('midtown-south') as TrafficArea;
    const join = neighbors['midtown-south'].indexOf('east-s6');
    // The wall on the east line is the tail of the parent's skirt, not a mesh of its own (no extra draw).
    const tail = parent.board.userData.skirtJoin as { index: number; mesh: { geometry: { drawRange: { count: number }; getAttribute(n: string): { count: number } } }; own: number };
    expect(parent.board.getObjectByName(`joining edge ${join}`)).toBeUndefined();
    expect(tail.index).toBe(join);
    expect(tail.mesh.geometry.getAttribute('position').count).toBeGreaterThan(tail.own);
    // Closed draws the whole skirt; open draws exactly the board's own faces, never fewer.
    const wall = () => {
      const { start, count } = tail.mesh.geometry.drawRange as unknown as { start: number; count: number };
      expect(start).toBe(0);
      expect([Infinity, tail.own]).toContain(count);
      // Open, it is culled by the board's own faces alone: the east edge no longer counts.
      const sphere = (tail.mesh.geometry as unknown as { boundingSphere: { center: { x: number }; radius: number } }).boundingSphere;
      expect(sphere.center.x + sphere.radius > 1700).toBe(count === Infinity);
      return count === Infinity;
    };
    expect(wall()).toBe(true);
    const ground = () => [Array.from(parent.board.geometry.getAttribute('position').array), Array.from(parent.board.geometry.index!.array)];
    const alone = ground(), probe: [number, number] = [1799, -2100], height = parent.terrainAt(...probe);

    await addSection('east-s6', mounted, 'low', signal, { eastRows: true });
    const row = mounted.get('east-s6') as TrafficArea;
    expect(wall()).toBe(false);
    expect(row.board.getObjectByName('joining edge')!.visible).toBe(false);
    // The two sides meet at the seam.
    for (let z = -2490; z < -1930; z += 40) expect(Math.abs(row.terrainAt(1800.01, z)! - parent.terrainAt(1799.99, z)!), `z ${z}`).toBeLessThan(0.15);
    // The parent can't go while the row stands on it.
    expect(() => disconnect(mounted, 'midtown-south')).toThrow(/east-s6/);

    disconnect(mounted, 'east-s6');
    row.dispose();
    expect(mounted.has('east-s6')).toBe(false);
    expect(wall()).toBe(true);
    expect(ground()).toEqual(alone);
    expect(parent.terrainAt(...probe)).toBe(height);

    await addSection('east-s6', mounted, 'low', signal, { eastRows: true });
    expect(wall()).toBe(false);
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);

const s7Ready = staged(['north-band', 'north-corner', 'midtown-south', 'east-s7']);

it.skipIf(!s7Ready)('mounts S7 on the north band, opening its second join to Midtown south and closing it when that leaves', async () => {
  const ctx: object = new Proxy(function () { }, { get: () => ctx, apply: () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8'));
  const grid = new GroundGrid(manifest, bytes(new URL('scene/downtown/ground.i16', data)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    await addSection('north', mounted, 'low', signal, { eastRows: true });
    await addSection('midtown-south', mounted, 'low', signal, { eastRows: true });
    await addSection('east-s7', mounted, 'low', signal, { eastRows: true });
    const west = mounted.get('midtown-south') as TrafficArea, row = mounted.get('east-s7') as TrafficArea;
    const parentWall = west.board.getObjectByName(`joining edge ${neighbors['midtown-south'].indexOf('east-s7')}`)!;
    const rowWall = row.board.getObjectByName('joining edge 1')!;
    expect([parentWall.visible, rowWall.visible]).toEqual([false, false]);
    // The church across x 1800 takes Midtown south's floor, though S7 stands on the north band.
    const church = row.connectorBoard.city.buildings.find(b => b.id.startsWith('osm:way:269871972'))!;
    expect(church.floorY).toBeTypeOf('number');
    for (let z = -1920; z < -1700; z += 40) expect(Math.abs(row.terrainAt(1800.01, z)! - west.terrainAt(1799.99, z)!), `z ${z}`).toBeLessThan(0.15);
    // Midtown south is not what S7 stands on, so it may leave, and S7 walls that stretch again.
    disconnect(mounted, 'midtown-south');
    west.dispose();
    expect(rowWall.visible).toBe(true);
    expect(row.board.getObjectByName('joining edge')!.visible).toBe(false);
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);

const freeReady = staged(['east-s1', 'east-s11']);

it.skipIf(!freeReady)('mounts S1 and S11 with no parent: the joining edge stays a wall, and it unmounts clean', async () => {
  const ctx: object = new Proxy(function () { }, { get: () => ctx, apply: () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8'));
  const grid = new GroundGrid(manifest, bytes(new URL('scene/downtown/ground.i16', data)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    for (const id of ['east-s1', 'east-s11'] as const) {
      await addSection(id, mounted, 'low', signal, { eastRows: true });
      const row = mounted.get(id) as TrafficArea;
      expect(mounted.has(neighbors[id][0])).toBe(false);
      // Nothing is mounted beside it, so the edge it shares with its parent stays walled.
      expect(row.board.getObjectByName('joining edge')!.visible).toBe(true);
      disconnect(mounted, id);
      row.dispose();
      expect(mounted.has(id)).toBe(false);
    }
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);

const s5Ready = staged(['north-band', 'north-corner', 'midtown-south', 'midtown-central', 'east-s5']);

it.skipIf(!s5Ready)("mounts S5 with Park Tavern's ground spill on its board", async () => {
  const gradient = { addColorStop() {} };
  const ctx: object = new Proxy(function () { }, { get: (_t, key) => key === 'createRadialGradient' ? () => gradient : ctx, apply: () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8'));
  const grid = new GroundGrid(manifest, bytes(new URL('scene/downtown/ground.i16', data)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    for (const id of ['north', 'midtown-south', 'midtown-central', 'east-s5'] as const) {
      await addSection(id, mounted, 'low', signal, { eastRows: true });
    }
    const board = (mounted.get('east-s5') as TrafficArea).board;
    expect((board.material as { customProgramCacheKey(): string }).customProgramCacheKey()).toMatch(/:lightmapped$/);
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);
