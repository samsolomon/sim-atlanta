import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { CLIP, parseRange, serveClip } from './clip';
import worker, { type Env } from './index';

// Workers have this class and Node does not: a pass-through that fails unless it carries exactly `length` bytes.
vi.stubGlobal('FixedLengthStream', class extends TransformStream<Uint8Array, Uint8Array> {
  constructor(length: number) {
    let left = length;
    super({
      transform(part, out) { left -= part.byteLength; if (left < 0) throw new TypeError('too many bytes'); out.enqueue(part); },
      flush() { if (left) throw new TypeError('too few bytes'); },
    });
  }
});

const APPROVED_SHA256 = /APPROVED_SHA256 = '([0-9a-f]{64})'/.exec(readFileSync(new URL('../../scripts/share-clip.mjs', import.meta.url), 'utf8'))![1];
const url = `https://sim.example/previews/share-${APPROVED_SHA256.slice(0, 16)}.mp4`;
const body = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const assets = { fetch: async (req: Request) => req.headers.get('If-None-Match') === '"v1"' ? new Response(null, { status: 304 })
  : new Response(req.method === 'HEAD' ? null : body, { headers: { 'Content-Type': 'video/mp4', 'X-Clip-Bytes': '1000', ETag: '"v1"', 'Cache-Control': 'public, max-age=0' } }) } as unknown as Fetcher;
const get = (headers: Record<string, string> = {}, method = 'GET') => serveClip(new Request(url, { method, headers }), assets);

it.each([
  ['bytes=0-1', 0, 1], ['bytes=0-', 0, 999], ['bytes=100-299', 100, 299], ['bytes=900-5000', 900, 999], ['bytes=-10', 990, 999], ['bytes=-5000', 0, 999],
])('answers %s with 206 and exactly those bytes', async (range, from, to) => {
  const r = await get({ Range: range });
  expect(r.status).toBe(206);
  expect(r.headers.get('Content-Range')).toBe(`bytes ${from}-${to}/1000`);
  expect(r.headers.get('Content-Length')).toBe(String(to - from + 1));
  expect(r.headers.get('Content-Type')).toBe('video/mp4');
  expect(new Uint8Array(await r.arrayBuffer())).toEqual(body.slice(from, to + 1));
});

it('sends the whole file, open to ranges and cached for good, without a usable range', async () => {
  for (const headers of [{}, { Range: 'bytes=0-1,5-6' }, { Range: 'bytes=9-2' }, { Range: 'lines=1-2' }, { Range: 'bytes=0-1', 'If-Range': '"old"' }] as Record<string, string>[]) {
    const r = await get(headers);
    expect([r.status, r.headers.get('Accept-Ranges'), r.headers.get('Cache-Control')]).toEqual([200, 'bytes', 'public, max-age=31536000, immutable']);
    expect((await r.arrayBuffer()).byteLength).toBe(1000);
  }
  expect((await get({ Range: 'bytes=0-1', 'If-Range': '"v1"' })).status).toBe(206);
});

it('answers HEAD, an unchanged copy and a range past the end', async () => {
  const head = await get({ Range: 'bytes=0-1' }, 'HEAD');
  expect([head.status, head.headers.get('Accept-Ranges'), head.headers.get('X-Clip-Bytes')]).toEqual([200, 'bytes', '1000']);
  expect((await get({ 'If-None-Match': '"v1"' })).status).toBe(304);
  const past = await get({ Range: 'bytes=1000-' });
  expect([past.status, past.headers.get('Content-Range')]).toEqual([416, 'bytes */1000']);
  expect(past.headers.get('Cache-Control')).toBe('no-store');
  expect(parseRange('bytes=-0', 1000)).toBe('bad');
});

