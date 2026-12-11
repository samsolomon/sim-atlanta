// The sliced and pruned mount steps against copies of the loops they replaced: same bytes, same
// answers, wherever a sliced build yields.
import { expect, it } from 'vitest';
import { runEveryStep, runSync } from '../core/slice';
import type { GroundManifest } from '../terrain/grid';
import type { TransportRun } from '../terrain/transport-data';
import { segDist, type P2 } from '../vignette/geom';
import { brookwoodBedNavd88M, brookwoodBounds, brookwoodGrid, brookwoodGridSteps } from './brookwood';
import { corridor } from './brookwood-corridor';
import survey from './fixtures/brookwood.json';
import railRows from './fixtures/midtown-rail.json';
import tunnelRuns from './fixtures/midtown-tunnel.json';
import { northLineGuideway, northLineGuidewaySteps, northLineProfile, northLineProfileSteps } from './midtown-marta-guideway';
import { northLineTracks } from './midtown-marta-rail';
import { inMappedTunnel } from './vehicle-follow';

/** Byte equality of two typed arrays: toEqual walks them element by element, seconds on these. */
const same = (a: ArrayBufferView, b: ArrayBufferView) =>
  Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));

/** brookwoodGrid's grading as it was: every segment at every node, the bed worked out per node. */
function gradedBefore(manifest: GroundManifest, bytes: ArrayBuffer) {
  const data = new DataView(bytes.slice(0));
  const { bounds, stepM, cols, rows, scaleM, offsetM, noData } = manifest;
  const tracks = [corridor.main1.pts, corridor.main2.pts, survey.steelLead as P2[], corridor.siding.pts];
  const segments = tracks.flatMap(line => line.slice(1).map((b, i) => {
    const a = line[i];
    return { a, b, minX: Math.min(a[0], b[0]) - 16, maxX: Math.max(a[0], b[0]) + 16,
      minZ: Math.min(a[1], b[1]) - 16, maxZ: Math.max(a[1], b[1]) + 16 };
  }));
  for (let row = 0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    for (let col = 0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      const surveyed = x >= brookwoodBounds.minX && x <= brookwoodBounds.maxX &&
        z >= brookwoodBounds.minZ && z <= brookwoodBounds.maxZ;
      if (!surveyed && x >= brookwoodBounds.minX && x <= brookwoodBounds.maxX) continue;
      const offset = 2 * (row * cols + col), sample = data.getInt16(offset, true);
      if (sample === noData) continue;
      const h = sample * scaleM + offsetM, bed = brookwoodBedNavd88M(x) - 0.16;
      const fills = !surveyed || x < brookwoodBounds.minX + 20 || x > brookwoodBounds.maxX - 20;
      if (fills ? Math.abs(h - bed) < 0.01 : h <= bed) continue;
      let gap = Infinity;
      for (const g of segments) {
        if (x < g.minX || x > g.maxX || z < g.minZ || z > g.maxZ) continue;
        gap = Math.min(gap, segDist(x, z, g.a, g.b));
      }
      const reach = surveyed && !(fills && h < bed) ? 16 : 6;
      if (gap >= reach) continue;
      if (h < bed && !fills) continue;
      const f = Math.min(1, (reach - gap) / (reach === 16 ? 6 : 2));
      data.setInt16(offset, Math.round((h + f * (bed - h) - offsetM) / scaleM), true);
    }
  }
  return new Uint8Array(data.buffer);
}

it('grades the Brookwood ground to the same bytes, in one task or a row at a time', async () => {
  const stepM = 5, minX = -1300, minZ = -5900, cols = 461, rows = 401;
  const manifest: GroundManifest = {
    version: 1, rows, cols, stepM, bounds: { minX, maxX: minX + (cols - 1) * stepM, minZ, maxZ: minZ + (rows - 1) * stepM },
    scaleM: 0.1, offsetM: 0, noData: -32768, encoding: 'signed int16 little-endian',
    vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 270 }, sha256: '',
  };
  // Ground from 15 m under the bed to 15 m over it, with some voids.
  const heights = new Int16Array(rows * cols);
  for (let i = 0; i < heights.length; i++)
    heights[i] = i % 97 === 0 ? -32768 : Math.round((brookwoodBedNavd88M(minX + (i % cols) * stepM) + ((i * 7919) % 301) / 10 - 15) * 10);
  const input = heights.buffer;
  const before = gradedBefore(manifest, input);
  expect(same(before, new Uint8Array(input))).toBe(false);
  expect(same(new Uint8Array(brookwoodGrid(manifest, input).copyBytes()), before)).toBe(true);
  let yields = 0;
  const sliced = await runEveryStep(brookwoodGridSteps(manifest, input), () => yields++);
  expect(same(new Uint8Array(sliced.copyBytes()), before)).toBe(true);
  expect(yields).toBe(rows);
});

it('claims the same points as mapped tunnel with the bounds test', () => {
  /** inMappedTunnel as it was: every segment of every way. */
  const before = (x: number, z: number, reach: number) => {
    for (const { pts } of tunnelRuns) {
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const dx = bx - ax, dz = bz - az;
        const raw = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
        const t = Math.max(0, Math.min(1, raw));
        const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
        const end = (raw < 0 && i === 1) || (raw > 1 && i === pts.length - 1);
        if (d <= (end ? 3 : reach)) return true;
      }
    }
    return false;
  };
  const points = tunnelRuns.flatMap(r => r.pts);
  // Around every mapped point, out past the widest reach: the box edges are exercised there.
  let claimed = 0, differ = 0;
  for (const reach of [0, 6, 20])
    for (const [px, pz] of points)
      for (let dx = -24; dx <= 24; dx += 3)
        for (let dz = -24; dz <= 24; dz += 3) {
          const was = before(px + dx, pz + dz, reach);
          claimed += +was;
          if (inMappedTunnel(px + dx, pz + dz, reach) !== was) differ++;
        }
  expect(claimed).toBeGreaterThan(2_500);
  expect(differ).toBe(0);
});

it('builds the same North Line profile and guideway however it is sliced', async () => {
  const rows = railRows['brookwood-station'] as TransportRun[];
  const tracks = northLineTracks(rows, -5700);
  const ground = (x: number, z: number) => Math.sin(x / 40) * 3 + Math.cos(z / 70) * 4;
  const whole = northLineProfile(tracks, rows, ground);
  let yields = 0;
  const profile = await runEveryStep(northLineProfileSteps(tracks, rows, ground), () => yields++);
  expect(yields).toBeGreaterThan(10);
  expect([profile.height, profile.target, profile.centre]).toEqual([whole.height, whole.target, whole.centre]);
  const a = runSync(northLineGuidewaySteps(tracks, whole, ground));
  yields = 0;
  const b = await runEveryStep(northLineGuidewaySteps(tracks, profile, ground), () => yields++);
  expect(yields).toBeGreaterThan(10);
  const c = northLineGuideway(tracks, whole, ground);
  for (const name of ['position', 'normal', 'color']) {
    const was = a.geometry.getAttribute(name).array;
    expect(same(b.geometry.getAttribute(name).array, was), name).toBe(true);
    expect(same(c.geometry.getAttribute(name).array, was), name).toBe(true);
  }
}, 120_000);
