import {GroundGrid, type GroundManifest} from '../../../src/terrain/grid';
import {GroundSurface, type GroundYield, type TerrainQuality} from '../../../src/terrain/surface';
import {createSurfaceTransport} from '../../../src/terrain/transport';
import {paintConnector} from '../../../src/terrain/connector-paint';
import {createPierMesh} from '../../../src/terrain/piers';
import type {TerrainCity, TransportRun} from '../../../src/terrain/transport-data';
import {Line} from '../../../src/vignette/geom';
import {alongOn,matchRibbon} from '../../../src/terrain/connector-corridor';

export type StudyRun = TransportRun & {way: number; retainEndsM?: number};
export interface Patch {
  manifest: GroundManifest;
  heights: number[];
  roads: StudyRun[];
  rail: TransportRun[];
}

/** Input is one continuous survey window in City metres, heights in NAVD88.
 * No surface generation here. Use the same grid, road draw, paint and pier
 * pass as the south band. Keep the graph in a disposable study process. */
export function adapt(patch: Patch) {
  const {manifest, heights} = patch;
  const roads=patch.roads.map(r=>{
    if(r.retainEndsM){
      const reach = r.retainEndsM;
      const axis={pts:r.pts,line:new Line(r.pts)};
      return {...r,rampToe:'both' as const,retains(x:number,z:number){
        const station=alongOn(axis,[x,z]).s;
        return station<reach || station>axis.line.length-reach;
      }};
    }
    return r;
  });
  if (heights.some(h => !Number.isInteger(h) || Math.abs(h) > 32767 || h === manifest.noData))
    throw Error('Invalid road ground');
  const grid = new GroundGrid(manifest, Int16Array.from(heights).buffer);
  for (const r of roads) {
    if (r.pts.length < 2 || !r.pts.flat().every(Number.isFinite)) throw Error('Bad axis '+r.way);
    if (r.kind === 'bridge' && r.sub !== 'sidewalk' && (!r.deckNavd88M || r.deckNavd88M.length !== r.pts.length ||
        !r.deckNavd88M.every(Number.isFinite))) throw Error('Missing deck profile '+r.way);
    if (r.cls === 'motorway' && matchRibbon(r.pts[0],r.pts[1],r.sub === 'link')?.id !== r.way)
      throw Error('Unmatched motorway '+r.way);
  }
  const city = {
    // Use the south-band paint policy for this isolated highway board.
    name:'south-band', bounds:manifest.bounds, roads:roads.map(r => ({...r,bridge:r.kind==='bridge'})),
    buildings:[], ground:[], trees:[], rail:[], terrainTransport:{version:1,roads,
      // Rail owns the visible beds. Keep their axes in the pier exclusion index.
      rail:patch.rail},
  } as unknown as TerrainCity;
  return {city,grid};
}

export function buildRoadStudy(city: TerrainCity, grid: GroundGrid, tier: TerrainQuality, formation: GroundYield[] = []) {
  const surface = new GroundSurface(grid,tier);
  if(formation.length)surface.carve(formation);
  const terrain = surface.sampleScene.bind(surface);
  const transport = createSurfaceTransport(city,grid,terrain);
  surface.carve(transport.cutting);
  const piers = createPierMesh();
  return {surface,transport,piers,
    paint(ctx:CanvasRenderingContext2D, texel:number) { paintConnector(ctx,city,texel); },
    dispose() { piers.dispose(); transport.dispose(); surface.geometry.dispose(); },
  };
}
