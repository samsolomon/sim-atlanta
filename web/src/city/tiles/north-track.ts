import { sceneToLonLat } from '../../core/places';
import { nearestOnPath } from '../../sched/engine';
import type { RoutesFile } from '../../model/types';
import type { BufferGeometry } from 'three';
import { Line, type P2 } from '../../vignette/geom';
import { extensions } from '../north-profile-study';
import type { Row } from './packets';
import nodes from './north-track.json';

declare const __CITY_STRIP__: boolean;

// OSM 2026-12-24, nodes in Five Points metres. Directed ways are listed
// south to north. The four switch legs retain the source orientation.
export const trunk = {
  NL: [-319512646,-319512617,-319512635,-319512615,-697038180,-429222952,-697222692,-905946821,-697222693,-697038155,-429222954],
  NR: [144485852,144485853,144486491,144486494,697038183,429222951,697222695,697038156,905946822,429222953],
  NX: [429222946], SR: [429222947], SL: [429222948], NNL: [429222949], NNR: [429222950],
};
type Road = keyof typeof trunk;

// USGS 3DEP Georgia B2. NAVD88 m at the bed, not the railhead. Use
// class 17 over water and the road, and the exposed track either side
// of the two overhead roads. Under cover the grade is interpolated.
// Both mapped tunnels continue beyond -8075. End inside them, before
// their northern portals, with over 200 m beyond the station reservation.
const profile = [
  [6500,259.57],[6545,259.21],[6587,258.83],[6670,258.41],[6793,257.57],
  [6834,257.32],[6875,256.83],[6915,256.37],[6998,255.33],[7121,253.73],
  [7162,253.15],[7186,253.09],[7203,253.24],[7246,254.19],[7291,255.34],
  [7337,256.54],[7386,257.67],[7434,258.24],[7508,258.52],[7561,258.84],
  [7722,259.8],[8040,260.35],
];
export function bed(z: number, left = false) {
  const i = Math.max(1,profile.findIndex(p=>p[0]>=Math.min(8040,-z)));
  const [a,h] = profile[i-1], [b,k] = profile[i];
  return h + (k-h)*(-z-a)/(b-a) + (left ? .07*Math.max(0,1-(-z-6500)/45) : 0) - 323.8;
}
export const gradeCuts = __CITY_STRIP__ || import.meta.env.MODE === 'test' ? profile.map(p=>-p[0]).reverse() : [];
export function cross(points: P2[], z: number) {
  const i = points.findIndex(p=>p[1]<=z);
  if (i===0) return points[0][0];
  const [x,a] = points[i-1], [u,b] = points[i];
  return x + (u-x)*(z-a)/(b-a);
}
// The train clock runs through the tunnel. Only draw to the back of the hood.
export const mouthZ = -7749, clipZ = mouthZ - 12;
export const exitZ = -8040;
export function northSection(id: Road) {
  const pts: P2[] = nodes[id].map(([,x,z])=>[x,z]);
  if (id==='NL' || id==='NR') {
    const port = extensions.find(e=>e.track===id)!.line.pts.at(-1)!;
    const x = cross(pts,exitZ);
    pts.splice(pts.findIndex(p=>p[1]<=exitZ),Infinity,[x,exitZ]);
    pts.unshift(port);
  }
  return new Line(pts);
}

export const mains = [/* @__PURE__ */ northSection('NL'), /* @__PURE__ */ northSection('NR')];
// These are the actual two terrain pairs used for the section survey.
// Reject a replacement before attaching anything. Paint-only changes are safe.
export function checkRailTerrain(rows: Pick<Row,'key'|'terrain'|'coarse'>[]) {
  for (const [key, sharp, coarse] of [
    ['0/40/30','d88628eeb6afe5a30f62db9f75aa2f63f29bddea156b4bd8dd726a7449ca8ee9','a6703c223628cbdae18bc9a3b8593081ca314e64bb34039c54aa2a80b444d78b'],
    ['0/40/31','d8f834be0eae7a232972e65f411141b8840a40f766642b402aab0eddb0b867e7','c80ece2d71138a4fde10cfc9e7a426a99a021ee4a449751416242db1d91c6e9f'],
  ]) {
    const row = rows.find(r=>r.key===key);
    if (row?.terrain.hash!==sharp || row.coarse.hash!==coarse) throw Error('North Line terrain mismatch '+key);
  }
}

