/**
 * The road ink along an east row's edges (behind ?east=1): its western one, and the ones it shares with
 * the rows above and below. Each board's pack cuts its roads at the shared edge and paints only its own runs, so a road beside or across the edge loses the
 * part of its stroke that the other board's run would have covered. Here each ground map is given
 * that part: a strip along the edge is painted twice, with the board's own runs and with both
 * boards', and the pixels that differ are copied onto the board. Nothing else on the map changes,
 * and the packs stay as they are.
 */
import type { BufferGeometry, CanvasTexture } from 'three';
import { nextFrame } from '../core/slice';
import { groundMap } from '../terrain/ground-map';
import type { TerrainCity } from '../terrain/transport-data';
import type { TerrainQuality } from '../terrain/surface';
import { rowJoinNormals } from './north-seam-ground';

/** Metres each side of the edge: past the widest road's half width. */
export const SEAM_REACH_M = 12;

/** The two boards whose packs sit outside square-board/ (S9 and S10 stand on them). */
const PACK_DIR: Record<string, string> = { king: 'king-memorial', auburn: 'sweet-auburn' };

type Roads = TerrainCity['roads'];
type Side = { id: string; area: { bounds: TerrainCity['bounds']; board: { material: unknown } } };
type NormalRow = { bounds: TerrainCity['bounds']; board: { geometry: BufferGeometry } };

/** Which way the edge runs: along x = v, or along z = v. */
type Axis = 0 | 1;

/** The runs that can put ink within reach of the line x = at (axis 0) or z = at (axis 1). */
export function seamRoads(roads: Roads, at: number, reach = SEAM_REACH_M, axis: Axis = 0): Roads {
  return roads.filter(r => r.pts.some(p => p[axis] >= at - reach * 2) && r.pts.some(p => p[axis] <= at + reach * 2));
}

const groundCanvas = (side: Side) => {
  const map = (side.area.board.material as { map?: CanvasTexture | null }).map;
  return map && map.image instanceof HTMLCanvasElement ? { map, canvas: map.image } : undefined;
};

/** Put `before` back wherever `now` still shows what a repair painted (`after`) over it. */
export function restoreOwn(now: Uint8ClampedArray, before: Uint8ClampedArray, after: Uint8ClampedArray) {
  for (let i = 0; i < now.length; i += 4) {
    const mine = (before[i] !== after[i] || before[i + 1] !== after[i + 1] || before[i + 2] !== after[i + 2])
      && now[i] === after[i] && now[i + 1] === after[i + 1] && now[i + 2] === after[i + 2];
    if (mine) for (let k = 0; k < 4; k++) now[i + k] = before[i + k];
  }
}

/**
 * `first` and `second` share a stretch of an edge: `second` lies east of `first`, or south of it.
 * Returns the undo. It paints a strip per frame, so a repair never holds one frame for all of them.
 */
