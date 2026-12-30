import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { RoutesFile } from '../../model/types';
import { Schedule } from '../../sched/engine';
import { railInputs } from '../../testing/rail-inputs';
import type { TransportRun } from '../../terrain/transport-data';
import { CAR_GAP, CAR_LENGTH } from '../../vignette/cq400';
import { Line, pointInRing, type P2 } from '../../vignette/geom';
import axes from '../fixtures/north-axes-study.json';
import rows from '../fixtures/midtown-rail.json';
import { northCar, northLinePaths, northLineTracks } from '../midtown-marta-rail';
import { berthShift } from '../trains';
import { branchBerths, branchGhost, branchYields, drawBranchStation } from './buckhead-station-adapter';
import { frames, sites } from './buckhead-stations';
import { branchLine, branches, railSection } from './buckhead-track';
import { mains, shortTurns } from './north-track';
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
  const sections = id === 'buckhead'
    ? Array.from({ length: 302 }, (_, i) => i - 124.5)
    : sites.lenox.portals.flatMap(portal => Array.from({ length: 11 }, (_, i) =>
      portal + Math.sign(portal) * (1.75 - .5 * i)));
  for (const u of sections) {
    const rails = locate(u);
    const floorLimit = Math.min(...rails.map(p => p.bed));
    for (const { x, z } of rails) {
      const covering = yields.filter(patch => pointInRing(x, z, patch.ring.map(([px, pz]) => [px, pz])));
      expect(covering.length).toBeGreaterThan(0);
      expect(Math.min(...covering.map(patch => patch.floor(x, z)))).toBeLessThan(floorLimit - (id === 'buckhead' ? .12 : .18));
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
    expect(outline.depthM).toBeCloseTo(referenceY - (a.head + b.head) / 2, 9);
    expect(outline.trackSpacingM).toBeCloseTo(b.v - a.v, 9);
    expect(outline.lengthM).toBe(174);
    expect(outline.stops).toEqual(['marta:stop:906827', 'marta:stop:908717']);
  }
});

const data = resolve(__dirname, '../../../public/data');
const staged = railInputs(data, ['ga/routes.json', 'ga/timetable.json', 'ga/vehicle-types.json']);

it.skipIf(!staged).each(sitesToTest)('fits six cars at every published %s call', (id, branch, stops) => {
  const read = (name: string) => JSON.parse(readFileSync(resolve(data, 'ga', name + '.json'), 'utf8'));
  const rf: RoutesFile = read('routes');
  const schedule = new Schedule(rf, read('timetable'), read('vehicle-types'));
  const origin = { lon: -84.3916, lat: 33.7539 };
  const brookwood = northLineTracks(rows['brookwood-station'] as TransportRun[], -5700);
  const r16 = northLineTracks(axes.map(a => ({ name: a.name, pts: a.pts as P2[] })), -6500);
  const lines = brookwood.map((line, i) => branchLine(new Line([...line.pts, ...r16[i].pts.slice(1),
    ...mains[i].pts.slice(1)]), branch, i));
  const paths = rf.paths.filter(p => p.routeId === 'marta:route:' + branch);
  const runs = northLinePaths({ paths }, origin, lines);
  for (const [pathId, run] of shortTurns({ paths }, origin, lines)) runs.set(pathId, run);
  const directions = new Set<number>();

  for (const { id: pathId } of paths) {
    const calls = stops.flatMap(stop => schedule.stopDistances(pathId, 'marta:stop:' + stop));
    if (!calls.length) continue;
    const run = runs.get(pathId)!;
    expect(run, pathId).toBeDefined();
    directions.add(run.dir);
    const berths = branchBerths(pathId, run, (path, stop) => schedule.stopDistances(path, stop));
    expect(berths.map(b => b.stopS), pathId).toEqual(calls);

    const length = 6 * CAR_LENGTH + 5 * CAR_GAP;
    for (const stop of calls) {
      const centre = stop + berthShift(stop, length, berths);
      for (const s of [centre - length / 2, centre + length / 2]) {
        const pose = northCar(run, s)!;
        expect(pose, pathId).not.toBeNull();
        expect(Math.abs(frames[id].local(pose.x, pose.z)[0]), pathId).toBeLessThan(sites[id].half - 2.9);
      }
    }
  }
  expect(directions).toEqual(new Set([-1, 1]));
});
