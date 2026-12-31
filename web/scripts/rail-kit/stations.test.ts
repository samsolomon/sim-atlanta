import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Box3, Raycaster, Vector3 } from 'three';
import { CAR_FLOOR, CAR_GAP, CAR_LENGTH, CAR_WIDTH, CQ400_DOORS } from '../../src/vignette/cq400';
import { drawStation, frames, sites } from '../../src/city/tiles/buckhead-stations';
import { collect, railLocator } from '../../src/city/tiles/station-kit';
import { rails } from '../../src/city/tiles/station-rails.fixture';
import { loadFixture } from './preview';

const study = async (query: string, low: boolean, night = 0) =>
  (await loadFixture(new URLSearchParams('view=models&dev&kit=' + query)))!(new URLSearchParams(query.replace(/^[^&]*/, '')), low, { value: night });

it("shows City's own geometry in the Lab, near and far", async () => {
  for (const site of ['buckhead', 'lenox'] as const) for (const low of [true, false]) for (const form of ['near', 'far'] as const) {
    const { meshes, setNight } = await study(site + (form === 'far' ? '&form=far' : ''), low);
    const city = collect(f => drawStation(f, site, rails(), form, !low));
    expect(meshes[0].name).toBe(sites[site].name);
    expect(meshes[0].userData.triangles).toBe(city.triangles);
    // The same corners at the same heights, in the Lab's local frame.
    const zero = railLocator(sites[site].route, rails(), frames[site])(0)[0].head, local = meshes[0].geometry.attributes.position;
    for (let i = 0; i < local.count; i++) expect(local.getY(i)).toBeCloseTo(city.position[3 * i + 1] - zero, 3);
    // Night brightens the lamps in both forms, and day returns to the painted colour.
    const colour = meshes[0].geometry.attributes.color, day = Float32Array.from(colour.array);
    setNight!(true);
    expect(colour.array.some((n, i) => n > day[i])).toBe(true);
    setNight!(false);
    expect(Float32Array.from(colour.array)).toEqual(day);
  }
});

it('renders signed Lindbergh lamp gains as light in the Lab', async () => {
  const { meshes, setNight } = await study('lindbergh-city', true);
  const colour = meshes[0].geometry.attributes.color.array;
  const day = Float32Array.from(colour);
  setNight!(true);
  expect(colour.every(value => value >= 0)).toBe(true);
  expect(colour.some((value, i) => value > day[i])).toBe(true);
  setNight!(false);
  expect(Float32Array.from(colour)).toEqual(day);
});

it('hides the station in the control and opens Lenox on request', async () => {
  expect((await study('lenox&before', true)).meshes[0].visible).toBe(false);
  const shut = await study('lenox', true), open = await study('lenox&section', true);
  expect(new Box3().setFromObject(shut.meshes[0]).min.y).toBeGreaterThan(-1);
  expect(open.meshes[0].userData.triangles).toBeGreaterThan(shut.meshes[0].userData.triangles);
  // The section shows the platform, so it shows the train beside it too.
  const train = (f: typeof open) => f.meshes.find(m => m.name === 'Scale CQ400')!.visible;
  expect([train(shut), train(open), train(await study('buckhead', true))]).toEqual([false, true, true]);
});

it('opens both stations from the fit links too', async () => {
  for (const site of ['buckhead', 'lenox'] as const) for (const low of [true, false]) {
    const [a, b] = [await study('fit&site=' + site, low), await study(site, low)];
    expect(a.title).toBe(b.title);
    expect(a.meshes[0].userData.triangles).toBe(b.meshes[0].userData.triangles);
  }
  await expect(study('fit&site=nowhere', true)).rejects.toThrow(/Unknown station/);
});

