import { readFileSync } from 'node:fs';
import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3, type BufferGeometry } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { freedomParkwayGround } from '../terrain/freedom-parkway';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { createSurfaceTransport } from '../terrain/transport';
import { runSync } from '../core/slice';
import type { TerrainCity } from '../terrain/transport-data';
import { farGround, farGroundAt, farRow } from './east-far';
import { farParkway } from './east-far-parkway';
import type { PlaceholderAreaData } from './placeholder-data';
import { auburnTransport } from './sweet-auburn-transport';

const SEAM_Z = -1300, ZERO = 323.8;
type Row = 'east-s7' | 'east-s8';

const load = (row: Row) => {
  const directory = new URL(`../../../pipeline/prototypes/square-board/${row}/`, import.meta.url);
  const read = (name: string) => readFileSync(new URL(name, directory));
  const manifest = JSON.parse(read('ground.json').toString());
  const grid = new GroundGrid(manifest, freedomParkwayGround(manifest, Uint8Array.from(read('ground.i16')).buffer));
  const context: TerrainCity = JSON.parse(read('context.json').toString());
  return { grid, context };
};

/** A far row's data as placeholder.node.ts encodes it: the built ground every 40 m, just inside the row. */
const farData = (row: Row, bounds: TerrainCity['bounds'], height: (x: number, z: number) => number | null) => {
  const step = 40, cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1, rows = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  const ground = Int16Array.from({ length: cols * rows }, (_, i) => Math.round(10 * height(
    clamp(bounds.minX + (i % cols) * step, bounds.minX + .5, bounds.maxX - .5),
    clamp(bounds.minZ + Math.floor(i / cols) * step, bounds.minZ + .5, bounds.maxZ - .5))!));
  return { area: { id: row, ox: 2650, oz: SEAM_Z, bottomY: -60, bounds, ground: { cols, rows, step }, buildings: 0, ringVerts: 0, roofTris: 0 },
    ground, ringN: new Uint8Array(), y: new Int16Array(), xz: new Int16Array(), roof: new Uint8Array() } satisfies PlaceholderAreaData;
};

const meshOf = (geometry: BufferGeometry) => new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
const ray = new Raycaster(), down = new Vector3(0, -1, 0);
/** The highest surface of a geometry at (x, z). */
const topOf = (mesh: Mesh, x: number, z: number) => {
  ray.set(new Vector3(x, 100, z), down);
  return ray.intersectObject(mesh)[0]?.point.y ?? null;
};

// East S8's forks are 2,193 faces against 1,624 treads: in one step, about a second on a phone.
it('clips the bridge forks over many steps, for the far form and the built row alike', () => {
  const { grid, context } = load('east-s8');
  const surface = new GroundSurface(grid, 'low');
  const build = farParkway(context, (x, z) => surface.sampleScene(x, z), ZERO);
  let forks = 0;
  for (let r = build.next(); !r.done; r = build.next()) if (r.value === 'transport forks') forks++;
  expect(forks).toBeGreaterThan(20);
});

