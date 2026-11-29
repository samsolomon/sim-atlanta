/**
 * `pnpm data:grade` (road kit 4): grade each area's staged ground grid with its cut banks, ramp
 * benches and landing pads (bank-breaklines.ts boardCutYields), from the raw DEM grid the stage
 * scripts copied, so it runs again cleanly. The graded grid replaces the staged ground.i16 and its
 * manifest records the source: `graded: { version, sourceSha256, nodes }`, sha256 the graded bytes.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { GroundGrid, type GroundManifest } from './grid';
import { boardCutYields } from './bank-breaklines';
import { gradeHeights } from './ground-grade';
import type { TerrainCity } from './transport-data';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { northConnectorTransport } from '../square-board/connector-ground';
import { southConnectorTransport } from '../square-board/south-connector-decks';

export const GRADE_VERSION = 1;
const web = new URL('../../', import.meta.url), pipeline = new URL('../pipeline/prototypes/', web);

/** Where each area's raw grid comes from (as its stage script copies it) and where it is staged. */
export function gradeSources(id: string) {
  if (id === 'downtown') return { raw: new URL('downtown-ground/', pipeline), staged: new URL('public/data/scene/downtown/', web), context: 'vignette.json' };
  if (id === 'sweet-auburn') return { raw: new URL('sweet-auburn/ground/', pipeline), staged: new URL('public/data/scene/sweet-auburn/', web), context: 'context.json' };
  return { raw: new URL(`square-board/${id}/`, pipeline), staged: new URL(`public/data/scene/square-board/${id}/`, web), context: 'context.json' };
}

/** The area's transport as its build sees it (for deck landings). */
function cityOf(id: string, ctx: TerrainCity): TerrainCity {
  if (id === 'north-band') return northConnectorTransport(ctx);
  if (id === 'south-band') return southConnectorTransport(ctx);
  if (id === 'downtown') return ctx;
  return auburnTransport(ctx);
}

export function gradeArea(id: string) {
  const { raw, staged, context } = gradeSources(id);
  const m: GroundManifest & { graded?: unknown } = JSON.parse(readFileSync(new URL('ground.json', raw), 'utf8'));
  const bytes = readFileSync(new URL('ground.i16', raw));
  const sourceSha256 = createHash('sha256').update(bytes).digest('hex');
  if (sourceSha256 !== m.sha256) throw Error(`${id}: raw ground does not match its manifest`);
  const grid = new GroundGrid(m, Uint8Array.from(bytes).buffer);
  const zero = m.vertical.sceneZeroNavd88M;
  const ground = (x: number, z: number) => { const h = grid.sample(x, z); return h === null ? null : h - zero; };
  const ctx = JSON.parse(readFileSync(new URL(context, staged), 'utf8')) as TerrainCity;
  const yields = boardCutYields(ground, m.bounds, m.stepM, cityOf(id, ctx));
  const { heights, changed } = gradeHeights(m, new Int16Array(Uint8Array.from(bytes).buffer), yields);
  const out = Buffer.from(heights.buffer);
  const manifest = { ...m, sha256: createHash('sha256').update(out).digest('hex'), graded: { version: GRADE_VERSION, sourceSha256, nodes: changed, yields: yields.length } };
  writeFileSync(new URL('ground.i16', staged), out);
  writeFileSync(new URL('ground.json', staged), JSON.stringify(manifest, null, 1) + '\n');
  return { id, yields: yields.length, changed };
}
