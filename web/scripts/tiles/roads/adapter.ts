import {GroundGrid, type GroundManifest} from '../../../src/terrain/grid';
import {GroundSurface, type TerrainQuality} from '../../../src/terrain/surface';
import {createSurfaceTransport} from '../../../src/terrain/transport';
import {paintConnector} from '../../../src/terrain/connector-paint';
import {createPierMesh} from '../../../src/terrain/piers';
import type {TerrainCity, TransportRun} from '../../../src/terrain/transport-data';
import {Line,type P2} from '../../../src/vignette/geom';
import {alongOn,matchRibbon,ribbons,type Section} from '../../../src/terrain/connector-corridor';

import afc from '../../../../pipeline/prototypes/ga400/afc.json';

export type StudyRun = TransportRun & {way: number};
export interface Patch {
  manifest: GroundManifest;
  heights: number[];
  roads: StudyRun[];
}

// In these opposing I-85 forks the kit's centreline joins end while the
// shoulders still overlap. Divide the available space in the ratio 1.8 : .7.
// Open both edges until a full pair of shoulders fits at the gore.
const forks=[[38985086,38985087],[484018488,637254521]];
function fitFork(run:StudyRun,pair:number[],roads:StudyRun[]){
  const branch=run.way===pair[1];
  const [main,link]=pair.map(id=>ribbons.find(r=>r.id===id)!);
  const own=branch?link:main;
  const other=branch?main:link;
  const edge=branch?'outer':'inner',opposite=branch?'inner':'outer';
  const lineOf=(pts:P2[])=>({pts,line:new Line(pts)});
  const facing=lineOf(other.rows.map(q=>q[opposite]));
  const stripe=lineOf(own.rows.map(q=>q[edge]));
  const width=own.lanes*3.55/2,shoulder=branch?.7:1.8;
  const room=(p:P2)=>alongOn(facing,p).distance;
  const gapAt=(p:number[])=>{
    const q=stripe.line.at(alongOn(stripe,[p[0],p[2]]).s);
    return room([q.x,q.z]);
  };
  // Hold the road grade through the shoulder taper. The two class-17
  // centreline profiles alone would put a step in the shared edge.
  const profile=(r:typeof main)=>{
    const heights=roads.find(q=>q.way===r.id)!.deckNavd88M!;
    return (s:number)=>{
      const v=r.line.vertexAt(s),i=Math.min(Math.floor(v),heights.length-2);
      return heights[i]+(heights[i+1]-heights[i])*(v-i);
    };
  };
  const through=profile(main),ramp=profile(link);
  const merge=main.id===38985086;
  const ordered=merge?[...link.rows].reverse():link.rows;
  const nose=branch?ordered.find(q=>room(q.outer)>=2.5)!.s:0;
  const deckSurface=(x:number,z:number)=>{
    const s=alongOn(link,[x,z]).s, d=merge?nose-s:s-nose;
    const y=through(alongOn(main,[x,z]).s);
    const t=Math.min(1,Math.max(0,d/40));
    return y+(ramp(s)-y)*t*t*(3-2*t);
  };
  return {...run,deckSurface:branch?deckSurface:undefined,
    goreOffset(row:Section,off:number){
      if((branch?-off:off)<=width)return off;
      const available=shoulder*Math.min(1,room(row[edge])/2.5);
      return Math.sign(off)*Math.min(Math.abs(off),width+available);
    },
    sharedShoulder(a:number[],b:number[],side:number){
      return side===(branch?1:0) && Math.min(gapAt(a),gapAt(b))<2.5;
    },
  };
}

/** Input is one continuous survey window in City metres, heights in NAVD88.
 * No surface generation here. Use the same grid, road draw, paint and pier
 * pass as the south band. Keep the graph in a disposable study process. */
export function adapt(patch: Patch) {
  const {manifest, heights} = patch;
  const roads=patch.roads.map(r=>{
    if(r.way===96433091){
      const axis={pts:r.pts,line:new Line(r.pts)};
      return {...r,rampToe:'both' as const,retains(x:number,z:number){
        const station=alongOn(axis,[x,z]).s;
        return station<67 || station>axis.line.length-67;
      }};
    }
    const fork=forks.find(ids=>ids.includes(r.way));
    if(fork)return fitFork(r,fork,patch.roads);
    if(r.way!==38982156 && r.way!==369529892)return r;
    // x extents of the 3.6 m shoulder contact, including the last partial
    // segment on each side. Only the inner edges face the opposing carriageway.
    return {...r,separateEdge(a:number[],b:number[],side:number){
      return side===0 && (Math.min(a[0],b[0])<2037 || Math.max(a[0],b[0])>2124);
    }};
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
    // Pass track exclusion volumes to the shared kit without drawing the
    // freight track primitive through a metro tunnel.
    studyRail:roads.some(r=>r.way===96433091)?afc.channels.slice(1,3).map(c=>({
      pts:[...c.before,...c.axis,...c.after],kind:'ground',cls:'subway',
    })):[],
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
