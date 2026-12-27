import { Group, Mesh, MeshLambertMaterial } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import type { TrafficArea } from '../square-board/sections';
import * as ramp from './i85-ramp-study';
import * as supports from './mayson-supports';
import * as norcross from './norcross-north-study';
import * as rails from './north-profile-study';
import * as seam from './north-seam-neighborhood';
import { mountNorthRowSteps } from './north-row-mount';

afterEach(() => { vi.restoreAllMocks(); });

it.each(['pier', 'ground', 'return'])('frees private structures if a mount stops at %s', stop => {
  const dispose = vi.fn();
  vi.spyOn(seam, 'mountSeamBuildingsSteps').mockImplementation(function* () { return { dispose, commit: vi.fn() }; });
  const material = new MeshLambertMaterial();
  const freeMaterial = vi.spyOn(material, 'dispose');
  const meshes = Array.from({ length: 4 }, () => new Mesh(undefined, material));
  const freed = meshes.map(m => vi.spyOn(m.geometry, 'dispose'));
  vi.spyOn(ramp, 'freewaySidesSteps').mockImplementation(function* () { return meshes[0]; });
  vi.spyOn(rails, 'studyRailsSteps').mockImplementation(function* () { return meshes[1]; });
  vi.spyOn(supports, 'maysonSupportsSteps').mockImplementation(function* (_, ground) {
    ground(0, 0);
    return new Group().add(meshes[2]);
  });
  vi.spyOn(norcross, 'norcrossNorthRailSteps').mockImplementation(function* () {
    if (stop === 'ground') throw Error('NS continuation outside mounted ground');
    return { mesh: meshes[3], freightRailhead: () => 0, passengerRailhead: () => 0 };
  });
  const area = { group: new Group(), grid: { manifest: { vertical: {} } }, terrainAt: () => stop === 'pier' ? null : 0 } as unknown as TrafficArea;
  const build = mountNorthRowSteps(area, area, 'low');
  expect(build.next().value).toBe('freeway sides');
  if (stop === 'pier') expect(() => build.next()).toThrow('Mayson support');
  else {
    expect(build.next().value).toBe('rail supports');
    if (stop === 'ground') expect(() => build.next()).toThrow('NS continuation');
    else {
      expect(build.next().value).toBe('Norcross rails');
      build.return(undefined as never);
    }
  }
  expect(area.group.children).toHaveLength(0);
  expect(dispose).toHaveBeenCalledTimes(1);
  const count = stop === 'pier' ? 2 : stop === 'ground' ? 3 : 4;
  for (const f of freed.slice(0, count)) expect(f).toHaveBeenCalledTimes(1);
  expect(freeMaterial).toHaveBeenCalledTimes(1);
});
