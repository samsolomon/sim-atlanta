import { it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tileReader } from '../../../scripts/tiles/release';

it('rejects invalid addresses before fetching', async () => {
  const fetch = vi.fn();
  await expect(tileReader(fetch)('../other', '0/38/40')).rejects.toThrow('digest');
  expect(fetch).not.toHaveBeenCalled();
});

it('expires the tab on Gone and bounds retries on corruption', async () => {
  for (const status of [410, 404, 200]) {
    const fetch = vi.fn(async () => new Response('broken', { status }));
    const get = tileReader(fetch);
    for (let n = 0; n < 3; n++) await expect(get('1'.repeat(64), '0/38/40')).rejects.toThrow('Unavailable');
    expect(fetch).toHaveBeenCalledTimes(status === 410 ? 1 : 2);
    await expect(get('2'.repeat(64), '0/38/40')).rejects.toThrow('Reload');
  }
});

it('checks the schema and exact covered children', async () => {
  for (const schema of [1, 2]) {
    const data = JSON.stringify({ schema, nodes: {} });
    const hash = createHash('sha256').update(data).digest('hex');
    const get = tileReader(async () => new Response(data));
    await expect(get(hash, '0/38/40')).rejects.toThrow(schema === 1 ? 'Invalid tile' : 'schema');
  }
});

it.runIf(process.env.TILE_INDEX)('validates the pinned bake and fetches listed leaves only', async () => {
  const path = process.env.TILE_INDEX!;
  const hash = path.split('/').at(-1)!;
  const fetch = vi.fn(async (url: string | URL | Request) =>
    new Response(Uint8Array.from(readFileSync(join(path, '..', String(url).slice(7))))));
  const get = tileReader(fetch);
  await expect(get(hash, '0/38/40')).resolves.toBeInstanceOf(ArrayBuffer);
  await expect(get(hash, '0/38/31')).rejects.toThrow('Unlisted');
  expect(fetch).toHaveBeenCalledTimes(2);
});
