/**
 * Baked downtown streets (start-up increment 1b, docs/scaling-plan-v3.md §6): `pnpm data:bake` runs
 * City's downtown build in Node (city/downtown-bake.node.ts) and stores what the surface transport's
 * draw phase leaves (terrain/transport.ts BakedTransport) per tier. The page fetches it while it
 * builds, checks it, and the streets-and-freight stage adopts it instead of drawing: on the A16 that
 * stage was a 1.3 s main-thread task.
 *
 * The check is a print of the transport's inputs as this page has them, against the print stored
 * when baked: the code (downtown-bake-code.ts: every site source), the vignette data, the ground
 * grid (its sha256), and what is derived from the rest of the data before the streets: the ground's
 * openings, joins and yields (rings and floors), the covered-span plans, cut walls and east cut.
 * Anything different builds the streets in the browser as before (`downtownBakeStats.fallbacks`),
 * so a stale bake is slower, never wrong. `?bake=0` turns it off.
 *
 * Derived numbers are printed to 0.1 mm, and the drawn ground itself is not printed: Node and a
 * browser differ in the last bit of some Math results (trig in the rail alignments), and one such
 * bit can tip a near tie in the ground's tessellation (on 2026-12-08, 3 vertices moved 4 mm near
 * Garnett). So a bake made in Node can stand on ground a few millimetres from the browser's own at
 * a handful of vertices; it is never a different input.
 */
import type { BakedWalkway } from './walkways';
import type { GroundYield } from '../terrain/surface-build';
import code from './downtown-bake-code';
import { decodeBundle, encodeBundle } from '../terrain/bundle';
import { bakeBytes } from '../terrain/ground-bake';
import type { BakedTransport } from '../terrain/transport';

const MAGIC = 0x4b425444; // 'DTBK'
const VERSION = 3;

export const transportBakeFile = (quality: string) => `scene/downtown/transport-bake-${quality}.bin.gz`;

export interface DowntownBake { code: string; quality: string; print: number; walks: BakedWalkway[]; transport: BakedTransport }

/** For the perf summary and tests: whether the page took the bake, and why not when it didn't. */
export const downtownBakeStats = { fetched: false, adopted: false, fallbacks: 0, reason: '' as string };

/** Dev switches that change what the streets' draw phase draws (terrain/transport.ts devOff). */
export const DEV_DRAW_FLAGS = ['nomerge', 'nomitre', 'nomouth', 'nozl', 'nogore'] as const;

/** The page asks for no bake (`?bake=0`), or runs a variant the bake wasn't made with. */
export function downtownBakeOff(search = globalThis.location?.search ?? '') {
  const q = new URLSearchParams(search);
  // Variants that change what the draw phase leaves: unpacked attributes and unreleased builders.
  // A comparison visit needs the original streets, including all the faces under the slab.
  const devDraw = import.meta.env?.DEV && DEV_DRAW_FLAGS.some(k => q.has(k));
  return q.get('bake') === '0' || q.get('slab') === 'off' || !!devDraw || (q.has('perf') && (q.get('pack') === 'off' || q.get('release') === 'off'));
}

/** FNV-1a, fed numbers (as float64 bits), float32 arrays (as bits) and strings. */
export function printer() {
  let h = 2166136261;
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  const word = (w: number) => { h ^= w; h = Math.imul(h, 16777619) >>> 0; };
  return {
    number(v: number) { f[0] = v; word(u[0]); word(u[1]); return this; },
    floats(a: ArrayLike<number> & { buffer: ArrayBufferLike; byteOffset: number; length: number }) {
      const w = new Uint32Array(a.buffer, a.byteOffset, a.length);
      for (let i = 0; i < w.length; i++) word(w[i]);
      return this.number(a.length);
    },
    bytes(b: Uint8Array | null) { if (!b) return this.number(-1); for (let i = 0; i < b.length; i++) word(b[i]); return this.number(b.length); },
    text(s: string) { for (let i = 0; i < s.length; i++) word(s.charCodeAt(i)); return this.number(s.length); },
    get value() { return h; },
  };
}

/** A number to 0.1 mm: below that, Node and the browser may differ (see above). */
const tenth = (v: number) => Number.isFinite(v) ? Math.round(v * 1e4) : String(v);
/** Plain data as JSON, its numbers to 0.1 mm. */
export const quantized = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'number' ? tenth(x) : x) ?? '';

/** The ground's yields as the print reads them: flags, ring, and the floor at each corner and the middle. */
function yieldsText(yields: readonly GroundYield[]) {
  return quantized(yields.map(y => {
    let cx = 0, cz = 0;
    for (const [x, z] of y.ring) { cx += x / y.ring.length; cz += z / y.ring.length; }
    const floor = (x: number, z: number) => { try { return y.floor(x, z, 0); } catch { return null; } };
    return [(y.grade ? 1 : 0) + (y.conformEdges ? 2 : 0) + (y.crisp ? 4 : 0), y.ring, [...y.ring, [cx, cz] as const].map(([x, z]) => floor(x, z))];
  }));
}

