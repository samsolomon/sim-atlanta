import { expect, it } from 'vitest';
import { Raycaster, Vector3, type Mesh } from 'three';
import land from '../../../pipeline/prototypes/canterbury/ground.json';
import profile from '../../../pipeline/prototypes/canterbury/profile.json';
import { CAR_LENGTH, CAR_GAP } from '../../src/vignette/cq400';
import { DECK_FROM, SOUTH, alignment, drawCanterbury, ground, groundGrid, local, nearest, panels, pointAt, railLine } from './canterbury-track';
import { TRAINS } from './canterbury.preview';
import { canterbury } from './junction';
import { loadFixture } from './preview';
import { gauge, trackPort } from './turnout';

const build = async (low: boolean) =>
  (await loadFixture(new URLSearchParams('view=models&dev&kit=canterbury')))!(new URLSearchParams(), low, { value: 0 });
function heights(mesh: Mesh, x: number, z: number, from = 40) {
  return new Raycaster(new Vector3(x, from, z), new Vector3(0, -1, 0)).intersectObject(mesh).map(h => h.point.y);
}

/** The plan Sam approved in K7: where each curve ran at these distances north, in the kit's frame. */
const APPROVED: Record<string, [number, number][]> = {
  '400-east': [[7.9, -162.6], [.5, -231.3], [-13.5, -291.5]],
  'north-east': [[1, -162.6], [-5.7, -228.1], [-20, -290.5]],
  '400-west': [[-12.4, -194.4], [-22.7, -255.6], [-37.9, -310]],
  'north-west': [[-6.3, -194.8], [-17, -259.6], [-31.6, -310]],
};

it('keeps the approved switches and plan', () => {
  panels.forEach((p, i) => {
    const { grade, railhead, ...plan } = p, { grade: g, railhead: r, ...old } = canterbury[i];
    expect(plan).toEqual(old);
    // Both panels lie on one slope, within 10 cm of the survey at each end.
    expect([g, r]).toEqual([0, .07]);
    expect(railhead - .07).toBeCloseTo(grade * (panels[0].z - p.z), 9);
  });
  for (const w of alignment()) for (const [x, z] of APPROVED[w.name]) expect(nearest(w.points, x, z).off, w.name + z).toBeLessThan(.6);
});

it('joins every track to its switch and follows the surveyed heights', () => {
  for (const w of alignment()) {
    const port = trackPort(w.panel, w.leg), [a, b] = w.points;
    expect([a[0], a[1] + .07, a[2]]).toEqual([port.x, port.railhead, port.z]);
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    // Half the turn of one fitted chord. K7 left the outer panels with a 2.4 degree kink.
    expect((b[0] - a[0]) / l * port.dx + (b[2] - a[2]) / l * port.dz).toBeGreaterThan(Math.cos(.025));
    let worst = 0;
    for (const [, x, h, z] of profile.find(t => t.track === w.name)!.rows) {
      const p = local(x, h, z), near = nearest(w.points, p[0], p[2]);
      if (p[2] > port.z - 60 || near.off > .5) continue;
      worst = Math.max(worst, Math.abs(near.p[1] - p[1]));
    }
    expect(worst, w.name).toBeLessThan(.11);
  }
});

