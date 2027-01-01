import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it, vi } from 'vitest';
import candidate from './candidate.config';
import { inputs, manifest, r16Hash, r16Peak } from './r16-proof';

// The separate walls tests cover the opening gate.
vi.mock('./walls', () => ({ requireWalls: () => {} }));

it('requires a current R16 proof in production strip builds and keeps the development fallback', () => {
  const dir = mkdtempSync(join(tmpdir(), 'candidate-r16-'));
  const publicDir = join(dir, 'public');
  const root = pathToFileURL(join(publicDir, 'data') + '/');
  const index = JSON.stringify({ schema: 2, mask: [] });
  const hash = createHash('sha256').update(index).digest('hex');
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubEnv('CITY_PERF_PUBLIC', publicDir);
  vi.stubEnv('CITY_STRIP_ROOT', dir);
  vi.stubEnv('CITY_STRIP_ROAD', '0');
  vi.stubEnv('CITY_STRIP_LANE_PAINT', '0');
  const config = (mode: string) => candidate({ command: 'build', mode });
  try {
    mkdirSync(join(dir, 'strip/v1'), { recursive: true });
    writeFileSync(join(dir, 'strip/v1', hash + '.json'), index);
    writeFileSync(join(dir, 'pin.json'), JSON.stringify({ schema: 2, strip: { hash, bytes: index.length } }));

    expect(() => config('production')).toThrow(/Low R16 proof.*pnpm data:bake/);
    for (const name of inputs) {
      const file = new URL(name, root);
      mkdirSync(new URL('.', file), { recursive: true });
      writeFileSync(file, '{}');
    }
    writeFileSync(new URL(manifest, root), JSON.stringify({ hash: r16Hash(root), ...r16Peak }));
    expect(config('production').define.__R16_VERIFIED__).toBe(true);

    writeFileSync(new URL(inputs[0], root), 'changed');
    expect(() => config('production')).toThrow(/Low R16 proof.*pnpm data:bake/);
    expect(config('camera-test').define.__R16_VERIFIED__).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('retaining the original reservation'));
  } finally {
    warn.mockRestore();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  }
});
