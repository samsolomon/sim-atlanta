import { expect, it } from 'vitest';
import { CAR_GAP, CAR_LENGTH } from '../../vignette/cq400';
import { Line, type P2 } from '../../vignette/geom';
import { CANTERBURY_START, GOLD_JOIN, NORTH_PORTAL_BACKS, SOUTH_HOOD_BACK } from './buckhead-bores';
import { branchPose, branchVisibility } from './buckhead-car';
import { frames, sites } from './buckhead-stations';
import { branchLine, branches, railSection } from './buckhead-track';
import { datum } from './station-kit';

const routes = ['RED', 'GOLD'] as const;
const sides = [0, 1] as const;

function clockLine(route: typeof routes[number], side: typeof sides[number]) {
  const [x, z] = branches[route][side][0];
  return branchLine(new Line([[x - 5, z + 20], [x, z]]), route, side);
}

function metresAtZ(line: Line, z: number) {
  const i = line.pts.findIndex(p => p[1] <= z);
  const a = line.pts[i - 1][1], b = line.pts[i][1];
  return line.cum[i - 1] + (z - a) / (b - a) * (line.cum[i] - line.cum[i - 1]);
}

it.each(routes)('puts each %s bogie and Follow sample on the signed rail across Canterbury', route => {
  for (const side of sides) {
    const line = clockLine(route, side);
    for (const z of [CANTERBURY_START, GOLD_JOIN]) {
      const joining = metresAtZ(line, z);
      for (const dir of [-1, 1]) for (let step = -85; step <= 85; step += 5) {
        for (let car = 0; car < 6; car++) {
          const centre = joining + step + dir * (2.5 - car) * (CAR_LENGTH + CAR_GAP);
          for (const offset of [-7.75, 0, 7]) {
            const pose = branchPose(route, side, line, centre + dir * offset);
            const track = railSection(route, pose.z)[side === 0 ? 'left' : 'right'];
            expect(pose.x).toBeCloseTo(track.x, 3);
            expect(pose.head).toBeCloseTo(track.head, 9);
            expect(pose.dz).toBeLessThan(0);
          }
        }
      }
    }
  }
});

it.each(routes)('keeps %s tails at their actual edge and admits the same parts on return', route => {
  for (const side of sides) {
    const line = clockLine(route, side);
    const edge = branchPose(route, side, line, line.length);
    for (const shift of [-18, -5, 0, 5, 18]) {
      const along = line.length + shift;
      const rear = branchPose(route, side, line, along - CAR_LENGTH / 2);
      const front = branchPose(route, side, line, along + CAR_LENGTH / 2);
      const a: P2 = [rear.x, rear.z], b: P2 = [front.x, front.z];
      const out = branchVisibility(route, side, a, b);
      const back = branchVisibility(route, side, b, a);
      expect(back).toHaveLength(out.length);
      if (shift === 18) expect(out).toEqual([]);
      else {
        expect(out).toHaveLength(1);
        const end = shift === -18 ? 1 : .5 - shift / CAR_LENGTH;
        expect(out[0].kind).toBe('solid');
        expect(out[0].from).toBe(0);
        expect(out[0].to).toBeCloseTo(end, 9);
        expect(back[0].from).toBeCloseTo(1 - end, 9);
        expect(back[0].to).toBe(1);
      }
    }
    const [a, b] = branches[route][side].slice(-2);
    expect(edge.head).toBeCloseTo(b[2] - datum + .07, 9);
    const beyond = branchPose(route, side, line, line.length + 10);
    expect(beyond.head - edge.head).toBeCloseTo(10 * (b[2] - a[2]) / Math.hypot(b[0] - a[0], b[1] - a[1]), 6);
  }
});

it('clips on the separate north hood backs and the common south hood back', () => {
  for (const side of sides) for (const z of [SOUTH_HOOD_BACK, NORTH_PORTAL_BACKS[side]]) {
    const section = railSection('RED', z)[side === 0 ? 'left' : 'right'];
    const a: P2 = [section.x - 10 * section.dx, z - 10 * section.dz];
    const b: P2 = [section.x + 10 * section.dx, z + 10 * section.dz];
    const parts = branchVisibility('RED', side, a, b);
    expect(parts.map(part => part.kind)).toEqual(z === SOUTH_HOOD_BACK ? ['solid', 'outline'] : ['outline', 'solid']);
    expect(parts[0].to).toBeCloseTo(.5, 9);
    expect(parts[0].to).toBe(parts[1].from);
  }
  const z = (NORTH_PORTAL_BACKS[0] + NORTH_PORTAL_BACKS[1]) / 2;
  const { left, right } = railSection('RED', z);
  expect(branchVisibility('RED', 0, [left.x, z], [left.x, z])[0].kind).toBe('solid');
  expect(branchVisibility('RED', 1, [right.x, z], [right.x, z])[0].kind).toBe('outline');
});

it('switches Gold to outline at the same oblique dark faces as Lenox', () => {
  for (const portal of sites.lenox.portals) {
    const u = portal - Math.sign(portal) * sites.lenox.mouth;
    const span = (v: number) => [u - 10, u + 10].map(at => {
      const [x, , z] = frames.lenox.at(at, v, 0);
      return [x, z] as P2;
    });
    for (const side of sides) {
      const [a, b] = span(side === 0 ? -3 : 3);
      const parts = branchVisibility('GOLD', side, a, b);
      const kinds = portal < 0 ? ['solid', 'outline'] : ['outline', 'solid'];
      expect(parts.map(part => part.kind)).toEqual(kinds);
      expect(parts[0].to).toBeCloseTo(.5, 9);
      expect(parts[0].to).toBe(parts[1].from);
      expect(branchVisibility('GOLD', side, b, a).map(part => part.kind)).toEqual([...kinds].reverse());
    }
  }
});

it('keeps the Lenox Follow target on the signed grade inside the covered station', () => {
  for (const side of sides) {
    const line = clockLine('GOLD', side);
    const centre = metresAtZ(line, sites.lenox.centre[1]);
    for (const dir of [-1, 1]) for (let car = 0; car < 6; car++) {
      const along = centre + dir * (2.5 - car) * (CAR_LENGTH + CAR_GAP);
      const p = branchPose('GOLD', side, line, along);
      const rear = branchPose('GOLD', side, line, along - dir * CAR_LENGTH / 2);
      const front = branchPose('GOLD', side, line, along + dir * CAR_LENGTH / 2);
      const section = railSection('GOLD', p.z);
      const rail = side === 0 ? section.left : section.right;
      expect(p.head).toBeCloseTo(rail.head, 9);
      expect(p.x).toBeCloseTo(rail.x, 3);
      expect(branchVisibility('GOLD', side, [rear.x, rear.z], [front.x, front.z])).toEqual([
        { from: 0, to: 1, kind: 'outline' },
      ]);
    }
  }
});
