import { timed } from '../core/mount-profile';
/**
 * The road ink along an east row's western edge (behind ?east=1). Each board's pack cuts its roads
 * at the shared edge and paints only its own runs, so a road beside or across the edge loses the
 * part of its stroke that the other board's run would have covered. Here each ground map is given
 * that part: a strip along the edge is painted twice, with the board's own runs and with both
 * boards', and the pixels that differ are copied onto the board. Nothing else on the map changes,
 * and the packs stay as they are.
 */
import type { CanvasTexture } from 'three';
import { groundMap } from '../terrain/ground-map';
import type { TerrainCity } from '../terrain/transport-data';
import type { TerrainQuality } from '../terrain/surface';

/** Metres each side of the edge: past the widest road's half width. */
export const SEAM_REACH_M = 12;

/** The two boards whose packs sit outside square-board/ (S9 and S10 stand on them). */
const PACK_DIR: Record<string, string> = { king: 'king-memorial', auburn: 'sweet-auburn' };

type Roads = TerrainCity['roads'];
type Side = { id: string; area: { bounds: TerrainCity['bounds']; board: { material: unknown } } };

/** The runs that can put ink within reach of the line x. */
export function seamRoads(roads: Roads, x: number, reach = SEAM_REACH_M): Roads {
  return roads.filter(r => r.pts.some(p => p[0] >= x - reach * 2) && r.pts.some(p => p[0] <= x + reach * 2));
}

const groundCanvas = (side: Side) => {
  const map = (side.area.board.material as { map?: CanvasTexture | null }).map;
  return map && map.image instanceof HTMLCanvasElement ? { map, canvas: map.image } : undefined;
};

/** `west` and `east` share a stretch of the edge x = east.minX. Returns the undo. */
export async function healEastSeam(root: string, west: Side, east: Side, quality: TerrainQuality, still: () => boolean) {
  const x = east.area.bounds.minX;
  // Only the edge the two share: S6 is shorter than Midtown south, S7 and S10 reach past their parents.
  const minZ = Math.max(west.area.bounds.minZ, east.area.bounds.minZ), maxZ = Math.min(west.area.bounds.maxZ, east.area.bounds.maxZ);
  const [westRoads, eastRoads] = await Promise.all([west, east].map(async ({ id }) => {
    // Both contexts were fetched to mount the boards, so take the cached copy: a lost connection
    // after that mustn't leave the seam unrepaired.
    const response = await fetch(`${root}/scene/${PACK_DIR[id] ?? 'square-board/' + id}/context.json`, { cache: 'force-cache' });
    if (!response.ok) throw Error(`${id} context ${response.status}`);
    const text = await response.text();
    return timed('decode|seam-context', () => seamRoads((JSON.parse(text) as TerrainCity).roads, x));
  }));
  if (!still()) return undefined;
  return timed('setup|healEastSeam', () => {
  const strip = (roads: Roads) => {
    const data = { bounds: { minX: x - SEAM_REACH_M, maxX: x + SEAM_REACH_M, minZ, maxZ }, roads, ground: [], buildings: [], rail: [] };
    const texture = groundMap(data as unknown as TerrainCity, quality);
    const canvas = texture.image as HTMLCanvasElement;
    texture.dispose();
    return { canvas, pixels: canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height) };
  };
  const undo: (() => void)[] = [];
  for (const [side, own, other] of [[west, westRoads, eastRoads], [east, eastRoads, westRoads]] as const) {
    const target = groundCanvas(side);
    if (!target) continue;
    const alone = strip(own), both = strip([...own, ...other]);
    // Keep only what the neighbour's runs changed; the rest of the board's paint stays.
    const a = alone.pixels.data, b = both.pixels.data;
    for (let i = 0; i < b.length; i += 4) if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) b[i + 3] = 0;
    both.canvas.getContext('2d')!.putImageData(both.pixels, 0, 0);
    const { bounds } = side.area, { canvas, map } = target;
    const perM = canvas.width / (bounds.maxX - bounds.minX);
    const left = (x - SEAM_REACH_M - bounds.minX) * perM, width = SEAM_REACH_M * 2 * perM;
    const from = Math.max(0, Math.floor(left)), to = Math.min(canvas.width, Math.ceil(left + width));
    const ctx = canvas.getContext('2d')!;
    const perZ = canvas.height / (bounds.maxZ - bounds.minZ);
    const top = (minZ - bounds.minZ) * perZ, height = (maxZ - minZ) * perZ;
    const first = Math.max(0, Math.floor(top)), end = Math.min(canvas.height, Math.ceil(top + height));
    const before = ctx.getImageData(from, first, to - from, end - first);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(both.canvas, left, top, width, height);
    ctx.restore();
    map.needsUpdate = true;
    undo.push(() => {
      ctx.putImageData(before, from, first);
      map.needsUpdate = true;
    });
  }
  return () => { for (const step of undo) step(); };
  });
}
