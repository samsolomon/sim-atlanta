import { Raycaster, Vector3 } from 'three';
import { drawRowRailGround, type RowTrackIndex } from '../../src/square-board/row-rail';
import { TRACK_BALLAST_LIFT, TRACK_RAIL_LIFT, drawRaisedTrackBed } from '../../src/terrain/track-bed';
import { expect, it } from 'vitest';
import { MAX_GRADE, SOFFIT_CLEARANCE, northLineGuideway } from '../../src/city/midtown-marta-guideway';
import { distToLine } from '../../src/city/line-distance';
import { medianFixture } from './median.fixture';
import { CAR_LENGTH, CAR_WIDTH } from '../../src/vignette/cq400';
import { Builder, Line } from '../../src/vignette/geom';
import { medianBarriers, medianProfile, medianRowJoin } from './median';

it.each(['straight', 'curved', 'skew'] as const)('clears an elevated ramp on a %s alignment', kind => {
  const input = medianFixture(kind);
  const { profile, piers } = medianProfile(input);
  const road = input.roads[0];
  expect(piers.length).toBeGreaterThan(1);
  for (const i of piers) {
    const c = profile.centre[i];
    expect(distToLine(road.axis, c.x, c.z)).toBeGreaterThanOrEqual(road.halfWidth + Math.hypot(1.2, 2.2));
  }
  for (const track of input.tracks) {
    expect(profile.bridgeAt(track, 0)).toBe(false);
    expect(profile.bridgeAt(track, track.length / 2)).toBe(true);
    expect(profile.bridgeAt(track, track.length)).toBe(false);
    expect(profile.at(track, 0)).toBeCloseTo(0.13);
    expect(profile.at(track, track.length)).toBeCloseTo(0.13);
    let max = 0;
    for (let u = 1; u <= track.length; u++) {
      max = Math.max(max, Math.abs(profile.at(track, u) - profile.at(track, u - 1)));
    }
    expect(max).toBeLessThanOrEqual(MAX_GRADE);
  }
  const hits = profile.centre.filter(c => c.clear !== null);
  expect(hits.length).toBeGreaterThan(6);
  profile.centre.forEach((c, i) => {
    if (c.clear !== null)
      expect(profile.height[i] - 0.15 - profile.depth[i] - road.top).toBeGreaterThanOrEqual(SOFFIT_CLEARANCE - 1e-8);
  });
});

it('rejects a blocked support corridor', () => {
  const input = medianFixture('straight');
  input.roads[0].halfWidth = 40;
  expect(() => medianProfile(input)).toThrow(/pier/);
});

it('rejects a ramp too high to reach from the banks', () => {
  const input = medianFixture('straight');
  input.roads[0].top = 8;
  expect(() => medianProfile(input)).toThrow(/grade/);
});

it('keeps the swept CQ400 corners inside both parapets on the curve', () => {
  const input = medianFixture('curved');
  const { profile } = medianProfile(input);
  const c = profile.centre.filter(p => p.bridge);
  for (const side of [-1, 1]) {
    const face = new Line(c.map(p => [p.x + p.nx * side * (p.half + 0.18), p.z + p.nz * side * (p.half + 0.18)]));
    let gap = Infinity;
    for (const line of input.tracks) {
      for (let s = 200; s < 410; s++) {
        const p = line.at(s);
        for (const u of [-CAR_LENGTH / 2, 0, CAR_LENGTH / 2]) {
          for (const v of [-CAR_WIDTH / 2, CAR_WIDTH / 2]) {
            gap = Math.min(gap, distToLine(face, p.x + u * p.dx + v * p.nx, p.z + u * p.dz + v * p.nz));
          }
        }
      }
    }
    expect(gap).toBeGreaterThan(0.4);
  }
});

it('retains a single outer wall per side on Low', () => {
  const { profile } = medianProfile(medianFixture('straight'));
  const segments = profile.centre.filter(p => p.bridge).length + 1;
  for (const tier of ['high', 'low'] as const) {
    const body = new Builder();
    medianBarriers(body, profile, tier);
    const mesh = body.geometry();
    expect((mesh.index?.count ?? mesh.attributes.position.count) / 3).toBe(
      tier === 'low' ? 4 * segments : 12 * segments + 8);
    mesh.dispose();
  }
});

