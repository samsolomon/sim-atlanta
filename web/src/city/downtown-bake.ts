/**
 * Baked downtown streets (start-up increment 1b, docs/scaling-plan-v3.md §6): `pnpm data:bake` runs
 * City's downtown build in Node (city/downtown-bake.node.ts) and stores what the surface transport's
 * draw phase leaves (terrain/transport.ts BakedTransport) per tier. The page fetches it while it
 * builds, checks it, and the streets-and-freight stage adopts it instead of drawing: on the A16 that
 * stage was a 1.3 s main-thread task.
 *
 * The check is a print of the transport's inputs as this page has them, against the print stored
 * when baked: the code (downtown-bake-code.ts: every site source), the vignette data, the drawn
 * ground (carved surface and bridge approaches, so every yield, join and patch), the covered-span
 * plans, cut walls and east cut. Anything different builds the streets in the browser as before
 * (`downtownBakeStats.fallbacks`), so a stale bake is slower, never wrong. `?bake=0` turns it off.
 */
import type * as THREE from 'three';
import code from './downtown-bake-code';
import { decodeBundle, encodeBundle } from '../terrain/bundle';
import { bakeBytes } from '../terrain/ground-bake';
import type { BakedTransport } from '../terrain/transport';

const MAGIC = 0x4b425444; // 'DTBK'
const VERSION = 1;

export const transportBakeFile = (quality: string) => `scene/downtown/transport-bake-${quality}.bin.gz`;

export interface DowntownBake { code: string; quality: string; print: number; transport: BakedTransport }

/** For the perf summary and tests: whether the page took the bake, and why not when it didn't. */
export const downtownBakeStats = { fetched: false, adopted: false, fallbacks: 0, reason: '' as string };

/** The page asks for no bake (`?bake=0`), or runs a variant the bake wasn't made with. */
export function downtownBakeOff(search = globalThis.location?.search ?? '') {
  const q = new URLSearchParams(search);
  // Variants that change what the draw phase leaves: unpacked attributes and unreleased builders.
  return q.get('bake') === '0' || (q.has('perf') && (q.get('pack') === 'off' || q.get('release') === 'off'));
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
    text(s: string) { for (let i = 0; i < s.length; i++) word(s.charCodeAt(i)); return this.number(s.length); },
    get value() { return h; },
  };
}

/** A geometry's positions, for the print (the drawn ground and its bridge approaches). */
const positions = (g: THREE.BufferGeometry | undefined) => g?.getAttribute('position')?.array as Float32Array | undefined;

/**
 * The print of what the downtown transport is built from. `vignette` is vignette.json's text, as
 * fetched; `extra` is the rest of the inputs as plain data (covered-span plans, cut walls, east cut).
 */
export function transportPrint(quality: string, vignette: string, surface: THREE.BufferGeometry, approaches: THREE.BufferGeometry | undefined, extra: unknown) {
  const p = printer().text(code).text(quality).text(vignette).floats(positions(surface)!);
  const a = positions(approaches);
  if (a) p.floats(a); else p.number(-1);
  return p.text(JSON.stringify(extra) ?? '').value;
}

export function encodeDowntownBake(bake: DowntownBake) { return encodeBundle(MAGIC, VERSION, bake); }
export function decodeDowntownBake(buffer: ArrayBuffer) { return decodeBundle<DowntownBake>(buffer, MAGIC, VERSION); }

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
