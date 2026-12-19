import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { sceneToLonLat } from '../core/places';
import { makeProjector } from '../core/scene-data';
import { cityFreightCard } from '../map/card';
import type { BoardRect, LiveBus, RoutesFile, TrainState } from '../model/types';
import { pointAt } from '../sched/engine';
import type { TransportRun } from '../terrain/transport-data';
import { GroundGrid } from '../terrain/grid';
import { createSurfaceTransport } from '../terrain/transport';
import { Line, type P2 } from '../vignette/geom';
import { createBrookwood, stationEnd, crescentPlacement } from './brookwood';
import { FREIGHT_SLOT_MS, norcrossPassage } from './brookwood-freight';
import { CityBuses, busRuns } from './buses';
import { prepareEastCut } from './east-cut';
import { CityFreight, DOWNTOWN_PROFILE, FREIGHT_ID, TERMINAL_SLOT_MS } from './freight';
import { maxTrainLength } from './freight-consist';
import { northFreightMain } from './norcross-north-study';
import { pickVehicle } from './pick';
import { withoutTram } from './streetcar';
import { createStreetcarCars } from './streetcar-cars';
import { TerminalRoute, eastMain, northMain } from './terminal-route';
import { drawnCar, leadFirst } from './vehicle-follow';
import { eastPassengerTracks, eastCarClip } from './east-train-paths';
import { northCar, northLinePaths, northLineTracks } from './midtown-marta-rail';
import { civicTrainEdge } from './civic-center';
import rows from './fixtures/midtown-rail.json';
import axes from './fixtures/north-axes-study.json';
import fixes from './fixtures/bus-seams.json';

const pin = Date.parse('2026-12-18T17:52:40.600Z');
const root = resolve(__dirname, '../../public/data');
const read = (name: string) => JSON.parse(readFileSync(resolve(root, name + '.json'), 'utf8'));
const origin = { lon: -84.3916, lat: 33.7539 },
  project = makeProjector(origin);
const staged = existsSync(resolve(root, 'scene/downtown/vignette.json')) && existsSync(resolve(root, 'scene/boards.json'));

it('keeps disconnected rows separate and never moves a train when a row mounts', () => {
  const white = new Set(['east-s10']);
  const route = new TerminalRoute(
    2634,
    (row) => !white.has(row),
    () => 0
  );
  const fleet = new CityFreight(
    [
      [
        { s: 0, position: new Vector3(1000, 0, 556) },
        { s: 2634, position: new Vector3(-605, 0, -1300) },
      ],
    ],
    [],
    true,
    () => route
  );
  const time = pin + ((-910 - fleet.at(pin).head) / 4.5) * 1000;
  const train = fleet.at(time);
  expect(route.intervals()).toHaveLength(2);
  fleet.update(time);
  expect(leadFirst(fleet.poses.children).length).toBeLessThan(train.units.length);
  expect(fleet.followCars(time).length).toBeLessThan(train.units.length);
  white.clear();
  fleet.update(time);
  expect(fleet.at(time)).toEqual(train);
  expect(leadFirst(fleet.poses.children)).toHaveLength(train.units.length);
  expect(fleet.followCars(time)).toHaveLength(train.units.length);
  expect((fleet.spanM + maxTrainLength(DOWNTOWN_PROFILE)) / 4.5).toBeLessThan(TERMINAL_SLOT_MS / 1000);
  fleet.dispose();
});