it('lays rails into both Lenox mouths and none past the dark', async () => {
  const ground = (await study('lenox', true)).meshes[1], rail = rails(), locate = railLocator('GOLD', rail, frames.lenox);
  ground.updateMatrixWorld();
  // Every surface under a point on a rail head, from the top down.
  const under = (z: number, side: 'left' | 'right') => {
    const p = rail('GOLD', z)[side];
    // The mapped line bends between the Lab's 6 m chords, so look 15 cm either way.
    return [-.15, -.1, -.05, 0, .05, .1, .15].flatMap(e => {
      const w = .7175 + e, [u, v] = frames.lenox.local(p.x - w * p.dz, p.z + w * p.dx);
      return new Raycaster(new Vector3(v, 40, -u), new Vector3(0, -1, 0)).intersectObject(ground).map(h => h.point.y);
    }).sort((a, b) => b - a);
  };
  for (const portal of sites.lenox.portals) for (const [i, p] of locate(portal).entries()) for (const d of [1, 4, 10, 16]) {
    const side = i ? 'right' : 'left', away = -Math.sign(portal);
    expect(under(p.z + away * d, side)[0]).toBeCloseTo(0, 1);
    // Rails carry on a few steps under the lid, as far as the dark face.
    const inside = under(p.z - away * d, side);
    if (d === 1) { expect(inside.some(h => Math.abs(h) < .2)).toBe(true); continue; }
    expect(inside[0]).toBeGreaterThan(5);
    expect(inside.some(h => Math.abs(h) < .2)).toBe(false);
  }
});

it('closes both Lenox mouths once in every view, with or without the near station', async () => {
  const rail = rails(), locate = railLocator('GOLD', rail, frames.lenox);
  for (const view of ['lenox', 'lenox&form=far', 'lenox&before']) for (const low of [true, false]) {
    const shown = (await study(view, low)).meshes.filter(m => m.visible);
    shown.forEach(m => m.updateMatrixWorld());
    for (const portal of sites.lenox.portals) for (const track of locate(portal)) {
      const s = Math.sign(portal);
      // Look in along the track from 1 m outside, 2 m above the rail.
      const eye = new Vector3(track.v, 2, -(portal + s));
      const hits = new Raycaster(eye, new Vector3(0, 0, s), 0, 6).intersectObjects(shown);
      expect(hits[0]?.distance, view).toBeCloseTo(1 + sites.lenox.mouth, 1);
      expect(hits.filter(h => Math.abs(h.distance - hits[0].distance) < .01).length, view).toBe(1);
    }
  }
});

it('joins every Lenox rail and bed at the portals corner to corner', async () => {
  const at = (await study('lenox&section', true)).meshes[1].geometry.attributes.position;
  for (const portal of sites.lenox.portals) for (const [height, corners] of [[0, 8], [-.07, 4]]) {
    // Two rails or one bed on each of two tracks, each with two corners.
    // A corner drawn once belongs to one side of the joint only.
    const joint = new Map<string, number>();
    for (let i = 0; i < at.count; i++) if (Math.abs(at.getZ(i) + portal) < .5 && Math.abs(at.getY(i) - height) < 1e-3) {
      const key = [at.getX(i), at.getZ(i)].map(n => n.toFixed(3)).join();
      joint.set(key, (joint.get(key) ?? 0) + 1);
    }
    expect([...joint.values()]).toEqual(Array(corners).fill(2));
  }
});

it('fits every Red Line doorway at a centred berth in both directions', async () => {
  const routes = JSON.parse(readFileSync('public/data/ga/routes.json', 'utf8')).routes;
  const red = routes.find((r: { id: string }) => r.id === 'marta:route:RED');
  const type = JSON.parse(readFileSync('public/data/ga/vehicle-types.json', 'utf8')).find((v: { id: string }) => v.id === red.vehicleType);
  const count = Math.round(type.lengthM * type.typicalUnits / CAR_LENGTH), pitch = CAR_LENGTH + CAR_GAP;
  expect(count).toBe(6);
  const { meshes: [station] } = await study('buckhead', true);
  station.updateMatrixWorld();
  const locate = railLocator('RED', rails(), frames.buckhead), zero = locate(0)[0].head;
  let edges = 0;
  for (const dir of [-1, 1]) for (const track of [0, 1]) for (let i = 0; i < count; i++) {
    const centre = ((count - 1) / 2 - i) * pitch;
    const doors = i === 0 || i === count - 1 ? CQ400_DOORS.cab : CQ400_DOORS.middle;
    for (const door of doors) for (const side of [-1, 1]) {
      const u = dir * (centre + (i < count / 2 ? door : -door) + side * CQ400_DOORS.width / 2), t = locate(u)[track];
      // Half a metre onto the island. Local x is -v and local z is u.
      const v = t.v - Math.sign(t.v) * (CAR_WIDTH / 2 + .13 + .5);
      const floor = new Raycaster(new Vector3(-v, t.head - zero + 2, u), new Vector3(0, -1, 0)).intersectObject(station)[0]?.point.y;
      expect(floor).toBeCloseTo(t.head - zero + CAR_FLOOR, 1);
      edges++;
    }
  }
  expect(edges).toBe(4 * 36);
});