// Cheap spatial lookup at the two crossed leaves. Widen only by the
// radius of the actual incident triangle. Shared edges use the same
// height on both leaves before the host reads the R16 rim.
export function railCut(key: string, g: BufferGeometry) {
  if (key!=='0/40/30' && key!=='0/40/31') return;
  const p=g.attributes.position.array as Uint16Array, ix=g.index!.array;
  const z0=key==='0/40/30'?-8100:-7300;
  const touched = new Map<number,number>();
  for (let i=0; i<ix.length; i+=3) {
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
    const south=z0+Math.max(p[a+2],p[b+2],p[c+2])/40;
    const north=z0+Math.min(p[a+2],p[b+2],p[c+2])/40;
    if (south < clipZ) continue;
    const lo=Math.max(clipZ,north);
    if (1400+Math.max(p[a],p[b],p[c])/40 < cross(mains[0].pts,south)-2.1 ||
        1400+Math.min(p[a],p[b],p[c])/40 > cross(mains[1].pts,lo)+2.1) continue;
    // A long coarse chord can ride above a dip even when both ends
    // clear the bed. The maximum chord error is at a grade break.
    let sag=0;
    for (const z of gradeCuts) if (z>north && z<south)
      sag=Math.max(sag,bed(north)+(bed(south)-bed(north))*(z-north)/(south-north)-bed(z));
    for (const i of [a,b,c]) touched.set(i,Math.max(touched.get(i)??0,sag));
  }
  // The retaining aprons occupy 16..22 m either side of the plaza
  // centre. A sharp grid triangle spans up to 5.97 m across the rotated
  // cut. Compress the two incident rows into each apron so the slope
  // never reaches the paving on either side. Slide only along a grid
  // row, monotonically, preserving winding, the rail bed and the rim.
  if (key==='0/40/30' && p.length===161*161*3) {
    const uv=g.attributes.uv?.array;
    const x0=(cross(mains[0].pts,stationZ)+cross(mains[1].pts,stationZ))/2;
    for(let i=0;i<p.length;i+=3) {
      const z=z0+p[i+2]/40-stationZ;
      if(z< -156 || z>137) continue;
      const x=1400+p[i]/40-x0;
      const w=.976*x+.218*z-1, u=.976*z-.218*x;
      if(u< -150 || u>125) continue;
      const d=Math.abs(w);
      if(d<=19 && !touched.has(i)) touched.set(i,0);
      if(d<=10 || d>=30) continue;
      // Map [13,25] to [16.12,21.88]. Ease out to the unchanged
      // vertices at 10 and 30 m. Keep the outer grid fixed.
      const offset=d<13 ? (d-10)*1.04 : d<=25 ? (19-d)*.52 : (d-30)*.624;
      const slide=Math.round(Math.sign(w)*offset*40/.976);
      p[i]+=slide;
      // The sharp paint chart uses integer board metres. Follow the
      // quantized slide so a street edge stays within half a metre.
      if(uv) uv[i/3*2]+=Math.round(slide/40);
    }
  }
  // Both resolutions keep every 5 m edge vertex. Match the entire
  // coarse fan at the internal seam on both incident leaves. At -7300
  // the west ballast overlaps a fan reaching x 1925 (four intervals).
  // At the R16 rim one interval plus the rail width is enough.
  for (const z of [-7300,-6500]) {
    const radius=z===-7300?20:7;
    const west=cross(mains[0].pts,z)-radius, east=cross(mains[1].pts,z)+radius;
    for (let i=0;i<p.length;i+=3) if (z0+p[i+2]/40===z) {
      const x=1400+p[i]/40;
      if (x>=west && x<=east) touched.set(i,0);
      else touched.delete(i);
    }
  }
  const normal=g.attributes.normal;
  for (const [i,sag] of touched) {
    const z=z0+p[i+2]/40;
    const ceiling=Math.floor((bed(z)+323.8-.13-sag)*40);
    if (p[i+1]<=ceiling) continue;
    p[i+1]=ceiling;
    // A former five-metre street step left a dark band across the
    // lowered floor. Light only the reshaped bed with its actual grade.
    if (normal && z>=clipZ && z<=-7440)
      normal.setXYZ(i/3,0,1,(bed(z-1)-bed(z+1))/2);
  }
}

// All turnouts and the two trunk routes share these node objects. No yard
// lead can enter this graph, even at an identical projected coordinate.
export function directedRoads() {
  const ports = new Map<number,P2>();
  const roads = new Map<Road,P2[]>();
  for (const id of Object.keys(trunk) as Road[]) {
    const points = nodes[id].map(([node,x,z])=>{
      const p: P2 = ports.get(node) ?? [x,z];
      if (p[0]!==x || p[1]!==z) throw Error('Inconsistent rail port');
      ports.set(node,p);
      return p;
    });
    if (id==='NL' || id==='NR') {
      const line=mains[id==='NL'?0:1];
      points.splice(line.pts.length-2,Infinity,line.pts.at(-1)!);
      points.unshift(line.pts[0]);
    }
    if (points[0][1]>points.at(-1)![1]) points.reverse();
    roads.set(id,points);
  }
  return roads;
}