/** What the downtown ground was made from, as the streets stage sees it. */
export interface GroundInputs {
  gridSha256: string; openings: unknown; join: unknown; yields: readonly GroundYield[];
  /** The pipeline ground patch applied to it (terrain/ground-patch.ts), as fetched, or null. */
  patch?: Uint8Array | null;
}

/**
 * The print of what the downtown transport is built from. `vignette` is vignette.json's text, as
 * fetched; `extra` is the rest of the inputs as plain data (covered-span plans, cut walls, east cut).
 */
export function transportPrint(quality: string, vignette: string, ground: GroundInputs, extra: unknown) {
  return printer().text(code).text(quality).text(vignette).text(ground.gridSha256)
    .text(quantized({ openings: ground.openings, join: ground.join ?? null })).text(yieldsText(ground.yields))
    .bytes(ground.patch ?? null)
    .text(quantized(extra)).value;
}

// Only the slab's hidden triangles differ from the deck that vehicles read.
// Send the whole deck once and the triangle numbers to collapse for drawing.
type StoredMesh = Omit<BakedTransport['meshes'][number], 'whole'> & { hidden?: Uint32Array };
type StoredBake = Omit<DowntownBake, 'transport'> & {
  transport: Omit<BakedTransport, 'meshes'> & { meshes: StoredMesh[] };
};

export function encodeDowntownBake(bake: DowntownBake) {
  const meshes: StoredMesh[] = bake.transport.meshes.map(({ whole, ...mesh }) => {
    if (!whole) return mesh;
    const hidden: number[] = [];
    const a = new Uint32Array(whole.buffer, whole.byteOffset, whole.length);
    const b = new Uint32Array(mesh.pos.buffer, mesh.pos.byteOffset, mesh.pos.length);
    if (a.length !== b.length || a.length % 9) throw Error('Mismatched deck triangles');
    for (let i = 0; i < a.length; i += 9) {
      let changed = false;
      for (let j = 0; j < 9; j++) if (a[i + j] !== b[i + j]) changed = true;
      if (!changed) continue;
      for (let j = 0; j < 9; j++) {
        if (b[i + j] !== a[i + j % 3]) throw Error('Hidden deck face was not collapsed to its first vertex');
      }
      hidden.push(i / 9);
    }
    return { ...mesh, pos: whole, hidden: Uint32Array.from(hidden) };
  });
  return encodeBundle(MAGIC, VERSION, { ...bake, transport: { ...bake.transport, meshes } });
}

export function decodeDowntownBake(buffer: ArrayBuffer): DowntownBake | null {
  const bake = decodeBundle<StoredBake>(buffer, MAGIC, VERSION);
  if (!bake) return null;
  const meshes: BakedTransport['meshes'] = [];
  for (const { hidden, ...mesh } of bake.transport.meshes) {
    if (!hidden) { meshes.push(mesh); continue; }
    // The colours and other meshes already keep the bundle alive. Draw
    // from that buffer and let the separate uncut copy go after assembly.
    const pos = mesh.pos, whole = pos.slice();
    for (const t of hidden) {
      const i = t * 9;
      if (i + 9 > pos.length) return null;
      for (let j = 3; j < 9; j++) pos[i + j] = whole[i + j % 3];
    }
    meshes.push({ ...mesh, pos, whole });
  }
  return { ...bake, transport: { ...bake.transport, meshes } };
}

/** Fetch and decode this tier's bake, or null (none staged, another version, or a failed fetch). */
export async function fetchDowntownBake(dataRoot: string, quality: string, signal?: AbortSignal): Promise<DowntownBake | null> {
  if (downtownBakeOff()) { downtownBakeStats.reason = 'off'; return null; }
  try {
    const r = await fetch(`${dataRoot}/${transportBakeFile(quality)}`, { signal });
    if (!r.ok) { downtownBakeStats.reason = `no bake (${r.status})`; return null; }
    const bake = decodeDowntownBake(await bakeBytes(r));
    if (!bake) { downtownBakeStats.reason = 'unreadable bake'; return null; }
    downtownBakeStats.fetched = true;
    if (bake.quality !== quality || bake.code !== code) { downtownBakeStats.reason = bake.quality !== quality ? 'other tier' : 'other code'; return null; }
    return bake;
  } catch (error) {
    signal?.throwIfAborted();
    downtownBakeStats.reason = `fetch failed: ${String(error)}`;
    return null;
  }
}

/** The bake's transport when its print matches this page's inputs, else null (counted as a fallback). */
export function checkedTransport(bake: DowntownBake | null, print: () => number): BakedTransport | null {
  if (!bake) return null;
  if (bake.print !== print()) {
    downtownBakeStats.fallbacks++;
    downtownBakeStats.reason = 'different inputs';
    if (import.meta.env?.DEV) console.warn('Baked downtown streets fell back to the in-browser build: different inputs');
    return null;
  }
  downtownBakeStats.adopted = true;
  downtownBakeStats.reason = '';
  return bake.transport;
}
