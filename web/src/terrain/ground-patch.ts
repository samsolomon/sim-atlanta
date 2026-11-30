import { bakeBytes, yieldPrint } from './ground-bake';
import groundBakeCode from './bake-code';
import type { GroundPatch, GroundYield, PatchCapture } from './surface-build';

/**
 * Ground patch files (road kit 4): the faces a set of cut yields carves, clipped by `pnpm data:grade`
 * and taken as built by the browser (surface-build GroundPatch). One file per area and tier:
 *
 *   u32 header bytes, header JSON { version, code, yieldPrint, blocks: [k, print, corners][] },
 *   i32 corners (all blocks in order), f32 xyz (new vertices), i32 node (lowered node or -1).
 *
 * A file made by other terrain code (bake-code.ts), or whose print (patchPrint) differs from the yields
 * the browser computed, is not used at all; a block
 * whose print differs is clipped there (surface-build blockPrint).
 */
export const PATCH_VERSION = 2;

/** yieldPrint, plus each floor's design height and its answer over a non-zero original ground
 * (yieldPrint probes over 0 only): a floor that scales or eases the original changes the print. */
export function patchPrint(yields: readonly GroundYield[]) {
  let h = yieldPrint(yields) >>> 0;
  const add = (v: number) => { const f = new Float64Array([v]), u = new Uint32Array(f.buffer); for (const w of u) { h ^= w; h = Math.imul(h, 16777619) >>> 0; } };
  for (const y of yields) {
    let cx = 0, cz = 0;
    for (const [x, z] of y.ring) { cx += x / y.ring.length; cz += z / y.ring.length; }
    for (const [x, z] of [...y.ring, [cx, cz] as const]) for (const o of [undefined, 37.25, -12.5]) {
      let v: number; try { v = y.floor(x, z, o); } catch { v = -1e300; } add(v);
    }
  }
  return h;
}
export const patchFile = (quality: 'low' | 'high') => `ground-patch-${quality}.bin.gz`;

export function encodePatch(capture: PatchCapture, yields: readonly GroundYield[]) {
  const xyz: number[] = [], node: number[] = [], corners: number[] = [], seen = new Map<number, number>();
  const blocks: [number, number, number][] = [];
  for (const [k, { print, corners: cs }] of [...capture].sort((a, b) => a[0] - b[0])) {
    for (const c of cs) {
      if ('node' in c) { corners.push(-1 - c.node); continue; }
      // One vertex per vertex of the capture: two at the same point keep their own normals.
      let i = seen.get(c.id);
      if (i === undefined) { seen.set(c.id, i = node.length); xyz.push(...Float32Array.from(c.xyz)); node.push(c.lowered ?? -1); }
      corners.push(i);
    }
    blocks.push([k, print, cs.length]);
  }
  const header = new TextEncoder().encode(JSON.stringify({ version: PATCH_VERSION, code: groundBakeCode, yieldPrint: patchPrint(yields), blocks }));
  const pad = (4 - (header.length % 4)) % 4;
  const out = new Uint8Array(4 + header.length + pad + 4 * (corners.length + xyz.length + node.length));
  const dv = new DataView(out.buffer);
  dv.setUint32(0, header.length + pad, true);
  out.set(header, 4);
  for (let i = 0; i < pad; i++) out[4 + header.length + i] = 0x20;
  let at = 4 + header.length + pad;
  for (const v of corners) { dv.setInt32(at, v, true); at += 4; }
  for (const v of xyz) { dv.setFloat32(at, v, true); at += 4; }
  for (const v of node) { dv.setInt32(at, v, true); at += 4; }
  return out;
}

/** The patch for these yields, or null when the file was made for others. */
export function decodePatch(bytes: Uint8Array, yields: readonly GroundYield[]): GroundPatch | null {
  // Anything else (a dev server's index.html for a missing file, a truncated download) is no patch.
  try { return decode(bytes, yields); } catch { return null; }
}

function decode(bytes: Uint8Array, yields: readonly GroundYield[]): GroundPatch | null {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hl = dv.getUint32(0, true);
  if (bytes.byteLength < 4 + hl) return null;
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + hl))) as { version: number; code: string; yieldPrint: number; blocks: [number, number, number][] };
  // Made by other clipping code (the terrain module's fingerprint, as bakes carry): clipped here.
  if (header.version !== PATCH_VERSION || header.code !== groundBakeCode || header.yieldPrint !== patchPrint(yields)) return null;
  const total = header.blocks.reduce((a, b) => a + b[2], 0);
  let at = 4 + hl;
  if ((bytes.byteLength - at - 4 * total) % 16 || bytes.byteLength - at < 4 * total) return null;
  const corners = new Int32Array(total);
  for (let i = 0; i < total; i++, at += 4) corners[i] = dv.getInt32(at, true);
  const n = (bytes.byteLength - at) / 16;
  const xyz = new Float32Array(3 * n), node = new Int32Array(n);
  for (let i = 0; i < 3 * n; i++, at += 4) xyz[i] = dv.getFloat32(at, true);
  for (let i = 0; i < n; i++, at += 4) node[i] = dv.getInt32(at, true);
  const blocks = new Map<number, { print: number; faces: Int32Array }>();
  let o = 0;
  for (const [k, print, count] of header.blocks) { blocks.set(k, { print, faces: corners.subarray(o, o + count) }); o += count; }
  return { yields: new WeakSet(yields), blocks, xyz, node };
}

/** The area's patch bytes (gunzipped), or null when it has none or it cannot be read: the browser
 * then clips the site's yields itself (patchStats counts the blocks either way). */
export async function readGroundPatch(dir: string, quality: 'low' | 'high', signal?: AbortSignal): Promise<Uint8Array | null> {
  let r: Response;
  try { r = await fetch(`${dir}/${patchFile(quality)}`, { signal }); } catch (e) { if (signal?.aborted) throw e; return null; }
  if (!r.ok) return null;
  try { return new Uint8Array(await bakeBytes(r)); } catch (e) { if (signal?.aborted) throw e; return null; }
}
