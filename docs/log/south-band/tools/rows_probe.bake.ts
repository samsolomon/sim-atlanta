/**
 * Headless build cost of the proposed south rows, with City's own area builder. Measurement only.
 *
 * Run it from a copy under web/scripts (it imports City's sources), then delete the copy:
 *   cp docs/log/south-band/tools/rows_probe.bake.ts web/scripts/zz-rows-probe.bake.ts
 *   SOUTH_STAGED=<probe_rows.py OUT> SOUTH_OUT=<file.json> \
 *     pnpm --filter web exec vitest run --config vite.bake.config.ts zz-rows-probe
 *   rm web/scripts/zz-rows-probe.bake.ts
 *
 * Needs staged City data (`pnpm data`). Every area, existing and proposed, is measured the same
 * way (geometry attribute, index and instance bytes, as core/perf.ts counts them), so the
 * existing areas calibrate the new ones. It cannot measure programs, frame draws or the heap.
 * The new rows have no connector decks, lids, tunnels or landmarks: they are the generic floor.
 * Trees: City draws generic crowns in each row by default, so rows include them; the City-wide
 * species batch is measured too and is empty.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type * as THREE from 'three';
import { dataRoot, mountRows, stubPage } from '../src/terrain/ground-bake.node';
import { addSection, bounds, joins, type Area, type Board } from '../src/square-board/sections';
import { midtownConnectorGround } from '../src/terrain/midtown-connector-ground';
import { capitolTunnelGround } from '../src/terrain/capitol-tunnel';
import { GroundGrid } from '../src/terrain/grid';
import { buildDowntownTerrain, createDowntownTerrain } from '../src/terrain/model';
import { runSync } from '../src/core/slice';
import { neighborhoodTrees } from '../src/city/neighborhood-trees';
import { auburnTransport } from '../src/city/sweet-auburn-transport';
import { buildSurfaceTransport } from '../src/terrain/transport';
import { rolloutBatch } from '../src/trees/rollout-city';

const ROWS = ['summerhill-north', 'summerhill', 'peoplestown'];
/** Today's rows built the same direct way, to show what the real row loader adds over it. */
const CONTROLS = ['south-band', 'midtown-south'];

function measure(group: THREE.Object3D) {
  const seen = new Set<unknown>(), textures = new Map<string, number>(), materials = new Set<string>();
  let bytes = 0, meshes = 0, shown = 0, triangles = 0, shownTriangles = 0, instances = 0;
  const byName = new Map<string, number>(), byCategory = new Map<string, number>();
  const categoryOf = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (typeof p.userData.perf === 'string') return p.userData.perf as string;
    return 'terrain and other';
  };
  group.traverse(object => {
    const m = object as THREE.Mesh & { isInstancedMesh?: boolean; count?: number; instanceMatrix?: THREE.BufferAttribute; instanceColor?: THREE.BufferAttribute };
    if (!m.isMesh || !m.geometry) return;
    meshes++;
    let visible = true;
    for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) visible = false;
    const count = m.isInstancedMesh ? m.count ?? 0 : 1;
    const g = m.geometry;
    const t = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3 * count;
    triangles += t;
    if (visible && count) { shown++; shownTriangles += t; instances += m.isInstancedMesh ? count : 0; }
    let own = 0;
    for (const a of [...Object.values(g.attributes), g.index, m.instanceMatrix, m.instanceColor] as (THREE.BufferAttribute | null | undefined)[]) {
      const array = (a as unknown as { data?: { array: ArrayBufferView } } | undefined)?.data?.array ?? a?.array as ArrayBufferView | undefined;
      if (array && !seen.has(array)) { seen.add(array); own += array.byteLength; }
    }
    bytes += own;
    const name = m.name || m.parent?.name || '(unnamed)';
    byName.set(name, (byName.get(name) ?? 0) + own);
    byCategory.set(categoryOf(m), (byCategory.get(categoryOf(m)) ?? 0) + own);
    for (const material of (Array.isArray(m.material) ? m.material : [m.material]) as (THREE.Material & Record<string, unknown>)[]) {
      materials.add([material.type, material.vertexColors ? 'vc' : '', material.side, material.transparent ? 'tr' : '', material.map ? 'map' : '',
        m.isInstancedMesh ? 'inst' : '', material.customProgramCacheKey?.() ?? ''].join('|'));
      for (const value of Object.values(material)) {
        const texture = value as THREE.Texture & { image?: { width?: number; height?: number } };
        if (texture?.isTexture && typeof texture.image?.width === 'number') textures.set(texture.uuid, texture.image.width * (texture.image.height ?? 0) * 4 * 4 / 3);
      }
    }
  });
  const MB = (b: number) => Math.round(b / 104857.6) / 10;
  return { geometryMB: MB(bytes), meshes, shownMeshes: shown, triangles: Math.round(triangles), shownTriangles: Math.round(shownTriangles), instances,
    textureMB: MB([...textures.values()].reduce((a, b) => a + b, 0)), materials: [...materials],
    byCategoryMB: Object.fromEntries([...byCategory].map(([n, b]) => [n, MB(b)])),
    largest: [...byName].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, b]) => [n, MB(b)]) };
}