describe.skipIf(!staged)('City route sweep with staged board and feed', () => {
  const rf: RoutesFile = staged ? read('ga/routes') : ({ paths: [] } as unknown as RoutesFile);
  const boxes: BoardRect[] = staged ? read('scene/boards').boards.map((b: { bounds: BoardRect }) => b.bounds) : [];
  // Half-open shared edges avoid counting a vertex twice. Ignore the outside rim.
  const seams: [number, number, number, number][] = [];
  for (const a of boxes)
    for (const b of boxes) {
      if (a.maxX === b.minX) seams.push([0, a.maxX, Math.max(a.minZ, b.minZ), Math.min(a.maxZ, b.maxZ)]);
      if (a.maxZ === b.minZ) seams.push([1, a.maxZ, Math.max(a.minX, b.minX), Math.min(a.maxX, b.maxX)]);
    }
  function* crossings(pts: P2[], cum: number[]) {
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1],
        b = pts[j],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz);
      for (const [i, v, l, h] of seams) {
        if (v < Math.min(a[i], b[i]) || v >= Math.max(a[i], b[i])) continue;
        const f = (v - a[i]) / (b[i] - a[i]),
          x = a[0] + f * dx,
          z = a[1] + f * dz;
        if ((i ? x : z) < l || (i ? x : z) >= h) continue;
        yield {
          x,
          z,
          dx: dx / len,
          dz: dz / len,
          s: cum[j - 1] + f * (cum[j] - cum[j - 1]),
          edge: (i ? 'z' : 'x') + '=' + v,
        };
      }
    }
  }

  it('carries every CSX car across all five joins in both directions, including pick and follow', () => {
    const city = read('scene/downtown/vignette'),
      spec = read('scene/downtown/scene');
    const grid = new GroundGrid(
      read('scene/downtown/ground'),
      Uint8Array.from(readFileSync(resolve(root, 'scene/downtown/ground.i16'))).buffer
    );
    const transport = createSurfaceTransport(
      withoutTram(city),
      grid,
      (x, z) => grid.sample(x, z),
      prepareEastCut(rf, spec, grid, city.terrainTransport.rail)
    );
    const fleet = new CityFreight(
      transport.freightTreads,
      [],
      true,
      (end) =>
        new TerminalRoute(
          end,
          () => true,
          () => 0
        )
    );
    const joins = [0, fleet.spanM - eastMain.length - northMain.length];
    for (const axis of [eastMain, northMain])
      for (const c of crossings(axis.pts, axis.cum)) {
        if (c.s > 1) joins.push(axis === eastMain ? -c.s : joins[1] + c.s);
      }
    expect(joins).toHaveLength(5);
    for (const clock of [pin, pin + TERMINAL_SLOT_MS]) {
      const train = fleet.at(clock);
      for (const seam of joins)
        for (const [index, unit] of train.units.entries())
          for (const step of [-1, 0, 1]) {
            const time = clock + ((seam + step * unit.length - unit.center) * train.dir * 1000) / 4.5;
            fleet.update(time);
            const car = fleet.poses.children.find((c) => c.visible && Math.round(c.userData.consistIndex) === index);
            const where = 'CSX s=' + seam + ' car ' + (index + 1) + ' step ' + step;
            expect(car, where).toBeDefined();
            expect(drawnCar(car!)?.shown ?? (drawnCar(car!) ? 1 : 0), where).toBe(1);
            expect(
              fleet.followCars(time).some((c) => Math.hypot(c.x - car!.position.x, c.z - car!.position.z) < 3),
              where
            ).toBe(true);
          }
    }
    fleet.update(pin);
    const cars = leadFirst(fleet.poses.children);
    expect(cars).toHaveLength(16);
    expect(cars[0].z).toBeLessThan(-1450);
    const camera = new PerspectiveCamera(45, 1, 1, 500);
    camera.position.set(cars[0].x, 70, cars[0].z + 20);
    camera.lookAt(cars[0].x, 0, cars[0].z);
    camera.updateMatrixWorld();
    const hit = pickVehicle(250, 250, 500, 500, camera, new Group(), [], [], [], fleet.poses);
    expect(hit?.id).toBe(FREIGHT_ID);
    expect(cityFreightCard(fleet.describe(pin)!).match(/class="chip illustrative"/g)).toHaveLength(3);
    fleet.dispose();
    transport.dispose();
  });

  it('steps every Crescent and Main 2 unit through Brookwood South and R16', () => {
    const canvas = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvas }) });
    const station = createBrookwood(300, true, northFreightMain);
    vi.unstubAllGlobals();
    station.setNorthEdge(-5700);
    station.mountNorthRail(
      () => 1,
      () => 3
    );
    let visits = 0;
    for (const path of rf.paths.filter((p) => p.routeId === 'amtrak:route:Crescent')) {
      const pts = path.coords.flatMap((x, i) => (i % 2 ? [] : [project(x, path.coords[i + 1])]));
      for (const c of crossings(pts, path.cum)) {
        const seen = new Set<number>();
        const geom = { coords: Float64Array.from(path.coords), cum: Float64Array.from(path.cum) };
        for (let d = -350; d <= 350; d += 3) {
          const { lon, lat, heading } = pointAt(geom, c.s + d);
          const state = {
            id: 'probe',
            routeId: path.routeId,
            pathId: path.id,
            lon,
            lat,
            heading,
            s: { tier: 'scheduled', value: c.s + d },
          } as TrainState;
          station.update([state], 0);
          for (const car of station.cars.children)
            if (car.visible && Math.abs(car.position.z - c.z) < 3) {
              expect(drawnCar(car), path.id + ' ' + c.edge + ' car ' + car.userData.consistIndex).toBeTruthy();
              expect(drawnCar(car)?.shown).toBeUndefined();
              seen.add(car.userData.consistIndex);
            }
          if (c.edge === 'z=-5700' && Math.abs((crescentPlacement(state)?.center ?? 0) - stationEnd) < 2) {
            expect(leadFirst(station.cars.children)).toHaveLength(9);
            station.unmountNorthRail();
            station.update([state], 0);
            expect(leadFirst(station.cars.children).length).toBeLessThan(9);
            station.mountNorthRail(
              () => 1,
              () => 3
            );
          }
        }
        expect(seen.size, path.id + ' ' + c.edge).toBe(9);
        visits++;
      }
    }
    expect(visits).toBeGreaterThan(1);
    station.update([], 0);
    const slot = Math.floor(pin / FREIGHT_SLOT_MS);
    for (const z of [-4900, -5700]) {
      const seen = new Set<number>();
      for (let ms = 0; ms < FREIGHT_SLOT_MS; ms += 500) {
        station.updateFreight(slot * FREIGHT_SLOT_MS + ms);
        for (const car of station.freightPoses.children)
          if (car.visible && Math.abs(car.position.z - z) < 3 && drawnCar(car)) seen.add(car.userData.consistIndex);
      }
      expect(seen.size, 'NS z=' + z).toBe(norcrossPassage(slot).units.length);
    }
    station.dispose();
  });

  it('reports KNOWN #1152 bus fixes at the downtown inset', () => {
    // Bus shapes are absent from routes.json. Replay the crossing tangents
    // from the Dec 12 MARTA feed (81 routes, 196 route/shape pairs).
    const city = read('scene/downtown/vignette');
    const buses = new CityBuses({
      runs: busRuns(city, true),
      groundAt: () => 0,
      deckAt: () => 0,
      origin,
      bounds: city.bounds,
    });
    const known = new Set<string>();
    for (const [route, shape, x, z, dx, dz] of fixes as [string, string, number, number, number, number][]) {
      const snaps = (d: number) => {
        const [lon, lat] = sceneToLonLat(origin, x + dx * d, z + dz * d);
        return buses.snap({
          position: { value: { lon, lat } },
          bearing: { value: (Math.atan2(dx, -dz) * 180) / Math.PI },
        } as LiveBus);
      };
      let approach = false;
      for (let i = -40; i <= 40; i++) if (snaps(i)) approach = true;
      if (approach && !snaps(0)) known.add(route + '/' + shape + '@' + x + ',' + z);
    }
    console.info('KNOWN #1152', [...known].join(' '));
    expect(fixes.length).toBe(143);
    buses.dispose();
  });

  it('walks MARTA and streetcar shapes, listing KNOWN #1153 South Band', () => {
    const east = eastPassengerTracks(
      () => 0,
      300,
      () => 0,
      (offset) => [{ x: 1580, y: 13, z: 400 + offset }]
    );
    const mains = northLineTracks(rows['brookwood-station'] as TransportRun[], -5700);
    const next = northLineTracks(
      axes.map((a) => ({ name: a.name, pts: a.pts as P2[] })),
      -6500
    );
    const north = northLinePaths(
      rf,
      origin,
      mains.map((line, i) => new Line([...line.pts, ...next[i].pts.slice(1)]))
    );
    const canvas = new Proxy({}, { get: () => () => {} });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => canvas }) });
    const street = createStreetcarCars(rf, origin, () => 0, []);
    vi.unstubAllGlobals();
    const known: string[] = [];
    for (const path of rf.paths.filter((p) => p.routeId.startsWith('marta:'))) {
      const pts = path.coords.flatMap((x, i) => (i % 2 ? [] : [project(x, path.coords[i + 1])]));
      for (const c of crossings(pts, path.cum)) {
        const label = path.id + ' ' + c.edge;
        if (path.routeId.endsWith('STREETCAR')) {
          for (let d = -20; d <= 20; d++) {
            street.update([{ id: 'probe', routeId: path.routeId, pathId: path.id, s: { value: c.s + d } } as TrainState], 0);
            expect(street.cars().length, label).toBe(3);
          }
        } else if (c.edge === 'z=700') known.push(path.routeId + '/' + path.id + '@' + Math.round(c.x) + ',700');
        else if (c.edge === 'z=-5700') {
          const run = north.get(path.id)!;
          expect(run, label).toBeDefined();
          for (let d = -85; d <= 85; d += 3)
            for (let i = 0; i < 6; i++) expect(northCar(run, c.s + d + (2.5 - i) * 23.8), label).toBeTruthy();
        } else if (c.edge === 'x=1800' || c.edge === 'z=280') {
          for (let d = -70; d <= 70; d += 3) {
            const track = east(c.x + c.dx * d, c.z + c.dz * d, c.dx > 0 ? 90 : 270)!;
            expect(track, label).toBeDefined();
            for (let i = 0; i < 6; i++) {
              const p = track.al.line.at(track.s + (2.5 - i) * 23.8);
              expect(eastCarClip(true, true, p.x, p.z), label).toBeUndefined();
            }
          }
        } else if (c.edge === 'z=-1300') {
          const plane = { constant: 1300 };
          civicTrainEdge({ minZ: -1300 }, plane, -1300, -1700);
          expect(plane.constant + c.z, label).toBeGreaterThan(72);
        }
        // The other north crossings are tunnel. South of 700 there is
        // no passenger guideway. King entry is covered by east-cut-attached.
      }
    }
    street.dispose();
    console.info('KNOWN #1153', known.join(' '));
  });
});