describe.each(['high', 'low'] as const)('Freedom Parkway in a far row beside a built one, %s', quality => {
  const rows = Object.fromEntries((['east-s7', 'east-s8'] as const).map(row => {
    const { grid, context } = load(row);
    const surface = new GroundSurface(grid, quality);
    const ground = Object.assign((x: number, z: number) => surface.sampleScene(x, z), { footingTerrain: surface });
    const transport = createSurfaceTransport(auburnTransport(context), grid, ground);
    surface.carve(transport.cutting);
    const data = farData(row, context.bounds, ground);
    const bridge = runSync(farParkway(context, (x, z) => farGroundAt(data, x, z), ZERO))!;
    const built = meshOf((transport.group.getObjectByName('Decks and embedded rails') as Mesh).geometry);
    return [row, { context, data, transport, built, bridge, far: meshOf(bridge) }];
  })) as unknown as Record<Row, { context: TerrainCity; data: PlaceholderAreaData; transport: ReturnType<typeof createSurfaceTransport>; built: Mesh; bridge: BufferGeometry; far: Mesh }>;
  afterAll(() => Object.values(rows).forEach(r => { r.transport.dispose(); r.bridge.dispose(); }));

  /** The x positions across the seam (every .25 m) where a mesh stands within 2 m of the Parkway. */
  const across = (mesh: Mesh, z: number) => {
    const out = new Map<number, number>();
    for (let x = 3015; x <= 3055; x += .25) {
      const y = topOf(mesh, x, z);
      if (y !== null) out.set(x, y);
    }
    return out;
  };

  it.each([['east-s7', 'east-s8', -1], ['east-s8', 'east-s7', 1]] as const)(
    'draws %s\'s decks to the seam, meeting %s with no gap or step', (farName, builtName, into) => {
      const far = across(rows[farName].far, SEAM_Z + into * .02);
      const built = across(rows[builtName].built, SEAM_Z - into * .02);
      // The westbound carriageway, cut on the slant. East of it is the eastbound deck, which stops at
      // the seam in S8 and is painted road in S7, built or far.
      const west = [...built].filter(([x]) => x >= 3022 && x < 3037.5);
      expect(west.length * .25).toBeGreaterThan(15);
      for (const [x, y] of west) {
        expect(far.get(x), `far deck at x ${x}`).toBeDefined();
        expect(Math.abs(far.get(x)! - y), `step at x ${x}`).toBeLessThan(.05);
      }
    });

  it.each(['east-s7', 'east-s8'] as const)('keeps far %s on its own side of the seam, standing on the far ground', row => {
    const { bridge, data, far } = rows[row];
    const position = bridge.getAttribute('position');
    expect(position.count).toBeGreaterThan(0);
    const b = data.area.bounds;
    // As in the built row, a parapet's outer face reaches up to 11 cm over the slanting seam.
    for (let i = 0; i < position.count; i++) {
      expect(position.getZ(i)).toBeGreaterThanOrEqual(b.minZ - .11);
      expect(position.getZ(i)).toBeLessThanOrEqual(b.maxZ + .11);
    }
    // The far ground never buries the deck beside the seam.
    const land = meshOf(farGround(data));
    for (let z = SEAM_Z - 24; z <= SEAM_Z + 24; z += 2) for (let x = 3015; x <= 3055; x += 1) {
      if (z < b.minZ + .02 || z > b.maxZ - .02) continue;
      const deck = topOf(far, x, z), ground = topOf(land, x, z)!;
      expect(farGroundAt(data, x, z)!).toBeCloseTo(ground, 1);
      if (deck !== null) expect(ground - deck, `ground over the deck at ${x},${z}`).toBeLessThan(.05);
    }
  });

  it('joins the row\'s one far draw', () => {
    const { data, bridge, context } = rows['east-s7'];
    const strip = context.bounds, colors = new Uint8Array();
    const plain = farRow(data, colors, strip), joined = farRow(data, colors, strip, ZERO, undefined, bridge);
    expect(joined.masses.index!.count).toBe(plain.masses.index!.count + bridge.index!.count);
    const layout = (g: BufferGeometry) => Object.entries(g.attributes).map(([name, a]) => [name, a.array.constructor.name, a.normalized]);
    expect(layout(bridge)).toEqual(layout(joined.masses));
    expect(layout(joined.masses)).toEqual(layout(plain.masses));
  });

  it('ends no far S8 deck in the air', () => {
    const { far, data } = rows['east-s8'];
    // The North Highland exit's east end stood about 5 m over the far ground, so it stays painted.
    expect(topOf(far, 2984, -1169)).toBeNull();
    // The two western landings are near enough the ground for the builder's toe walls (2.5 m).
    for (const [x, z] of [[2727.8, -1054.8], [2722.6, -1066.2]]) {
      const deck = topOf(far, x, z);
      expect(deck, `deck at ${x},${z}`).not.toBeNull();
      expect(deck! - farGroundAt(data, x, z)!).toBeLessThan(2.5);
    }
  });

  it('adds nothing to other rows', () => {
    const { context } = rows['east-s7'];
    expect(runSync(farParkway({ ...context, name: 'east-s6' } as TerrainCity, () => 0, ZERO))).toBeNull();
  });
});