it('carries both running rails and the field-side cover across the deck, with sleepers on metre centres', () => {
  const input = medianFixture('straight');
  const { profile } = medianProfile(input);
  const mesh = northLineGuideway(input.tracks, profile, input.ground);
  try {
    const pos = mesh.geometry.getAttribute('position');
    const vertices = new Set<string>();
    const key = (x: number, y: number, z: number) => [x, y, z].map(v => Math.round(v * 10000)).join('/');
    for (let i = 0; i < pos.count; i++) vertices.add(key(pos.getX(i), pos.getY(i), pos.getZ(i)));
    for (const track of input.tracks) {
      for (const u of [0, 1, 219, 220, 221, 300, 379, 380, 381, 599, 600]) {
        const { x, z } = track.at(u);
        const h = profile.at(track, u);
        for (const rail of [-0.7175, 0.7175])
          expect(vertices.has(key(x, h + 0.07, z + rail + 0.04)), key(x, h + 0.07, z + rail + 0.04)).toBe(true);
        expect(vertices.has(key(x, h + 0.3, z + Math.sign(z) * 1.61))).toBe(true);
        if (Math.abs(x) > 81) expect(vertices.has(key(x + 0.125, h + 0.04, z + 1.3))).toBe(true);
      }
    }
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

it('rejects a duplicate terminal sample that would collapse the end gauge', () => {
  const input = medianFixture('straight');
  const { pts } = input.tracks[0];
  input.tracks[0] = new Line([...pts, pts[pts.length - 1]]);
  expect(() => medianProfile(input)).toThrow(/degenerate/);
});

it('does not silently solve through an unknown road height', () => {
  const input = medianFixture('straight');
  input.roads[0].top = NaN;
  expect(() => medianProfile(input)).toThrow(/envelope/);
});

it.each([true, false])('matches steel at both row joins, high=%s', high => {
  const input = medianFixture('curved');
  const { profile } = medianProfile(input);
  for (const line of input.tracks) {
    for (const end of ['start', 'end'] as const) {
      const start = end === 'start';
      const s = start ? 0 : line.length;
      const join = medianRowJoin(profile, line, end);
      const p = line.at(s);
      const d = start ? -12 : 12;
      const tip: [number, number] = [p.x + d * p.dx, p.z + d * p.dz];
      const path = new Line(start ? [tip, join.at] : [join.at, tip]);
      const row = new Builder(), deck = new Builder();
      const index: RowTrackIndex = new Map();
      const joins = start ? [undefined, join] as const : [join, undefined] as const;
      const track = { id: 'osm:way:1' as const, pts: path.pts };
      const ground = () => join.bed - TRACK_BALLAST_LIFT;
      Array.from(drawRowRailGround(row, [track], ground, high, index, undefined, () => joins));
      drawRaisedTrackBed(deck, path, () => join.bed, high, joins);
      const target = profile.at(line, s) + 0.07;
      expect(index.get(track.id)![0].railheadAt(start ? path.length : 0)).toBeCloseTo(target, 8);
      expect(join.bed + TRACK_RAIL_LIFT).toBeCloseTo(target, 8);
      for (const builder of [row, deck]) {
        const offsets = new Set<number>();
        for (let i = 0; i < builder.pos.length; i += 3) {
          const x = builder.pos[i] - p.x, z = builder.pos[i + 2] - p.z;
          if (Math.abs(x * p.dx + z * p.dz) < 1e-6 && Math.abs(builder.pos[i + 1] - target) < 1e-6)
            offsets.add(Math.round(10000 * (z * p.dx - x * p.dz)));
        }
        expect([...offsets].sort((a,b) => a-b)).toEqual([-7925, -6425, 6425, 7925]);
      }
    }
  }
});

it('carries the curved ballast to the slab on both sides of each abutment', () => {
  const input = medianFixture('curved');
  const { profile } = medianProfile(input);
  const guideway = northLineGuideway(input.tracks, profile, input.ground);
  try {
    const c = profile.centre;
    const edges = [c.findIndex(p => p.bridge) - 1, c.map(p => p.bridge).lastIndexOf(true) + 1];
    for (const i of edges) {
      const p = c[i];
      for (const across of [-3.5, -2.4, -1, 1, 2.4, 3.5]) {
        for (const along of [-0.15, -0.03, 0.03, 0.15]) {
          const top = new Vector3(p.x + p.nx * across + p.nz * along, profile.height[i] + 1,
            p.z + p.nz * across - p.nx * along);
          const ray = new Raycaster(top, new Vector3(0, -1, 0), 0, 1.2);
          expect(ray.intersectObject(guideway).length, [i, across, along].join('/')).toBeGreaterThan(0);
        }
      }
    }
  } finally {
    guideway.geometry.dispose();
    guideway.material.dispose();
  }
});
