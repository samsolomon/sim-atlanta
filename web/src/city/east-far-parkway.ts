/**
 * Freedom Parkway's decks in the far forms of East S7 and S8 (docs/freedom-parkway.md). The z = -1300
 * seam cuts the northern bridge between the two rows, and a far row has no decks of its own, so the
 * built row's half stopped in mid-air beside it.
 *
 * The decks are drawn by the built rows' own builder, over the far ground, so their treads, parapets
 * and lines meet the neighbour's exactly. Only the two carriageways: the trail stays painted, and so
 * does the North Highland exit, whose east end would hang 5 m over the far ground.
 */
import * as THREE from 'three';
import type { Build } from '../core/slice';
import { EXIT_END, freedomParkway } from '../terrain/freedom-parkway';
import type { GroundGrid } from '../terrain/grid';
import { buildSurfaceTransport } from '../terrain/transport';
import type { TerrainCity } from '../terrain/transport-data';

/** The interchange's extent in x: its decks run from 2721 to 3052. */
const SPAN = { minX: 2680, maxX: 3080 };

/** The builder's loose triangles with shared corners stored once: about half the bytes a far row holds. */
export function welded(drawn: THREE.BufferGeometry) {
  const [position, normal, color] = ['position', 'normal', 'color'].map(name => drawn.getAttribute(name) as THREE.BufferAttribute);
  const seen = new Map<string, number>(), from: number[] = [], index = new Uint32Array(position.count);
  const key = (a: THREE.BufferAttribute, i: number) => `${a.array[3 * i]},${a.array[3 * i + 1]},${a.array[3 * i + 2]};`;
  for (let i = 0; i < position.count; i++) {
    const id = key(position, i) + key(normal, i) + key(color, i);
    let at = seen.get(id);
    if (at === undefined) { seen.set(id, at = from.length); from.push(i); }
    index[i] = at;
  }
  const geometry = new THREE.BufferGeometry();
  // The far masses' layout (float positions, byte normals and colours) whatever the builder left:
  // under ?perf&pack=off its normals and colours are floats, and merging them would zero them.
  const attribute = (a: THREE.BufferAttribute, Array: Float32ArrayConstructor | Int8ArrayConstructor | Uint8ArrayConstructor, normalized: boolean) => {
    const out = new THREE.BufferAttribute(new Array(from.length * 3), 3, normalized);
    from.forEach((i, k) => out.setXYZ(k, a.getX(i), a.getY(i), a.getZ(i)));
    return out;
  };
  geometry.setAttribute('position', attribute(position, Float32Array, false));
  geometry.setAttribute('normal', attribute(normal, Int8Array, true));
  geometry.setAttribute('color', attribute(color, Uint8Array, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}

/**
 * One row's decks as indexed, vertex-coloured triangles in world metres, laid out as the far form's
 * masses are, so they merge into that draw. Null away from the interchange. `ground` is the far
 * ground, which the abutment walls come down to.
 */
export function* farParkway(city: TerrainCity, ground: (x: number, z: number) => number | null, zero: number): Build<THREE.BufferGeometry | null> {
  // The builder adds whatever else stands in a city's bounds (S7's Fourth Ward Park), so it gets only the
  // interchange's own stretch of the row. The z edges stay the row's, where the decks are cut.
  const bounds = { ...city.bounds, minX: Math.max(city.bounds.minX, SPAN.minX), maxX: Math.min(city.bounds.maxX, SPAN.maxX) };
  const row = { name: 'freedom parkway', bounds, roads: [], buildings: [], rail: [] };
  const mapped = freedomParkway<TerrainCity>({ ...city, terrainTransport: { version: 1, roads: [], rail: [] } });
  const end = ({ pts }: { pts: readonly (readonly number[])[] }) => pts[pts.length - 1];
  const decks = mapped.terrainTransport!.roads.filter(r => r.slidesAtSeam && !(end(r)[0] === EXIT_END[0] && end(r)[1] === EXIT_END[1]));
  if (!decks.length) return null;
  const sample = (x: number, z: number) => { const y = ground(x, z); return y === null ? null : y + zero; };
  const grid = { manifest: { bounds, stepM: 5, vertical: { sceneZeroNavd88M: zero } }, sample } as unknown as GroundGrid;
  const transport = yield* buildSurfaceTransport({ ...row, terrainTransport: { version: 1, roads: decks, rail: [] } }, grid, ground);
  const drawn = (transport.group.getObjectByName('Decks and embedded rails') as THREE.Mesh).geometry;
  const geometry = welded(drawn);
  transport.dispose();
  return geometry;
}