it('reads only as far as the range asks, and lets go of the rest', async () => {
  const chunk = 4096, size = 25_000 * chunk;
  const pull = async (range: string) => {
    let pulled = 0, cancelled = false;
    const big = new ReadableStream({
      type: 'bytes',
      pull(out) { out.enqueue(new Uint8Array(chunk).fill(pulled / chunk % 251)); pulled += chunk; if (pulled === size) out.close(); },
      cancel() { cancelled = true; },
    }, { highWaterMark: 0 });
    const from = { fetch: async () => new Response(big, { headers: { 'X-Clip-Bytes': String(size) } }) } as unknown as Fetcher;
    const r = await serveClip(new Request(url, { headers: { Range: range } }), from), bytes = new Uint8Array(await r.arrayBuffer());
    // The rest of the file is let go just after the last byte is sent.
    await new Promise(done => setTimeout(done, 5));
    return { status: r.status, bytes, pulled, cancelled };
  };
  const probe = await pull('bytes=0-1');
  expect([probe.status, probe.bytes.length, probe.cancelled]).toEqual([206, 2, true]);
  expect(probe.pulled).toBeLessThanOrEqual(2 * chunk);
  const middle = await pull('bytes=1000000-1000999');
  expect([middle.status, middle.bytes.length, middle.cancelled]).toEqual([206, 1000, true]);
  expect([middle.bytes[0], middle.bytes[999]]).toEqual([Math.floor(1_000_000 / chunk) % 251, Math.floor(1_000_999 / chunk) % 251]);
  expect(middle.pulled).toBeLessThanOrEqual(1_001_000 + 2 * chunk);
  const tail = await pull(`bytes=${size - 5000}-`);
  expect([tail.status, tail.bytes.length, tail.bytes[4999]]).toEqual([206, 5000, 24_999 % 251]);
  const past = await pull(`bytes=${size}-`);
  expect([past.status, past.pulled, past.cancelled]).toEqual([416, 0, true]);
});

it('still answers the range when the build left no length', async () => {
  const bare = { fetch: async () => new Response(body) } as unknown as Fetcher;
  const r = await serveClip(new Request(url, { headers: { Range: 'bytes=0-1' } }), bare);
  expect([r.status, r.headers.get('Content-Range'), (await r.arrayBuffer()).byteLength]).toEqual([206, 'bytes 0-1/1000', 2]);
});

it.each([['only the filled bytes', 0], ['a little more than that', 7]])('copes when a read gives back a buffer of %s', async (_, spare) => {
  // The first read (skipping 100 bytes) returns a small buffer, and the next asks for more than fits it.
  let at = 0;
  const reader = {
    read: async (view: Uint8Array) => {
      const n = Math.min(view.byteLength, body.length - at), value = new Uint8Array(new ArrayBuffer(n + spare), 0, n);
      value.set(body.subarray(at, at += n));
      return { done: false, value };
    },
    cancel: async () => {}, releaseLock() {},
  };
  const from = { fetch: async () => ({ status: 200, headers: new Headers({ 'X-Clip-Bytes': '1000' }), body: { getReader: () => reader } }) } as unknown as Fetcher;
  const r = await serveClip(new Request(url, { headers: { Range: 'bytes=100-299' } }), from);
  expect(new Uint8Array(await r.arrayBuffer())).toEqual(body.slice(100, 300));
});

it('breaks off, rather than passing for the whole file, when the stated length is wrong', async () => {
  for (const [stated, range] of [['2000', 'bytes=0-'], ['2000', 'bytes=0-1500'], ['2000', 'bytes=1500-1600'], ['600', 'bytes=0-'], ['600', 'bytes=100-']]) {
    const short = { fetch: async () => new Response(body, { headers: { 'X-Clip-Bytes': stated } }) } as unknown as Fetcher;
    const r = await serveClip(new Request(url, { headers: { Range: range } }), short);
    await expect(r.arrayBuffer(), `${range} of ${stated}`).rejects.toThrow();
  }
});

it('answers ranges for any clip name, whatever its hash, and for nothing else', async () => {
  expect(readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8')).toContain('\nrun_worker_first = ["/api/*", "/previews/share-*.mp4"]\n');
  expect(CLIP.test(new URL(url).pathname)).toBe(true);
  const env = { ASSETS: assets } as Env;
  const ask = async (path: string) => (await worker.fetch(new Request('https://sim.example' + path, { headers: { Range: 'bytes=0-1' } }), env, {} as ExecutionContext)).status;
  const other = '/previews/share-0123456789abcdef.mp4';
  for (const path of [other, other + '?v=2']) expect(await ask(path), path).toBe(206);
  for (const path of ['/previews/share-0123456789abcde.mp4', '/previews/share-0123456789abcdef0.mp4', '/previews/share-0123456789ABCDEF.mp4',
    '/previews/share-0123456789abcdef.MP4', other + '/', '/' + other, '/previews//share-0123456789abcdef.mp4', '/x' + other, '/previews/default.jpg', '/']) expect(await ask(path), path).toBe(200);
});
