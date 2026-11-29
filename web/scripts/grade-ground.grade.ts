/**
 * Grade the staged ground of every area (terrain/ground-grade.node.ts). Run by `pnpm data:grade`,
 * after the stage scripts and before `pnpm data:bake` (which reads the graded ground).
 * GRADE_AREAS=north-corner,downtown limits it to those areas.
 */
import { readdirSync } from 'node:fs';
import { it } from 'vitest';
import { gradeArea } from '../src/terrain/ground-grade.node';

it('grades ground', () => {
  const all = ['downtown', 'sweet-auburn', ...readdirSync(new URL('../public/data/scene/square-board/', import.meta.url)).filter(d => !d.startsWith('.'))];
  const only = process.env.GRADE_AREAS?.split(',').filter(Boolean);
  for (const id of only ?? all) console.log('graded', JSON.stringify(gradeArea(id)));
});
