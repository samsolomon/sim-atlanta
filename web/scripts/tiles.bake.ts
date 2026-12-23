import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { it } from 'vitest';

// Use an absolute scratch directory. No tile output goes into the visitor build.
it.runIf(process.env.I285_TILES)('stages the pinned tile world', () => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  execFileSync('.venv/bin/python', ['pipeline/scripts/tile_release.py', '--tiles', process.env.I285_TILES!],
    { cwd: root, stdio: 'inherit' });
});
