import { describe, expect, it, vi } from 'vitest';
import { Schedule, pointAt } from '../sched/engine';
import type { RoutesFile, TimetableFile, TrainState, VehicleType } from '../model/types';
import { makeProjector } from '../core/scene-data';
import { Line } from '../vignette/geom';
import { createBrookwood } from './brookwood';
import { corridor } from './brookwood-corridor';
import { FREIGHT_SPEED_MPS, NORCROSS_PROFILE, norcrossPassage, THROUGH_SLOT_MS } from './brookwood-freight';
import { maxTrainLength } from './freight-consist';
import { northFreightMain } from './norcross-north-study';
import { nsRunningTracks } from './tiles/buckhead-ns-line';
import { crossesLenox } from './lenox-cover';
import { leadFirst } from './vehicle-follow';
import fixture from './fixtures/brookwood-timetable.json';

const project = makeProjector({ lon: -84.3916, lat: 33.7539 });
const schedule = new Schedule(fixture.routes as RoutesFile, fixture.timetable as unknown as TimetableFile, fixture.vehicles as VehicleType[]);
const amtrakAt = (ms: number) => schedule.trainsAt(new Date(ms), 'amtrak');

function build(low: boolean) {
  const tracks = nsRunningTracks(low);
  const canvas = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvas }) });
  try {
    const model = createBrookwood(323.8, !low, northFreightMain, { tracks, amtrakAt });
    model.setNorthEdge(-5700);
    model.mountNorthRail(() => tracks[1].railheadAt(0), () => tracks[0].railheadAt(0));
    model.setStripRail(true, () => -67);
    return { model, tracks };
  } finally { vi.unstubAllGlobals(); }
}

it('cuts stock and light pools at both Lenox walks including a pool spanning both', () => {
  const a = {x:3072,z:-10128}, b = {x:3102,z:-10128};
  expect(crossesLenox(a)).toBe(false);
  expect(crossesLenox(b)).toBe(false);
  expect(crossesLenox(a,b)).toBe(true);
  expect(crossesLenox(b,a)).toBe(true);
  expect(crossesLenox({x:3088,z:-10128})).toBe(true);
});

