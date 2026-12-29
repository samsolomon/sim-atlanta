import { expect, it } from 'vitest';
import { CAR_GAP, CAR_LENGTH } from '../../vignette/cq400';
import { Line, pointInRing } from '../../vignette/geom';
import { northCar } from '../midtown-marta-rail';
import { berthShift } from '../trains';
import { branchBerths, branchGhost, branchYields, drawBranchStation } from './buckhead-station-adapter';
import { frames, sites } from './buckhead-stations';
import { branchLine, branches, railSection } from './buckhead-track';
import { collect, railLocator } from './station-kit';

const sitesToTest = [
  ['buckhead', 'RED', ['908639', '908718']],
  ['lenox', 'GOLD', ['906827', '908717']],
] as const;

it.each(sitesToTest)('berths a six-car train on both real %s tracks', (id, branch, stops) => {
  const length = 6 * CAR_LENGTH + 5 * CAR_GAP;
  for (const side of [0, 1] as const) {
    const [x, z] = branches[branch][side][0];
    const line = branchLine(new Line([[x, z + 100], [x, z]]), branch, side);
    const dir = side === 0 ? -1 : 1;
    const points = line.cum.map(along => ({ along, s: dir > 0 ? along : line.length - along }));
    if (dir < 0) points.reverse();
    const run = { line, dir, points, route: 'marta:route:' + branch };
    const pathId = 'test-path';
    const stopU = id === 'buckhead' ? 150 : -150;
    const [track] = railLocator(branch, railSection, frames[id])(stopU)
      .filter(p => p.x === railSection(branch, p.z)[side === 0 ? 'left' : 'right'].x);
    const i = line.pts.findIndex(p => p[1] < track.z);
    const a = line.pts[i - 1][1], b = line.pts[i][1];
    const along = line.cum[i - 1] + (line.cum[i] - line.cum[i - 1]) * (track.z - a) / (b - a);
    const uncorrected = dir > 0 ? along : line.length - along;
    const berths = branchBerths(pathId, run, (path, stop) =>
      path === pathId && stop === 'marta:stop:' + stops[side] ? [uncorrected] : []);
    expect(berths).toHaveLength(1);
    expect(branchBerths(pathId, run, () => [])).toEqual([]);
    const corrected = uncorrected + berthShift(uncorrected, length, berths);
    expect(Math.abs(corrected - uncorrected)).toBeGreaterThan(40);
    for (const s of [corrected - length / 2, corrected + length / 2]) {
      const pose = northCar(run, s)!;
      const track = railSection(branch, pose.z)[side === 0 ? 'left' : 'right'];
      expect(pose.x).toBeCloseTo(track.x, 4);
      expect(Math.abs(frames[id].local(pose.x, pose.z)[0])).toBeLessThan(sites[id].half - 2.9);
    }
  }
});

it.each(sitesToTest)('builds both %s forms and seats the ground cuts on the signed grade', (id, branch) => {
  const frame = frames[id], locate = railLocator(branch, railSection, frame);
  for (const high of [false, true]) {
    for (const form of ['near', 'far'] as const) {
      const { position, index } = collect(face => drawBranchStation(face, id, form, high));
      expect(index.length).toBeGreaterThan(0);
      expect(position.every(Number.isFinite)).toBe(true);
    }
  }
  const yields = branchYields(id);
  const sections = id === 'buckhead' ? [-124, 0, 176] : sites.lenox.portals;
  for (const u of sections) {
    const rails = locate(u);
    const floorLimit = Math.min(...rails.map(p => p.bed));
    for (const { x, z } of rails) {
      const covering = yields.filter(patch => pointInRing(x, z, patch.ring.map(([px, pz]) => [px, pz])));
      expect(covering.length).toBeGreaterThan(0);
      expect(Math.min(...covering.map(patch => patch.floor(x, z)))).toBeLessThan(floorLimit - .07);
    }
  }
  if (id === 'lenox') {
    const [x, , z] = frame.at(163, 0, 0);
    expect(yields.some(patch => pointInRing(x, z, patch.ring.map(([px, pz]) => [px, pz])))).toBe(false);
  }
});

it('places the Lenox outline at the mean railhead and uses its true normal spacing', () => {
  const [a, b] = railLocator('GOLD', railSection, frames.lenox)(0);
  for (const referenceY of [-20, 10]) {
    const outline = branchGhost(referenceY);
    expect(outline.slug).toBe('lenox');
    expect(referenceY - outline.depthM).toBeCloseTo((a.head + b.head) / 2, 9);
    expect(outline.trackSpacingM).toBeCloseTo(b.v - a.v, 9);
    expect(outline.lengthM).toBe(174);
    expect(outline.stops).toEqual(['marta:stop:906827', 'marta:stop:908717']);
  }
});