// A shuttle has only one outer portal. Anchor its other end to the
// actual GTFS endpoint on the inferred running main. Keep a half-set of
// support beyond that stop so all six centres survive a terminal dwell.
export function shortTurns(rf: Pick<RoutesFile,'paths'>, origin: {lon:number;lat:number}, tracks: Line[]) {
  const runs = new Map<string,{route:string;line:Line;dir:number;points:{s:number;along:number}[]}>();
  const axes = tracks.map(line=>({
    coords: Float64Array.from(line.pts.flatMap(p=>sceneToLonLat(origin,...p))),
    cum: Float64Array.from(line.cum),
  }));
  for (const path of rf.paths) {
    if (path.routeId!=='marta:route:RED' && path.routeId!=='marta:route:GOLD') continue;
    const shape={coords:Float64Array.from(path.coords),cum:Float64Array.from(path.cum)};
    const project=(p:P2)=>nearestOnPath(shape,...sceneToLonLat(origin,...p));
    const south=project(tracks[0].pts[0]), north=project(tracks[0].pts.at(-1)!);
    if ((south.off<=50)===(north.off<=50)) continue;
    const dir=Math.sign(north.s-south.s);
    if (!dir) continue;
    const i=dir>0?1:0, line=tracks[i];
    const fromStop=(south.off>50)===(dir>0);
    const j=fromStop?0:path.coords.length-2;
    const end=nearestOnPath(axes[i],path.coords[j],path.coords[j+1]);
    if (end.off>50 || Math.abs(line.at(end.s).z+7615)>180) continue;
    const terminal=fromStop?0:path.cum.at(-1)!;
    const points:{s:number;off:number;along:number}[]=[];
    for (const [k,p] of line.pts.entries()) {
      const along=line.cum[k];
      if (south.off>50 ? along<=end.s : along>=end.s) continue;
      const hit=project(p);
      if (hit.s!==terminal) points.push({...hit,along});
    }
    if (dir<0) points.reverse();
    if (!points.length || points.some((p,k)=>p.off>50 || (k>0 && p.s<=points[k-1].s))) continue;
    const anchor={s:terminal,along:end.s,off:end.off};
    const margin=fromStop?-72:72;
    const tail={s:terminal+margin,along:end.s+dir*margin,off:0};
    if (fromStop) points.unshift(tail,anchor);
    else points.push(anchor,tail);
    runs.set(path.id,{route:path.routeId,line,dir,points});
  }
  return runs;
}

// Convert the centre of the surveyed section to path metres once. Only
// the two Red and two Gold Lindbergh stop IDs can opt in. The physical
// faces remain unassigned. Never redirect a terminating service into NX.
export const stationZ = -7615;
export function stationBerths(id:string, run:{line:Line; dir:number; points:{s:number;along:number}[]},
  distances:(path:string,stop:string)=>number[]) {
  const stops=['907775','907823','908055','908054'].flatMap(n=>distances(id,'marta:stop:'+n));
  if (!stops.length) return [];
  const {line,points,dir}=run;
  const j=line.pts.findIndex(p=>p[1]<=stationZ);
  if(j<1) return [];
  const z=line.pts[j-1][1];
  const centre=line.cum[j-1]+(line.cum[j]-line.cum[j-1])*(stationZ-z)/(line.pts[j][1]-z);
  // The northbound shuttle starts at its GTFS point north of the
  // platform. Extend pose support only, never the trip's running time.
  for (const end of [-1,1]) {
    const edge=end<0?points[0]:points.at(-1)!;
    const missing=94.5-end*dir*(edge.along-centre);
    if(missing<=0 || missing>260) continue;
    const p={s:edge.s+end*missing,along:edge.along+dir*end*missing};
    if(end<0) points.unshift(p); else points.push(p);
  }
  const i=points.findIndex(p=>dir*(p.along-centre)>=0);
  if(i<1) return [];
  const a=points[i-1], b=points[i];
  const s=a.s+(b.s-a.s)*(centre-a.along)/(b.along-a.along);
  // Hold the outer 20 m clear of the canopies' ends for six-car trains.
  return stops.filter(stopS=>Math.abs(stopS-s)<200).map(stopS=>({stopS,p0:s-74.5,p1:s+74.5}));
}
