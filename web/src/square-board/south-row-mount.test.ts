import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { capitolTunnelGround } from '../terrain/capitol-tunnel';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain, foundation } from '../terrain/model';
import { staged } from '../terrain/step-budget';
import { addSection, bounds, disconnect, joins, type Area, type Board, type TrafficArea } from './sections';

const data = new URL('../../public/data/', import.meta.url);
const bytes = (u: URL) => Uint8Array.from(readFileSync(u)).buffer;
const ready = staged(['south-band', 'south-corner', 'summerhill-north']);
/** A building z 1100 clips in two, whose halves' own footings differ by 3 m. */
const SPLIT = 'osm:way:271168933';
/** Houses the seam cuts with too little past it to roof: 9 m², and 28 m² but under 4 m wide. */
const SLIVERS = ['osm:way:271021199', 'osm:way:271021625'];

it.skipIf(!ready)('mounts row 1 on the south band, and unmounts it again', async () => {
  const ctx: object = new Proxy(function () { }, { get: () => ctx, apply: () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(new URL(url.split('/data/')[1], data))); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', data), 'utf8'));
  const grid = new GroundGrid(manifest, capitolTunnelGround(manifest, bytes(new URL('scene/downtown/ground.i16', data))));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality: 'low', join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    await addSection('south', mounted, 'low', signal, { southRows: true });
    const band = mounted.get('south-band') as TrafficArea;
    // South band's join 2 faces row 1: an edge wall until the row mounts.
    const bandWall = () => band.board.getObjectByName('joining edge 2')!.visible;
    expect(bandWall()).toBe(true);

    // The south band's drawn ground, to compare once the row has come and gone.
    const ground = () => [Array.from(band.board.geometry.getAttribute('position').array), Array.from(band.board.geometry.index!.array)];
    const carveState = () => (band.groundSurface as unknown as { carveState?: unknown }).carveState;
    const alone = ground(), aloneState = carveState(), probe: [number, number] = [354, 1099], height = band.terrainAt(...probe);

    await addSection('summerhill-north', mounted, 'low', signal, { southRows: true });
    const row = mounted.get('summerhill-north') as TrafficArea;
    const rowWall = () => row.board.getObjectByName('joining edge')!.visible;
    expect(bandWall()).toBe(false);
    expect(rowWall()).toBe(false);

    // The row's half of the split building stands on the band's half's floor, not on its own footing.
    const half = (area: TrafficArea) => area.connectorBoard.city.buildings.find(b => b.id.split('/')[0] === SPLIT)!;
    const footing = (area: TrafficArea) => foundation(half(area).rings, area.groundAt, area.grid.manifest.stepM / 2)!;
    expect(Math.abs(footing(row) - footing(band)), 'the halves no longer differ, so this checks nothing').toBeGreaterThanOrEqual(2);
    expect(half(row).floorY).toBe(footing(band));

    // A house's sliver is left out, and its published half stays.
    const has = (area: TrafficArea, id: string) => area.connectorBoard.city.buildings.some(b => b.id.split('/')[0] === id);
    for (const id of SLIVERS) expect([has(band, id), has(row, id)], id).toEqual([true, false]);
    const published = new Set(band.connectorBoard.city.buildings.map(b => b.id.split('/')[0]));
    console.log('seam ids kept', row.connectorBoard.city.buildings.map(b => b.id.split('/')[0]).filter(id => published.has(id)).join(' '));

    disconnect(mounted, 'summerhill-north');
    row.dispose();
    expect(mounted.has('summerhill-north')).toBe(false);
    expect(bandWall()).toBe(true);
    // The band is as if the row had never mounted.
    expect(ground()).toEqual(alone);
    expect(carveState()).toBe(aloneState);
    expect(band.terrainAt(...probe)).toBe(height);

    // And again: a second visit mounts the same way.
    await addSection('summerhill-north', mounted, 'low', signal, { southRows: true });
    expect(bandWall()).toBe(false);
    expect(half(mounted.get('summerhill-north') as TrafficArea).floorY).toBe(footing(band));
  } finally {
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 120_000);
