import { readFileSync } from 'node:fs';
import { ConeGeometry, Matrix4, Vector3, InstancedMesh, OctahedronGeometry } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { createSurfaceTransport } from '../terrain/transport';
import { auburnTransport } from './sweet-auburn-transport';
import { joins } from '../square-board/sections';
import { Line, type P2 } from '../vignette/geom';
import { kendedaDistance } from './kendeda-walk';
import { buildDowntownTerrain } from '../terrain/model';
import { runSync } from '../core/slice';
import type { Crown } from '../trees/rollout';

afterEach(() => vi.unstubAllGlobals());

it.each(['high','low'] as const)('joins the measured-band walk across the row seam at %s', quality => {
  const seams: number[][] = [];
  for (const row of ['midtown-upper','brookwood-south'] as const) {
    const root = new URL('../../../pipeline/prototypes/square-board/' + row + '/', import.meta.url);
    const read = (name: string) => readFileSync(new URL(name, root));
    const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
    const mesh = new GroundSurface(grid, quality, [], joins(row));
    const ground = mesh.sampleScene.bind(mesh);
    const city = auburnTransport(JSON.parse(read('context.json').toString()));
    const run = city.terrainTransport!.roads.find(r => r.name === 'Kendeda Canopy Walk')!;
    const decks = createSurfaceTransport(city, grid, ground);
    const deck = (x: number, z: number) => decks.deckAt(x,z,run)!;
    try {
      const line = new Line(run.pts);
      for (let s=0; s<line.length; s+=.5) {
        const p=line.at(s);
        // Both deck edges, past the square corner of the first station.
        for (const o of s ? [-1.75,0,1.75] : [0]) {
          const x=p.x+o*p.nx, z=p.z+o*p.nz;
          expect(deck(x,z)).toBeGreaterThanOrEqual(ground(x,z)!-.05);
        }
      }
      seams.push([-1.6,0,1.6].map(dx => deck(1712.36+dx,-4100)));
      if (row === 'brookwood-south') {
        const h = deck(1712.45,-4103.33) + grid.manifest.vertical.sceneZeroNavd88M;
        expect(h).toBeCloseTo(286.74, 0);
        const p=line.at(90);
        expect(deck(p.x,p.z)-ground(p.x,p.z)!).toBeGreaterThan(10);
        const toe=run.pts.at(-1)!;
        const next=city.terrainTransport!.roads.find(r=>r!==run && r.pts[0][0]===toe[0] && r.pts[0][1]===toe[1])!;
        expect(deck(...toe)).toBeCloseTo(decks.deckAt(...toe,next)!,1);
      }
    } finally { decks.dispose(); mesh.geometry.dispose(); }
  }
  for (let i=0;i<3;i++) expect(seams[0][i]).toBeCloseTo(seams[1][i],4);
});

// Sample the drawn instances, including the winter limbs and the full lamp head,
// so the clearance check survives changes to the renderer's crown sizing.
it.each(['high', 'low'] as const)('keeps the drawn Kendeda corridor clear on %s', quality => {
  const ctx = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const matrix = new Matrix4();
  const vertex = new Vector3();
  for (const row of ['midtown-upper', 'brookwood-south'] as const) {
    const root = new URL('../../../pipeline/prototypes/square-board/' + row + '/', import.meta.url);
    const read = (name: string) => readFileSync(new URL(name, root));
    const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
    const city = auburnTransport(JSON.parse(read('context.json').toString()));
    // Actual canopy-map positions, including a tree on each side of the row seam
    // that used to overhang the deck, and a pine beside the main span.
    const trees: Crown[] = row === 'midtown-upper'
      ? [[1716.5, -4090.5, 19.5, 10], [1702.5, -4098.5, 19.5, 10]]
      : [[1715.5, -4104.5, 19.5, 10], [1762.5, -4153.5, 19.5, 10], [1743.5, -4147.5, 19.5, 10]];
    const lamps: P2[] = row === 'midtown-upper' ? [] : [[1760.94, -4167.06], [1740, -4167]];
    const area = runSync(buildDowntownTerrain(grid, city, trees, {
      quality, simpleLeafClumps: true, bottomY: -48, join: joins(row),
      lights: { include: () => false, paths: [], lamps },
    }));
    try {
      for (const day of [180, 18]) {
        area.setSeason(day);
        let summerClumps = 0;
        for (const mesh of area.scenery.children) {
          if (!(mesh instanceof InstancedMesh) || (mesh.userData.perf !== 'trees' && !mesh.name.startsWith('Street lamp'))) continue;
          const positions = mesh.geometry.getAttribute('position');
          if (mesh.geometry instanceof ConeGeometry) expect(mesh.count).toBe(0);
          if (mesh.geometry instanceof OctahedronGeometry) summerClumps += mesh.count;
          if (row === 'brookwood-south' && mesh.name === 'Street lamp heads') expect(mesh.count).toBe(1);
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            const x = matrix.elements[12], z = matrix.elements[14];
            let radius = 0;
            for (let j = 0; j < positions.count; j++) {
              vertex.fromBufferAttribute(positions, j).applyMatrix4(matrix);
              radius = Math.max(radius, Math.hypot(vertex.x - x, vertex.z - z));
            }
            expect(kendedaDistance(x, z) - radius).toBeGreaterThanOrEqual(2.22);
          }
        }
        if (day === 180) expect(summerClumps).toBeGreaterThan(0);
      }
    } finally {
      area.dispose();
    }
  }
}, 60_000);
