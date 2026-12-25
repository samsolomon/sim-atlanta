import {GroundGrid, type GroundManifest} from '../../../src/terrain/grid';
import {GroundSurface, type TerrainQuality} from '../../../src/terrain/surface';
import {createSurfaceTransport} from '../../../src/terrain/transport';
import {paintConnector} from '../../../src/terrain/connector-paint';
import {createPierMesh} from '../../../src/terrain/piers';
import type {TerrainCity, TransportRun} from '../../../src/terrain/transport-data';
import {matchRibbon} from '../../../src/terrain/connector-corridor';

export type StudyRun = TransportRun & {way: number};
export interface Patch {
  manifest: GroundManifest;
  heights: number[];
  roads: StudyRun[];
}

/** Input is one continuous survey window in City metres, heights in NAVD88.
 * No surface generation here. Use the same grid, road draw, paint and pier
 * pass as the south band. Keep the graph in a disposable study process. */
export function adapt(patch: Patch) {
  const {manifest, heights, roads} = patch;
  if (heights.some(h => !Number.isInteger(h) || Math.abs(h) > 32767 || h === manifest.noData))
    throw Error('Invalid road ground');
  const grid = new GroundGrid(manifest, Int16Array.from(heights).buffer);
  for (const r of roads) {
    if (r.pts.length < 2 || !r.pts.flat().every(Number.isFinite)) throw Error('Bad axis '+r.way);
    if (r.kind === 'bridge' && (!r.deckNavd88M || r.deckNavd88M.length !== r.pts.length ||
        !r.deckNavd88M.every(Number.isFinite))) throw Error('Missing deck profile '+r.way);
    if (r.cls === 'motorway' && matchRibbon(r.pts[0],r.pts[1],r.sub === 'link')?.id !== r.way)
      throw Error('Unmatched motorway '+r.way);
  }
  const city = {
    name:'strip-study', bounds:manifest.bounds, roads:roads.map(r => ({...r,bridge:r.kind==='bridge'})),
    buildings:[], ground:[], trees:[], rail:[], terrainTransport:{version:1,roads,rail:[]},
  } as unknown as TerrainCity;
  return {city,grid};
}

export function buildRoadStudy(city: TerrainCity, grid: GroundGrid, tier: TerrainQuality) {
  const surface = new GroundSurface(grid,tier);
  const terrain = surface.sampleScene.bind(surface);
  const transport = createSurfaceTransport(city,grid,terrain);
  surface.carve(transport.cutting);
  const piers = createPierMesh();
  return {surface,transport,piers,
    paint(ctx:CanvasRenderingContext2D, texel:number) { paintConnector(ctx,city,texel); },
    dispose() { piers.dispose(); transport.dispose(); surface.geometry.dispose(); },
  };
}