for (const low of [true, false]) {
  it('runs both rails without a gap from the south edge to the cut, low=' + low, async () => {
    const [track] = (await build(low)).meshes;
    for (const w of alignment()) {
      const line = railLine(w);
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]], [dx, dz] = [b[0] - a[0], b[2] - a[2]], l = Math.hypot(dx, dz);
        for (let s = .5; s < l - .3; s += 3) for (const side of [-1, 1]) {
          const u = side * gauge / 2, x = a[0] + (dx * s - dz * u) / l, z = a[2] + (dz * s + dx * u) / l;
          const y = a[1] + (b[1] - a[1]) * s / l;
          expect(heights(track, x, z).some(h => Math.abs(h - y) < .02), `${w.name} ${x.toFixed(1)} ${z.toFixed(1)}`).toBe(true);
        }
      }
    }
  });

  it('leaves no hole between the two centre tracks, low=' + low, async () => {
    const [track] = (await build(low)).meshes, [ne, , nw] = alignment();
    const line = railLine(ne), length = nearest(line, ne.points.at(-1)![0], ne.points.at(-1)![2]).s;
    for (let s = 1; s < length - 6; s += 1) {
      const p = pointAt(line, s), q = nearest(railLine(nw), p[0], p[2]).p, y = (p[1] + q[1]) / 2;
      const over = heights(track, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, y + 1);
      expect(over[0], 's ' + s).toBeGreaterThan(y - .35);
    }
  });

  it('holds the study board below every bed, low=' + low, async () => {
    const [, land] = (await build(low)).meshes;
    for (const w of alignment()) {
      const line = railLine(w), length = nearest(line, ...(([x, , z]) => [x, z] as const)(line.at(-1)!)).s;
      for (let s = 1; s < length; s += 2) {
        const [x, y, z] = pointAt(line, s);
        for (const u of [-1.6, 0, 1.6]) for (const h of heights(land, x + u, z)) expect(h, `${w.name} ${s}`).toBeLessThan(y - .25);
      }
    }
  });

  it('spends the agreed triangles in one static draw, low=' + low, async () => {
    const study = await build(low), [track, land, ...cars] = study.meshes;
    const total = track.geometry.attributes.position.count / 3;
    expect(Object.values<number>(track.userData.parts).reduce((a, b) => a + b, 0)).toBe(total);
    expect(total).toBeLessThanOrEqual(low ? 2550 : 7800);
    expect(land.name).toBe('Study ground');
    expect(cars.every(c => c.name === 'Scale CQ400')).toBe(true);
    if (low) {
      // low-budget.md: 1,500 for the switches, 4.7 a metre for running track, two tracks to a metre.
      const metres = alignment().reduce((s, w) => s + w.s.at(-1)!, 0) / 2;
      expect(track.userData.parts.switches).toBeLessThanOrEqual(1500);
      expect(total - track.userData.parts.switches).toBeLessThan(4.7 * metres);
    }
  });
}

it('ramps the deck walls out of the grade at each abutment', async () => {
  const [track] = (await build(true)).meshes;
  for (const name of ['400-east', '400-west'] as const) {
    const w = alignment().find(q => q.name === name)!;
    const [, x, h, z] = profile.find(t => t.track === name)!.rows.find(r => r[0] === DECK_FROM[name])!;
    const [px, , pz] = local(x, h, z), start = nearest(w.points, px, pz).s;
    for (const side of [-1, 1]) {
      const wall = (s: number) => {
        const p = pointAt(w.points, s), q = nearest(w.points, p[0], p[2]);
        return heights(track, p[0] - q.dz * side * 2.9, p[2] + q.dx * side * 2.9, p[1] + 5)[0] - p[1];
      };
      const full = side === w.side ? 1.5 : name === '400-west' ? .6 : .5, rise = [8.5, 6.5, 4.5, 2.5, .5].map(back => wall(start - back));
      expect(rise[0], name + side).toBeLessThan(full * .15);
      for (let i = 1; i < rise.length; i++) expect(rise[i], name + side).toBeGreaterThan(rise[i - 1]);
      expect(rise[4]).toBeGreaterThan(full * .85);
      expect(wall(start + .5)).toBeCloseTo(full, 1);
    }
  }
});

it('raises the west inner wall from 0.6 to 1.05 m between 360 and 440 m past the split', async () => {
  const [track] = (await build(true)).meshes, w = alignment().find(q => q.name === '400-west')!;
  const rows = profile.find(t => t.track === w.name)!.rows;
  for (const [s, top] of [[340, .6], [360, .6], [380, .67], [400, .825], [420, .98], [440, 1.05], [460, 1.05]]) {
    const [, x, h, z] = rows.find(r => r[0] === s)!, p = local(x, h, z), q = nearest(w.points, p[0], p[2]);
    const wall = heights(track, q.p[0] + q.dz * w.side * 2.9, q.p[2] - q.dx * w.side * 2.9, q.p[1] + 5)[0] - q.p[1];
    expect(Math.abs(wall - top), `${s} m: ${wall.toFixed(3)}`).toBeLessThan(.03);
  }
});

