/**
 * Write the board manifest (scene/boards.json, docs/streaming-plan.md §7) from the tables in
 * square-board/sections.ts. Run by `pnpm data:bake`; city/stream/boards.contract.test.ts holds it
 * to the types and to the files it names.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { BoardsFile } from '../src/model/types';
import { boardsFromSections } from '../src/city/stream/boards';
import { dataRoot } from '../src/terrain/ground-bake.node';

it('writes the board manifest', () => {
  const file: BoardsFile = { version: 1, boards: boardsFromSections() };
  mkdirSync(new URL('scene/', dataRoot), { recursive: true });
  writeFileSync(new URL('scene/boards.json', dataRoot), JSON.stringify(file) + '\n');
});
