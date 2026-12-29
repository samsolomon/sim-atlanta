import { Line, type P2 } from '../../vignette/geom';
import type { TrafficCourse } from '../road-traffic';
import { streetPlan, streetBounds, type StreetPlan } from './street';
import paths from './freeway-paths.json';

// The shared I-85 trunk reports 204,000 vehicles/day. Allocate the 84,100
// entering GA 400 once and keep the rest on I-85. Carry that split through
// the interchange rather than spawning more cars at each count station.
const trunk = 204000;
const branch = 84100;
const west = 1800;

export function freewayPlan(source: Pick<StreetPlan,'revision'|'target'|'height'>,
    drawn: (x:number,z:number)=>boolean) {
  const levels = new Map<TrafficCourse,number[]>();
  const courses = paths.map(({ name,points })=>{
    const line = new Line(points.map(([x,z]):P2=>[x,z]));
    const road = {name,cls:'motorway',pts:line.pts,bridge:true,tunnel:false};
    const fromHost = points[0][0] < west+2;
    const course: TrafficCourse = {
      line, roads:line.pts.slice(1).map(()=>road),
      dailyFlow:(name==='GA 400' ? branch : trunk-branch)/2,
      speedMps:18, truckShare:0,
      // Blend into the existing Connector fleet at the western end of the
      // East S1 viaduct. No endpoint or fade at the z = -6500 board seam.
      fadeStartM:fromHost ? 95 : 0, fadeEndM:fromHost ? 0 : 95,
    };
    levels.set(course,points.map(p=>p[2]));
    return course;
  });
  return streetPlan('connector','high',{
    ...source, courses, compactFleet:true,
    through: {
      // Leave a car length beyond the two exterior clipping planes.
      bounds:{...streetBounds,minZ:-11320,maxX:3520,maxZ:-6340},
      hostOpacity(x,z) {
        // Only the two I-85 carriageways extend onto this part of East S1.
        return z < -6340 ? Math.min(1,Math.max(0,(west+90-x)/90)) : 1;
      },
      tread(course,s,x,z) {
        // Both East S1 forms use the same viaduct. Elsewhere use the lane
        // only on the published road mesh. Coarse cells carry ground paint.
        if (z < streetBounds.maxZ && z >= streetBounds.minZ &&
            x <= streetBounds.maxX && !drawn(x,z)) return undefined;
        const y = levels.get(course)!;
        const t = course.line.vertexAt(s), i = Math.min(Math.floor(t),y.length-2);
        return y[i]+(y[i+1]-y[i])*(t-i);
      },
    },
  });
}