it('measures the proposed rows', async () => {
  const restore = stubPage();
  const staged = process.env.SOUTH_STAGED!;
  const out: Record<string, unknown> = {};
  const km2 = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => (b.maxX - b.minX) * (b.maxZ - b.minZ) / 1e6;
  try {
    for (const quality of ['low', 'high'] as const) {
      const result: Record<string, unknown> = {};
      const mounted = await mountRows(quality, 'r16');
      for (const [id, area] of mounted) if (id !== 'downtown') result[id] = { km2: km2(bounds[id as Board]), ...measure(area.group) };
      const bottomY = mounted.get('downtown')!.bottomY;
      // Today's south row, which needs downtown's ground as City corrects it to pass the seam check.
      const manifest = JSON.parse(readFileSync(new URL('scene/downtown/ground.json', dataRoot), 'utf8'));
      const terrain = midtownConnectorGround(manifest, Uint8Array.from(readFileSync(new URL('scene/downtown/ground.i16', dataRoot))).buffer);
      capitolTunnelGround(manifest, terrain); // the tunnel mouths straddle the z = 700 seam
      const downtown = createDowntownTerrain(new GroundGrid(manifest, terrain), { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality, join: joins('downtown') });
      const south = new Map<Board, Area>([['downtown', downtown]]);
      await addSection('south', south, quality, new AbortController().signal);
      for (const [id, area] of south) if (id !== 'downtown') result[id] = { km2: km2(bounds[id as Board]), ...measure(area.group) };
      // Rolled-out species draw in one City-wide batch outside the rows' groups: measure it with
      // today's rows, then again with the new rows added, for their true marginal cost.
      const batch = () => { rolloutBatch.flush(); return { ...measure(rolloutBatch.group), trees: rolloutBatch.trees, draws: rolloutBatch.draws }; };
      result['tree batch, today'] = { km2: 0, ...batch() };
      const kept: { dispose(): void }[] = [];
      for (const name of [...ROWS, ...CONTROLS.map(c => c + ' (direct)')]) {
        const id = name.replace(' (direct)', '');
        const folder = CONTROLS.includes(id) ? new URL(`scene/square-board/${id}/`, dataRoot).pathname : `${staged}/${id}/`;
        const bytes = (f: string) => readFileSync(folder + f);
        const grid = new GroundGrid(JSON.parse(bytes('ground.json').toString()), Uint8Array.from(bytes('ground.i16')).buffer);
        const context = JSON.parse(bytes('context.json').toString());
        const city = auburnTransport(context);
        const started = performance.now();
        const area = runSync(buildDowntownTerrain(grid, city, neighborhoodTrees(context, quality), {
          quality, simpleLeafClumps: true, bottomY,
          rollout: { row: id, lowCount: context.treeLowCount, allCrowns: context.trees, inAnsley: () => false },
        }));
        const decks = runSync(buildSurfaceTransport(city, grid, area.groundAt));
        runSync(area.carveSteps(decks.cutting));
        area.group.add(decks.group);
        const ms = Math.round(performance.now() - started);
        result[name] = { km2: km2(context.bounds), buildMsNode: ms, buildings: context.buildings.length, ...measure(area.group), transport: measure(decks.group) };
        if (CONTROLS.includes(id)) { decks.dispose(); area.dispose(); } else kept.push(decks, area);
        rolloutBatch.flush();
        if (name === ROWS.at(-1)) result['tree batch, with new rows'] = { km2: 0, ...batch() };
      }
      out[quality] = result;
      for (const a of kept) a.dispose();
      for (const area of [...south.values(), ...mounted.values()]) area.dispose();
      rolloutBatch.flush();
    }
    writeFileSync(process.env.SOUTH_OUT!, JSON.stringify(out, null, 1) + '\n');
  } finally { restore(); }
}, 600_000);
