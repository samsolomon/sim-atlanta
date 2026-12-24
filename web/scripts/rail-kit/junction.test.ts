import { describe, expect, it } from 'vitest';
import { Box3, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { Builder } from '../../src/vignette/geom';
import { canterbury, checkJoin, junction } from './junction';
import { approach, branchLength, drawTurnout, exit, frog, gauge, run, trackPort } from './turnout';
import { routeMetres } from './route-interval';
import { loadFixture } from './preview';

const graph = junction([...canterbury].reverse());
for (const t of canterbury) describe(t.track, () => {
  for (const direction of [1, -1] as const) {
    for (const path of ['red', 'gold', 'turn']) it(path + ' direction ' + direction, () => {
      const rows = graph.path({ track: t.track, path, direction });
      const legs = path === 'turn' ? ['stem'] : ['stem', path === 'red' ? '400' : 'north'];
      if (direction < 0) legs.reverse();
      expect(rows.map(r => r.edge.id)).toEqual(legs.map(l => t.track + '/' + l));
      expect(rows[0].offset).toBe(0);
      if (path === 'turn') return;
      expect(rows[1].offset).toBe(rows[0].edge.length);
      expect(routeMetres(rows[0], rows[1].offset)).toBe(approach);
      expect(routeMetres(rows[1], rows[1].offset)).toBe(approach);
      const branch = rows[direction === 1 ? 1 : 0];
      expect(branch.edge.length).toBe(path === 'red' ? branchLength : exit);
      const port = graph.ports.get(branch.edge.to)!;
      expect(Math.hypot(port.x - t.x, port.z - t.z)).toBeCloseTo(branch.edge.length, 9);
      expect(Math.sign(port.dx)).toBe(path === 'red' ? t.hand : 0);
    });
  }

  for (const low of [false, true]) it('supports both wheel paths and trims the shared throat, low=' + low, () => {
    const panel = { ...t, grade: .021 };
    const b = new Builder();
    drawTurnout(b, panel, low);
    const mesh = new Mesh(b.geometry(), new MeshBasicMaterial());
    function hits(s: number, x: number) {
      const y = panel.railhead + panel.grade * s;
      const ray = new Raycaster(new Vector3(panel.x + x, y + 1, panel.z - s), new Vector3(0, -1, 0));
      return ray.intersectObject(mesh).map(h => Math.round(1000 * (y - h.point.y)));
    }
    try {
      for (const s of [-20.3, -.01, 0, .01, 1.79, 1.81, frog - .02, frog, frog + .02, 86.1,
        ...Array.from({ length: 440 }, (_, i) => i * .251 + .017)]) {
        for (const slope of [0, t.hand / run]) for (const sign of [-1, 1]) {
          const x = slope * Math.max(s, 0) + sign * gauge / 2 * Math.hypot(1, slope);
          const depths = hits(s, x);
          expect(Math.abs(depths[0])).toBe(0);
          expect(depths).toContain(70);
        }
      }
      // Off the triangle diagonals, exactly one timber and one bed under
      // both wheelsets until separation, then daylight between the beds.
      for (let i = 0; i < 51; i++) {
        const s = i + .433;
        expect(hits(s, t.hand * s / (2 * run) + .0017).filter(h => h > 10))
          .toEqual(low ? [70] : [30, 70]);
      }
      expect(hits(82.45, t.hand * 2)).toEqual([]);
      expect(hits(frog + .021, t.hand * gauge / 2).filter(h => h === 0)).toHaveLength(1);
    } finally {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  });
});

it('rejects conflicting switch IDs, invalid grades and coincident but incompatible ports', () => {
  const t = canterbury[0];
  expect(() => junction([t, { ...t, hand: -1 }])).toThrow(/Conflicting/);
  expect(() => junction([{ ...t, grade: .05 }])).toThrow(/Invalid/);
  const p = trackPort(t, '400');
  checkJoin(p, { ...p });
  for (const change of [{ railhead: p.railhead + 5 }, { id: 'overpass' }, { grade: .01 },
    { finish: 'slab' }, { gauge: 1 }, { dx: -p.dx }, { x: p.x + .1 }])
    expect(() => checkJoin(p, { ...p, ...change })).toThrow(/Incompatible/);
});

it('loads two separated CQ400s in the lab and stays inside the Low turnout allocation', async () => {
  const params = new URLSearchParams('view=models&dev&kit=junction');
  const fixture = (await loadFixture(params))!;
  for (const low of [false, true]) {
    const { meshes } = fixture(params, low, { value: 1 });
    try {
      const [track, , red, gold] = meshes;
      const box = (m: Mesh) => new Box3().setFromObject(m);
      expect(box(red).min.x - box(gold).max.x).toBeGreaterThan(1);
      expect(red.position.x).toBeGreaterThan(6);
      expect(gold.position.x).toBeCloseTo(-2.4);
      const count = track.geometry.attributes.position.count / 3;
      if (low) expect(count).toBeLessThanOrEqual(1500);
      else expect(count).toBeGreaterThan(700);
    } finally {
      for (const m of meshes) {
        m.geometry.dispose();
        for (const mat of [m.material].flat()) mat.dispose();
      }
    }
  }
});