export async function healEastSeam(root: string, first: Side, second: Side, quality: TerrainQuality, still: () => boolean, groundTrial?: import('../city/half-far-ground').HalfFarGround) {
  const a = first.area.bounds, b = second.area.bounds;
  const axis: Axis = a.maxX === b.minX ? 0 : 1;
  const at = axis ? b.minZ : b.minX;
  // Only the edge the two share: S6 is shorter than Midtown south, S7 and S10 reach past their parents.
  const from = axis ? Math.max(a.minX, b.minX) : Math.max(a.minZ, b.minZ), to = axis ? Math.min(a.maxX, b.maxX) : Math.min(a.maxZ, b.maxZ);
  const [firstRoads, secondRoads] = await Promise.all([first, second].map(async ({ id }) => {
    // Both contexts were fetched to mount the boards, so take the cached copy: a lost connection
    // after that mustn't leave the seam unrepaired.
    const response = await fetch(`${root}/scene/${PACK_DIR[id] ?? 'square-board/' + id}/context.json`, { cache: 'force-cache' });
    if (!response.ok) throw Error(`${id} context ${response.status}`);
    return seamRoads((await response.json() as TerrainCity).roads, at, SEAM_REACH_M, axis);
  }));
  const reach = SEAM_REACH_M;
  const area = axis ? { minX: from, maxX: to, minZ: at - reach, maxZ: at + reach } : { minX: at - reach, maxX: at + reach, minZ: from, maxZ: to };
  const strip = (roads: Roads, from: Side) => {
    const data = { bounds: area, roads, ground: [], buildings: [], rail: [] };
    // Some roads are styled by their row (the Eastside Trail, the Hulsey yard's lanes), so the strip
    // paints as the neighbour whose runs it brings over.
    const board = { name: from.id, bounds: from.area.bounds };
    const texture = groundMap(data as unknown as TerrainCity, quality, undefined, undefined, board as unknown as TerrainCity);
    const canvas = texture.image as HTMLCanvasElement;
    texture.dispose();
    return { canvas, pixels: canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height) };
  };
  const undo: (() => void)[] = [];
  const revert = () => { for (const step of undo) step(); };
  /** Whether both boards still stand after giving the thread back. */
  const resume = async () => {
    do { await nextFrame(); } while (groundTrial?.moving && still());
    return still();
  };
  for (const [side, own, other, neighbour] of [[first, firstRoads, secondRoads, second], [second, secondRoads, firstRoads, first]] as const) {
    if (!await resume()) { revert(); return undefined; }
    const target = groundCanvas(side);
    if (!target) continue;
    const alone = strip(own, neighbour);
    if (!await resume()) { revert(); return undefined; }
    const both = strip([...own, ...other], neighbour);
    if (!await resume()) { revert(); return undefined; }
    // Keep only what the neighbour's runs changed; the rest of the board's paint stays.
    const p = alone.pixels.data, q = both.pixels.data;
    for (let i = 0; i < q.length; i += 4) if (p[i] === q[i] && p[i + 1] === q[i + 1] && p[i + 2] === q[i + 2]) q[i + 3] = 0;
    both.canvas.getContext('2d')!.putImageData(both.pixels, 0, 0);
    // Reading and painting the board's canvas is its own step: with the compare above it ran 51 ms at 4x.
    if (!await resume()) { revert(); return undefined; }
    const { bounds } = side.area, { canvas, map } = target;
    if (groundTrial) {
      // Keep the road delta in world coordinates. Undo removes just this
      // layer even if the underlying board changed size in the meantime.
      undo.push(groundTrial.repair(side.area.board.material as object, dest => {
        const sx = dest.width / (bounds.maxX - bounds.minX), sz = dest.height / (bounds.maxZ - bounds.minZ);
        dest.getContext('2d')!.drawImage(both.canvas, (area.minX - bounds.minX) * sx, (area.minZ - bounds.minZ) * sz,
          (area.maxX - area.minX) * sx, (area.maxZ - area.minZ) * sz);
      }));
      continue;
    }
    const perX = canvas.width / (bounds.maxX - bounds.minX), perZ = canvas.height / (bounds.maxZ - bounds.minZ);
    const left = (area.minX - bounds.minX) * perX, width = (area.maxX - area.minX) * perX;
    const top = (area.minZ - bounds.minZ) * perZ, height = (area.maxZ - area.minZ) * perZ;
    const x0 = Math.max(0, Math.floor(left)), x1 = Math.min(canvas.width, Math.ceil(left + width));
    const z0 = Math.max(0, Math.floor(top)), z1 = Math.min(canvas.height, Math.ceil(top + height));
    const ctx = canvas.getContext('2d')!;
    const before = ctx.getImageData(x0, z0, x1 - x0, z1 - z0);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(both.canvas, left, top, width, height);
    ctx.restore();
    const after = ctx.getImageData(x0, z0, x1 - x0, z1 - z0);
    map.needsUpdate = true;
    // At a row's corner two repairs cross, so take back only the pixels this one still shows.
    undo.push(() => {
      const now = ctx.getImageData(x0, z0, x1 - x0, z1 - z0);
      restoreOwn(now.data, before.data, after.data);
      ctx.putImageData(now, x0, z0);
      map.needsUpdate = true;
    });
  }
  return revert;
}

/**
 * The ground of two east rows computes its own normals on each side of their edge, so the light steps
 * there. Call once a frame with the built rows, north to south: each touching pair shares its normals
 * (north-seam-ground.ts), and a pair that parts gets its own back.
 */
export function eastRowNormals() {
  const pairs = new Map<string, ReturnType<typeof rowJoinNormals>>();
  return (rows: readonly (NormalRow | undefined)[]) => {
    const seen = new Set<string>();
    for (let i = 0; i + 1 < rows.length; i++) {
      const north = rows[i], south = rows[i + 1];
      if (!north || !south || north.bounds.maxZ !== south.bounds.minZ) continue;
      const key = `${i}`;
      let pair = pairs.get(key);
      if (!pair) pairs.set(key, pair = rowJoinNormals(south.bounds.minZ));
      pair.sync(north.board.geometry, south.board.geometry);
      seen.add(key);
    }
    for (const [key, pair] of pairs) if (!seen.has(key)) { pair.reset(); pairs.delete(key); }
  };
}