it('puts a whole train on each of the four tracks, wheels on the rails', async () => {
  const { meshes } = await build(true), ways = alignment();
  expect(TRAINS.map(t => t.name).sort()).toEqual(['400-east', '400-west', 'north-east', 'north-west']);
  expect(TRAINS.map(t => [t.name, t.direction])).toContainEqual(['400-west', -1]);
  for (const t of TRAINS) {
    const cars = meshes.filter(m => m.userData.track === t.name), rails = railLine(ways.find(w => w.name === t.name)!);
    expect(cars).toHaveLength(4);
    for (const [i, car] of cars.entries()) {
      for (const bogie of [7, -7.75]) {
        const p = car.localToWorld(new Vector3(0, 0, bogie)), near = nearest(rails, p.x, p.z);
        expect(near.off).toBeLessThan(.05);
        expect(Math.abs(near.p[1] - p.y)).toBeLessThan(.03);
      }
      if (i) expect(car.position.distanceTo(cars[i - 1].position)).toBeCloseTo(CAR_LENGTH + CAR_GAP, 0);
      const end = rails.at(-1)!;
      expect(Math.hypot(car.position.x - end[0], car.position.z - end[2])).toBeGreaterThan(CAR_LENGTH / 2 + .5);
      expect(car.position.z).toBeLessThan(SOUTH - CAR_LENGTH / 2);
    }
  }
});

it('reads the ground table at its own points and holds the edge value past them', () => {
  const rows = land.rows.length - 1, columns = land.offsets.length - 1, y = (i: number, k: number) => groundGrid[i][k][1];
  // Straight past an edge, away from the row or column before it.
  const past = (a: number[], b: number[]) => {
    const l = Math.hypot(a[0] - b[0], a[2] - b[2]);
    return ground(a[0] + (a[0] - b[0]) / l * 5, a[2] + (a[2] - b[2]) / l * 5);
  };
  for (let i = 0; i <= rows; i += 4) {
    for (let k = 4; k <= columns - 4; k++) expect(ground(groundGrid[i][k][0], groundGrid[i][k][2]), `${i} ${k}`).toBeCloseTo(y(i, k), 0);
    expect(past(groundGrid[i][columns], groundGrid[i][columns - 1]), 'right of row ' + i).toBeCloseTo(y(i, columns), 0);
    expect(past(groundGrid[i][0], groundGrid[i][1]), 'left of row ' + i).toBeCloseTo(y(i, 0), 0);
  }
  for (let k = 4; k <= columns - 4; k++) {
    expect(past(groundGrid[rows][k], groundGrid[rows - 1][k]), 'north of column ' + k).toBeCloseTo(y(rows, k), 0);
    expect(past(groundGrid[0][k], groundGrid[1][k]), 'south of column ' + k).toBeCloseTo(y(0, k), 0);
  }
});

it('agrees with the separate track survey about the ground under the centre pair', () => {
  // The centre bed lies on the ground, so its own lidar samples check the ground table.
  const off: number[] = [];
  for (const name of ['north-east', 'north-west']) for (const [s, x, h, z] of profile.find(t => t.track === name)!.rows) {
    if (s > 590) continue;
    const p = local(x, h, z);
    off.push(Math.abs(ground(p[0], p[2]) - p[1]));
  }
  expect(off.length).toBeGreaterThan(500);
  expect(Math.max(...off)).toBeLessThan(1);
  expect(off.sort((a, b) => a - b)[off.length >> 1]).toBeLessThan(.2);
});

it('stops all four tracks on one line wherever the length is set', () => {
  for (const length of [600, 700]) {
    const ends = alignment(length).map(w => w.points.at(-1)!), a = ends[1], b = ends[3];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (const p of ends) expect(Math.abs((p[0] - a[0]) * (b[2] - a[2]) - (p[2] - a[2]) * (b[0] - a[0])) / l).toBeLessThan(.02);
    expect(drawCanterbury(true, { length }).builder.vertices).toBeGreaterThan(0);
  }
  expect(() => alignment(5000)).toThrow(/height/);
});

it('stands the decks above ground from where the survey calls them bridge', () => {
  for (const name of ['400-east', '400-west'] as const) {
    const w = alignment().find(q => q.name === name)!;
    const rows = profile.find(t => t.track === name)!.rows.filter(r => r[0] > DECK_FROM[name] + 40 && r[0] < 590);
    for (const [, x, h, z] of rows) {
      const p = local(x, h, z);
      expect(p[1] - ground(p[0], p[2]), name + z).toBeGreaterThan(1.45);
    }
    expect(w.points.length).toBeGreaterThan(10);
  }
});
