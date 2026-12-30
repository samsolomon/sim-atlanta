import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { it, vi, expect } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { northFreeway } from '../../../pipeline/prototypes/north-freeway/carrier';
import { midtownConnectorDecks } from './midtown-connector-decks';
import { farGroundAt, farRow, installFarRim } from '../city/east-far';
import { decodeEastFar } from '../city/east-far-data';
import { farI85, i85Viaduct } from './i85-viaduct';
import { GroundGrid } from './grid';
import { buildRoadStudy } from '../../scripts/tiles/roads/adapter';
import { inConnectorLanes } from './connector-paint';
import { matchRibbon, ribbons } from './connector-corridor';
import { pierObstacles } from './pier-clearance';

const dir = new URL('../../public/data/scene/square-board/east-s1/', import.meta.url);
for (const tier of ['high', 'low'] as const)
  it.skipIf(!existsSync(new URL('ground.i16', dir)))(
    'seats the East S1 bents on ' + tier,
    async () => {
      const context = JSON.parse(readFileSync(new URL('context.json', dir), 'utf8'));
      const city = i85Viaduct(northFreeway(midtownConnectorDecks(auburnTransport(context))));
      const grid = new GroundGrid(
        JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')),
        Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer,
      );
      const study = buildRoadStudy(city, grid, tier);
      try {
        await vi.waitFor(() => expect(study.piers.mesh.count).toBeGreaterThan(0), { timeout: 8000 });
        const transport = city.terrainTransport!;
        const roadways = city.roads.filter(
          (r) =>
            !r.tunnel &&
            !r.bridge &&
            !(r.cls === 'motorway' && r.pts.length > 1 && matchRibbon(r.pts[0], r.pts[1], r.sub === 'link')),
        );
        const decks = new Set(ribbons.filter((r) => r.id === 38982156 || r.id === 369529892));
        const clear = pierObstacles(
          roadways,
          (x, z) => inConnectorLanes(x, z, 1, decks),
          transport.rail.filter((r) => r.kind === 'ground'),
        );
        const m = study.piers.mesh,
          caps: number[] = [],
          posts: number[] = [];
        let gap = -Infinity,
          buried = -Infinity,
          clearance = Infinity,
          added = Infinity;
        for (let i = 0; i < m.count; i++) {
          const a = m.instanceMatrix.array.slice(16 * i, 16 * i + 16);
          const x = a[12],
            z = a[14],
            bottom = a[13] - a[5] / 2;
          if (x < 1800 || x > 2150 || z > -6300 || z < -6500) continue;
          const cap = Math.hypot(a[0], a[2]) > 3;
          (cap ? caps : posts).push(Math.round(x));
          if (!cap) expect(clear(x, z, a[8] / 1.6, a[10] / 1.6, 0.6, 0.8), [x, z].join(',')).toBe(true);
          // Sample the cap underside in three longitudinal rows at most 25 cm
          // apart across its width. Check all nine foot samples against drawn terrain.
          const n = cap ? 96 : 2;
          for (let j = 0; j <= n; j++)
            for (const v of [-0.5, 0, 0.5]) {
              const u = j / n - 0.5,
                px = x + u * a[0] + v * a[8],
                pz = z + u * a[2] + v * a[10];
              const y = study.surface.sampleScene(px, pz);
              if (y === null) throw Error('Missing ground under I-85');
              if (cap) {
                // Include the paint lift on the lower ground road.
                let h = y + 0.12;
                for (const road of transport.roads) {
                  if (road.pierLayout) continue;
                  const tread = study.transport.deckAt(px, pz, road);
                  if (tread !== null) h = Math.max(h, tread);
                }
                clearance = Math.min(clearance, bottom - h);
                if (Math.abs(x - 1874) < 1 || Math.abs(x - 1911) < 1) added = Math.min(added, bottom - h);
              } else {
                gap = Math.max(gap, bottom - y);
                buried = Math.max(buried, y - bottom);
              }
            }
        }
        // Retain the 169 m and 318 m northbound slides and the 235 m southbound slide.
        expect(caps.sort((a, b) => a - b)).toEqual([
          1812, 1837, 1849, 1874, 1881, 1911, 1918, 1955, 1956, 1992, 1992, 2029, 2029, 2065, 2091,
        ]);
        expect(posts).toEqual(expect.arrayContaining([1870, 1877, 1907, 1915]));
        expect(gap).toBeLessThan(0.1);
        expect(buried).toBeLessThan(0.3);
        expect(clearance).toBeGreaterThan(6);
        expect(added).toBeGreaterThan(10);

        expect(posts).toHaveLength(32);

        // Each distant portal must land on two real feet of the same bent.
        // Only the far grid supplies the base heights, including after a late rim.
        const raw = gunzipSync(readFileSync(new URL('../../placeholder/far/east-s1.bin.gz', dir)));
        const { area, colors } = decodeEastFar(Uint8Array.from(raw).buffer);
        const floor = (x: number, z: number) => farGroundAt(area, x, z);
        const bare = farI85(context, 323.8)!;
        const far = farI85(context, 323.8, floor)!;
        const pos = far.attributes.position;
        expect(far.index!.count - bare.index!.count).toBe(90 * 3);
        expect(pos.count - bare.attributes.position.count).toBe(179);
        const feet: number[] = far.userData.portalFeet;
        expect(feet).toHaveLength(60);
        const boxes = Array.from({ length: m.count }, (_, i) => m.instanceMatrix.array.slice(16 * i, 16 * i + 16));
        for (let j = 0; j < feet.length; j += 2) {
          const a = feet[j], b = feet[j + 1];
          const x = (pos.getX(a) + pos.getX(b)) / 2, z = (pos.getZ(a) + pos.getZ(b)) / 2;
          expect(boxes.some(v => Math.hypot(x - v[12], z - v[14]) < .01 && Math.hypot(v[0], v[2]) < 2)).toBe(true);
          for (const i of [a, b]) expect(pos.getY(i)).toBeCloseTo(floor(pos.getX(i), pos.getZ(i))!, 3);
        }
        const bounds = area.area.bounds;
        const row = farRow(area, colors, bounds, 323.8, undefined, far);
        const join = new Float32Array((bounds.maxX - bounds.minX) / 5 + 1).fill(-70);
        installFarRim(row, area, join, bounds);
        const p = row.masses.attributes.position;
        expect(row.masses.userData.portalFeet).toHaveLength(60);
        for (const i of row.masses.userData.portalFeet) {
          expect(p.getY(i)).toBeCloseTo(farGroundAt({ ...area, join }, p.getX(i), p.getZ(i))!, 3);
        }
        row.land.dispose();
        row.masses.dispose();
        bare.dispose();
        far.dispose();
      } finally {
        study.dispose();
      }
    },
    Number(process.env.VITEST_TEST_TIMEOUT ?? 15000),
  );
