/**
 * What R16 adds when it joins the board: the buildings shared across its southern seam and the
 * structures that span it. It re-cuts the ground under them, so it runs as the last steps of the
 * row's build, before the row connects; City and the geometry tests share it.
 */
import { Group, Mesh, type Material, type Object3D } from 'three';
import type { Build } from '../core/slice';
import type { TerrainQuality } from '../terrain/surface';
import type { TrafficArea } from '../square-board/sections';
import { freewaySidesSteps } from './i85-ramp-study';
import { mountSeamBuildingsSteps } from './north-seam-neighborhood';
import { norcrossNorthRailSteps } from './norcross-north-study';
import { extensions, studyRailsSteps } from './north-profile-study';
import { maysonSupportsSteps } from './mayson-supports';
import { mountMayson } from './mayson-study';

export type NorthRowMount = ReturnType<typeof mountNorthRowSteps> extends Build<infer T> ? T : never;

export function* mountNorthRowSteps(north: TrafficArea, station: TrafficArea, quality: TerrainQuality) {
  const seam = yield* mountSeamBuildingsSteps(north, station, quality);
  // Until the area's disposer takes over, each completed mesh belongs to this generator.
  const staged: Object3D[] = [];
  let attached = false;
  try {
    const sides = yield* freewaySidesSteps((x, z) => north.northTread?.(x, z) ?? station.northTread?.(x, z) ?? null);
    staged.push(sides);
    yield 'freeway sides';
    const rails = yield* studyRailsSteps(north, quality);
    staged.push(rails);
    const supports = yield* maysonSupportsSteps(extensions, (x, z) => {
      const y = north.terrainAt(x, z);
      if (y === null) throw Error('Missing terrain under Mayson support');
      return y;
    });
    staged.push(supports);
    yield 'rail supports';
    const norcross = yield* norcrossNorthRailSteps(north.groundAt, north.grid.manifest.vertical.sceneZeroNavd88M);
    staged.push(norcross.mesh);
    // Finish rail construction before preparing the private North Line extension.
    yield 'Norcross rails';
    const structures = new Group().add(sides, supports, mountMayson(), rails, norcross.mesh);
    north.group.add(structures);
    const dispose = north.dispose.bind(north);
    north.dispose = () => { disposeStructures([structures]); dispose(); };
    attached = true;
    return { structures, rails, freightRailhead: norcross.freightRailhead, passengerRailhead: norcross.passengerRailhead, commit: seam.commit, disposeBuildings: seam.dispose };
  } finally {
    if (!attached) {
      disposeStructures(staged);
      seam.dispose();
    }
  }
}

function disposeStructures(roots: Object3D[]) {
  const materials = new Set<Material>();
  for (const root of roots) root.traverse(object => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      for (const m of Array.isArray(object.material) ? object.material : [object.material]) materials.add(m);
    }
  });
  for (const material of materials) material.dispose();
}