describe.each([false,true])('Norcross through service (low=%s)', low => {
  it('keeps all nine cars through the R16 handoff on each recorded Crescent path, through Lenox to the east cut', () => {
    const { model, tracks } = build(low);
    try {
      expect(fixture.routes.paths).toHaveLength(2);
      for (const path of fixture.routes.paths) {
        const geom = { coords: Float64Array.from(path.coords), cum: Float64Array.from(path.cum) };
        const dir = path.coords[1] > path.coords.at(-1)! ? -1 : 1;
        let last = NaN, seam = false, cover = false, east = false;
        for (let s = 0; s < geom.cum.at(-1)!; s += 4) {
          const pt = pointAt(geom,s);
          const [x,z] = project(pt.lon,pt.lat);
          if (z > -6250 || x > 3690) continue;
          const train = { ...pt, id: 'crescent', routeId: path.routeId, s: { value:s, tier:'scheduled' } } as TrainState;
          model.update([train],low ? 0 : 1);
          const cars = leadFirst(model.cars.children);
          if (x < 3340 && z < -6250) {
            expect(cars.length).toBe(9);
            expect(cars.every(c => c.shown === undefined)).toBe(true);
            if (Number.isFinite(last)) expect(dir * (last - cars[0].z)).toBeGreaterThan(0);
            last = cars[0].z;
          }
          if (Math.abs(z + 6500) < 3) {
            seam = true;
            model.setStripRail(false);
            model.update([train],0);
            expect(leadFirst(model.cars.children).length).toBeLessThan(9);
            expect(model.canUnmountNorthRail()).toBe(false);
            const backing = () => -67;
            expect(model.canUnmountNorthRail(backing)).toBe(true);
            model.setStripRail(true, backing);
            model.unmountNorthRail();
            model.update([train],0);
            expect(leadFirst(model.cars.children)).toHaveLength(9);
            model.mountNorthRail(() => -67, () => tracks[0].railheadAt(0));
          }
          if (Math.abs(z + 10128) < 4) cover = true;
          if (x > 3470 && cars.length && cars.length < 9) east = true;
          if (x > 3660) expect(cars.length).toBe(0);
        }
        expect({seam,cover,east}).toEqual({seam:true,cover:true,east:true});
      }
    } finally { model.dispose(); }
  });

  it('carries both seeded passages past every joint without resetting the clock on a detail swap', () => {
    const { model, tracks } = build(low);
    const start = new Line(corridor.main2.pts).length + northFreightMain.length;
    const length = start + tracks[1].line.length;
    expect(length + maxTrainLength(NORCROSS_PROFILE) + 6).toBeLessThan(THROUGH_SLOT_MS * FREIGHT_SPEED_MPS / 1000);
    try {
      for (const slot of [0,1]) {
        const plan = norcrossPassage(slot);
        const seen = new Set<number>();
        for (let ms = 0; ms < THROUGH_SLOT_MS; ms += 500) {
          const time = slot * THROUGH_SLOT_MS + ms;
          const travel = ms * FREIGHT_SPEED_MPS / 1000;
          model.updateFreight(time);
          const cars = leadFirst(model.freightPoses.children);
          if (travel > plan.lengthM + 5 && travel < length - 5 && cars.length !== plan.units.length)
            throw Error('Partial train at ' + travel);
          if (travel > length + plan.lengthM + 6 && cars.length) throw Error('Tail past edge');
          if (travel > plan.lengthM + 5 && travel < length - 5) {
            const lead = model.freightPoses.children[0];
            const s = (slot ? length - travel : travel) - (slot ? -1 : 1)*lead.userData.lengthM/2 - start;
            if (s > 15 && s < tracks[1].line.length-15) {
              const p = tracks[1].line.at(s);
              if (Math.hypot(lead.position.x-p.x,lead.position.z-p.z) > 1 ||
                  Math.abs(lead.position.y-tracks[1].railheadAt(s)) > .4) throw Error('Off Main 2 at ' + s);
            }
          }
          for (const [i,car] of cars.entries()) if (Math.abs(car.z+6500)<2) {
            seen.add(i);
            // Follow samples two metres above the trucks. A change of pitch
            // moves that point slightly, while the route centre stays fixed.
            const lead = model.freightPoses.children[0].position.clone();
            expect(model.canUnmountNorthRail()).toBe(false);
            const backing = () => -67;
            expect(model.canUnmountNorthRail(backing)).toBe(true);
            model.setStripRail(true, backing);
            model.unmountNorthRail();
            model.updateFreight(time);
            const swapped = leadFirst(model.freightPoses.children);
            expect(swapped).toHaveLength(plan.units.length);
            expect(swapped.every(c => c.shown === undefined)).toBe(true);
            expect(model.freightPoses.children[0].position.z).toBe(lead.z);
            expect(model.freightPoses.children[0].position.x).toBe(lead.x);
            expect(Math.abs(swapped[0].z-cars[0].z)).toBeLessThan(.2);
            model.mountNorthRail(() => tracks[1].railheadAt(0), () => -67);
          }
        }
        expect(seen.size).toBe(plan.units.length);
      }
    } finally { model.dispose(); }
  });

  it('retains a moving source for Follow while a cold strip hides the whole train', () => {
    const { model } = build(low);
    try {
      model.setStripRail(false);
      for (const slot of [0,1]) {
        const t = slot*THROUGH_SLOT_MS + (slot ? 200 : 800)*1000;
        expect(model.updateFreight(t)).toBe(0);
        const cab = model.freightCab()!;
        expect(cab.z).toBeLessThan(-6500);
        model.updateFreight(t+1000);
        expect(Math.sign(cab.z-model.freightCab()!.z)).toBe(slot ? -1 : 1);
        expect(Math.sign(Math.cos(cab.heading*Math.PI/180))).toBe(slot ? -1 : 1);
        model.setStripRail(true);
        expect(model.updateFreight(t)).toBe(norcrossPassage(slot).units.length);
        expect(model.freightCab()).toEqual(cab);
        model.setStripRail(false);
      }
    } finally { model.dispose(); }
  });

  it('reserves the whole slot before a Crescent arrives, including after a time seek', () => {
    const { model } = build(low);
    try {
      const start = Date.parse('2026-11-20T06:00:00-05:00');
      const conflicts = new Set<number>();
      for (let t = start; t < start + 86400000; t += 60000) {
        if (amtrakAt(t).some(train => {
          const [x,z] = project(train.lon,train.lat);
          return x >= -900 && x < 3400 && z < -4300;
        })) conflicts.add(Math.floor(t/THROUGH_SLOT_MS));
      }
      expect(conflicts.size).toBeGreaterThanOrEqual(2);
      for (const slot of conflicts) {
        for (const ms of [100000,1200000,100000]) expect(model.updateFreight(slot*THROUGH_SLOT_MS+ms)).toBe(0);
      }
    } finally { model.dispose(); }
  });
});
