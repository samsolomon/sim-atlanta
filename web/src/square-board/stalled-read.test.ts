/** A section file that stops mid-download (#1275), through the mosaic that owns the failed notice and Retry. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SquareMosaic } from '../city/square-mosaic';
import { capitolTunnelGround } from '../terrain/capitol-tunnel';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { bounds, isEastRow, joins, neighbors, type Area } from './sections';

const source = new URL('../../../pipeline/prototypes/', import.meta.url);
const file = (path: string) => Uint8Array.from(readFileSync(new URL(path, source)));
/** What the server sends for a file; `null` is the committed file, whole. */
let serve: (name: string, signal?: AbortSignal | null) => Response | null;
let requested: string[];
/** Files whose connection the app closed: a stalled body that saw its request's signal abort. */
let closed: string[];
let downtown: Area | undefined, mosaic: SquareMosaic | undefined;

beforeEach(() => {
  // Only the timers: digests and streams run for real.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.spyOn(console, 'warn').mockImplementation(() => { });
  const ctx = new Proxy({}, { get: () => () => { } });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  requested = []; closed = [];
  serve = () => null;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const name = url.replace(/^\/stall\/(scene\/square-board\/)?/, '');
    requested.push(name);
    const sent = serve(name, init?.signal);
    if (sent) return sent;
    if (name.startsWith('ga/')) return Response.json({ features: [] });
    const bytes = file('square-board/' + name);
    if (!name.endsWith('context.json')) return new Response(bytes);
    const context = JSON.parse(new TextDecoder().decode(bytes));
    return Response.json({ ...context, buildings: context.buildings.slice(0, 1) });
  });
});
afterEach(() => {
  mosaic?.dispose(); downtown?.dispose();
  mosaic = downtown = undefined;
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers();
});

/** Headers and the first bytes, then silence, until the app closes the connection (its signal aborts). */
const stalled = (name: string, signal?: AbortSignal | null) => new Response(new ReadableStream({
  start(c) {
    c.enqueue(new TextEncoder().encode('{"'));
    signal?.addEventListener('abort', () => { closed.push(name); c.error(signal.reason); });
  },
}));
/** Let real work (digests, streams, the build) finish without moving the clock. It gives up, so a
 * section that never settles fails its assertion instead of hanging the test. */
async function real(done: () => boolean) { for (let i = 0; i < 5000 && !done(); i++) await new Promise(r => setImmediate(r)); }

function ask() {
  const manifest = JSON.parse(new TextDecoder().decode(file('downtown-ground/ground.json')));
  downtown = createDowntownTerrain(new GroundGrid(manifest, capitolTunnelGround(manifest, file('downtown-ground/ground.i16').buffer)),
    { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [],
    { quality: 'low', join: joins('downtown').filter((_, i) => !isEastRow(neighbors.downtown[i])) });
  const m = mosaic = new SquareMosaic('/stall', true);
  m.areas.set('downtown', downtown);
  const failed: string[] = [];
  m.approach(0, -1200, 'low', new AbortController().signal, () => { }, d => failed.push(d));
  return { m, failed, settled: () => !m.building };
}

// First: the outlines are read once per page, and here nothing has read them yet.
it('builds a section without the outlines when their shared read stalls', async () => {
  serve = (name, signal) => name.startsWith('ga/') ? stalled(name, signal) : null;
  const { m, failed, settled } = ask();
  await real(settled);
  expect(m.building).toBe(true);
  await vi.advanceTimersByTimeAsync(31_000);
  await real(settled);
  expect([m.building, failed, m.areas.has('north-band')]).toEqual([false, [], true]);
  expect(closed).toEqual(['ga/neighborhoods.json']);
});

it.each(['context.json', 'ground.i16', 'ground.json'])('fails a section whose %s stalls, and Retry reads it again', async name => {
  serve = (n, signal) => n === 'north-band/' + name ? stalled(n, signal) : null;
  const { m, failed, settled } = ask();
  await real(settled);
  await vi.advanceTimersByTimeAsync(28_000);
  expect([m.building, failed]).toEqual([true, []]);
  await vi.advanceTimersByTimeAsync(3000);
  await real(settled);
  expect([m.building, failed, m.areas.has('north-band')]).toEqual([false, ['north'], false]);
  expect(vi.getTimerCount()).toBe(0); // the watch stopped itself
  expect(closed).toEqual(['north-band/' + name]); // and the app closed the stalled connection
  serve = () => null;
  m.retryFailed();
  await m.idle();
  expect([m.building, failed, m.areas.has('north-band')]).toEqual([false, ['north'], true]);
  expect(requested.filter(n => n === 'north-band/' + name)).toHaveLength(2);
});

it('fails a section whose server never answers', async () => {
  const answer = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string) => url.endsWith('north-corner/context.json') ? new Promise(() => { }) : answer(url));
  const { failed, settled } = ask();
  await vi.advanceTimersByTimeAsync(31_000);
  await real(settled);
  expect([settled(), failed]).toEqual([true, ['north']]);
});

it('fails a section whose checksum never comes back', async () => {
  vi.spyOn(crypto.subtle, 'digest').mockReturnValue(new Promise(() => { }));
  const { failed, settled } = ask();
  await real(settled);
  await vi.advanceTimersByTimeAsync(31_000);
  await real(settled);
  expect([settled(), failed]).toEqual([true, ['north']]);
});

it('waits for a slow file that keeps coming', async () => {
  const bytes = file('square-board/north-band/context.json'), parts = 8, size = Math.ceil(bytes.length / parts);
  let sent = 0;
  // A piece every 20 s: 160 s in all, never 30 s without one.
  serve = name => name !== 'north-band/context.json' ? null : new Response(new ReadableStream({
    start(c) {
      const timer = setInterval(() => {
        c.enqueue(bytes.slice(sent * size, ++sent * size));
        if (sent === parts) { clearInterval(timer); c.close(); }
      }, 20_000);
    },
  }));
  const { m, failed, settled } = ask();
  await real(settled);
  await vi.advanceTimersByTimeAsync(150_000);
  expect([m.building, failed, sent]).toEqual([true, [], 7]);
  await vi.advanceTimersByTimeAsync(11_000);
  await m.idle();
  expect([m.building, failed, m.areas.has('north-band')]).toEqual([false, [], true]);
});
