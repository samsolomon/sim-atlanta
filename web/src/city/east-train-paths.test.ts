import { Plane, Vector3 } from 'three';
import { expect, it } from 'vitest';
import type { SceneManifest } from '../core/scene-data';
import type { TrainState } from '../model/types';
import { eastCarClip, eastPassengerTracks } from './east-train-paths';
import { hulseyGuidewayPoint } from './hulsey-guideway-join';
import { CityTrains } from './trains';

const bounds = { minX: -1000, maxX: 3500, minZ: -1300, maxZ: 700 };
const manifest: SceneManifest = { name: 'test', notes: '', sources: [], origin: { lon: 0, lat: 0 },
  profiles: { test: { s0: 0, step: 1, z: [0] } }, bounds };
const edge = new Plane(new Vector3(-1, 0, 0), bounds.maxX);
const degrees = 180 / Math.PI / 6371008.8;
for (const heading of [90, 270]) {
  it('carries the passenger consist and follow poses across Hulsey at heading ' + heading, () => {
    let shown = true, fitted: number | null = null;
    const tracks = eastPassengerTracks(() => shown ? 3 : null, 310, () => fitted, offset => [{ x: 1580, y: 13, z: 400 + offset }]);
    const trains = new CityTrains([], manifest, bounds, new Map([['blue', '#0075b2']]), [edge]);
    trains.eastTrack = tracks;
    trains.eastClip = (x, z) => eastCarClip(shown, shown, x, z);
    trains.followId = 'test';
    const update = (x: number, z: number) => trains.update([{ id: 'test', pathId: 'test', routeId: 'blue',
      lon: x * degrees, lat: -z * degrees, heading, s: { value: 1, tier: 'scheduled' }, lengthM: { value: 114.5 } } as TrainState], 0);
    for (const [x, z] of [[1800, 320], [1900, 280], [2400, 110], [3017, -45], [3300, -150]]) {
      update(x, z);
      expect(trains.surfaceCars).toBe(5);
      expect(trains.drawnCentre('test')?.x).toBeCloseTo(x);
      expect(trains.followCars('test', [edge]).size).toBe(5);
    }
    const positions = () => trains.group.children.filter(c => c.visible).map(c => [c.position.x, c.position.z]);
    const far = positions();
    fitted = 3.5;
    update(3300, -150);
    expect(positions()).toEqual(far);
    expect(trains.group.children.find(c => c.visible)?.position.y).toBeCloseTo(3.5);
    fitted = null;
    update(3300, -150);
    expect(positions()).toEqual(far);
    shown = false;
    update(3300, -150);
    expect(trains.surfaceCars).toBe(0);
    expect(tracks(3500, -315, heading)!.al.line.at(tracks(3500, -315, heading)!.s).z)
      .toBeCloseTo(heading === 90 ? -311.24 : -319.63);
  });
}

it('clips only the unavailable side of a row seam while a consist straddles it', () => {
  for (const side of [-2.1, 2.1]) {
    const [x, z] = hulseyGuidewayPoint(side);
    const clip = eastCarClip(false, true, x - 5, z)!;
    expect(clip.distanceToPoint(new Vector3(x, 0, z))).toBeCloseTo(0);
    expect(clip.distanceToPoint(new Vector3(x + 1, 0, z))).toBeLessThan(0);
  }
  expect(eastCarClip(false, true, 1808, 312)).toBeNull();
  expect(eastCarClip(false, true, 1850, 303)).toBeNull();
  expect(eastCarClip(false, true, 1900, 281)?.distanceToPoint(new Vector3(1900, 0, 281))).toBe(-1);
  expect(eastCarClip(true, false, 1900, 279)?.distanceToPoint(new Vector3(1900, 0, 279))).toBe(-1);
  expect(eastCarClip(true, true, 1900, 279)).toBeUndefined();
});
