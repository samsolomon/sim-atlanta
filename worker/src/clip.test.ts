import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseRange, serveClip } from './clip';
import worker, { type Env } from './index';

const APPROVED_SHA256 = /APPROVED_SHA256 = '([0-9a-f]{64})'/.exec(readFileSync(new URL('../../scripts/share-clip.mjs', import.meta.url), 'utf8'))![1];
const url = `https://sim.example/previews/share-${APPROVED_SHA256.slice(0, 16)}.mp4`;
const body = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const assets = { fetch: async (req: Request) => req.headers.get('If-None-Match') === '"v1"' ? new Response(null, { status: 304 })
  : new Response(req.method === 'HEAD' ? null : body, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': '1000', ETag: '"v1"', 'Cache-Control': 'public, max-age=0' } }) } as unknown as Fetcher;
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
  expect([head.status, head.headers.get('Accept-Ranges'), head.headers.get('Content-Length')]).toEqual([200, 'bytes', '1000']);
  expect((await get({ 'If-None-Match': '"v1"' })).status).toBe(304);
  const past = await get({ Range: 'bytes=1000-' });
  expect([past.status, past.headers.get('Content-Range')]).toEqual([416, 'bytes */1000']);
  expect(parseRange('bytes=-0', 1000)).toBe('bad');
});

it('runs for the approved clip alone; every other static path stays out of the Worker', async () => {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  expect(/^run_worker_first = (.*)$/m.exec(toml)?.[1]).toBe(`["/api/*", "${new URL(url).pathname}"]`);
  const env = { ASSETS: assets } as Env, ask = (u: string) => worker.fetch(new Request(u, { headers: { Range: 'bytes=0-1' } }), env, {} as ExecutionContext);
  expect((await ask(url)).status).toBe(206);
  expect((await ask('https://sim.example/previews/default.jpg')).status).toBe(200);
});
