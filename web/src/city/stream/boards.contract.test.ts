/**
 * scene/boards.json (written by `pnpm data:bake`, scripts/boards.bake.ts) against the tables it comes
 * from, the types, and the files its records name. Skipped without staged data.
 */
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { BoardsFile } from '../../model/types';
import { decodePlaceholder } from '../placeholder-data';
import { boardsFromSections } from './boards';

const data = new URL('../../../public/data/', import.meta.url);
const file = new URL('scene/boards.json', data);
const staged = existsSync(file);

describe.skipIf(!staged)('scene/boards.json', () => {
  const manifest: BoardsFile = staged ? JSON.parse(readFileSync(file, 'utf8')) : null!;

  it('is the tables sections.ts registers, so a stale bake fails here', () => {
    expect(manifest.version).toBe(1);
    expect(manifest.boards).toEqual(JSON.parse(JSON.stringify(boardsFromSections())));
  });

  it('has unique ids, and every neighbour and parent is a board', () => {
    const ids = manifest.boards.map(b => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const b of manifest.boards) {
      for (const n of b.neighbors) expect(ids, `${b.id} neighbour`).toContain(n);
      if (b.parent) expect(b.neighbors[0], `${b.id} parent`).toBe(b.parent);
      expect(b.bounds.minX).toBeLessThan(b.bounds.maxX);
      expect(b.bounds.minZ).toBeLessThan(b.bounds.maxZ);
    }
  });

  it('names data files that exist, and a placeholder file that holds the board', () => {
    const covered = new Map<string, Set<string>>();
    const ids = (path: string) => covered.get(path) ?? covered.set(path, new Set(
      decodePlaceholder(Uint8Array.from(gunzipSync(readFileSync(new URL(path, data)))).buffer).map(a => a.area.id))).get(path)!;
    for (const b of manifest.boards) {
      for (const path of Object.values(b.files)) expect(existsSync(new URL(path, data)), `${b.id}: ${path}`).toBe(true);
      if (b.placeholder) expect(ids(b.placeholder).has(b.id), `${b.id} in ${b.placeholder}`).toBe(true);
      else expect(b.id, 'only downtown builds its white at runtime').toBe('downtown');
    }
  });
});
