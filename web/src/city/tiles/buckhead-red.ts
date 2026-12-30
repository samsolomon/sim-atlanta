import {
  BALLAST_HALF, drawTrack, RED_JOIN, ringPoint, simplifyRings, trackRing, trackRings, trackColours,
  type GroundAt, type RailDraw, type TrackRing,
} from './buckhead-bores';
import { drawRedPiers, drawRedSpan, formationReturn } from './canterbury';

// Centre of median sections 890 and 1190, in the signed GA 400 survey.
// The 5 m ground grid carries road level beneath the raised bank.
const bankStart = -9475.72, bankEnd = -9758.38;
const north = -11300;
export const medianPiers = [-9404,-9440];
const sides = [0, 1] as const;

export function drawNorthernRed(body: RailDraw, detail: 'far' | 'low' | 'high', ground?: GroundAt) {
  for (const side of sides) {
    if (detail === 'far') {
      drawTrack(body, trackRings('RED',side,RED_JOIN,north),detail,{sideways:.30,maxRun:140});
      continue;
    }
    const deck = trackRings('RED',side,RED_JOIN,bankStart,[RED_JOIN-50]);
    drawTrack(body,deck,detail);
    for (let i=1;i<deck.length;i++) drawRedSpan(body,deck[i-1],deck[i],side);
    // Both are inside the median, beyond the motorway exclusion at station 770.
    if (ground) drawRedPiers(body,side,ground,medianPiers);

    const open = simplifyRings(trackRings('RED',side,bankEnd,north),.045,.035,36);
    drawTrack(body,open,detail);
    if (ground) for (let i=1;i<open.length;i++) for (const u of [-BALLAST_HALF,BALLAST_HALF]) {
      formationReturn(body,ringPoint(open[i-1],u,0),ringPoint(open[i],u,0),ground,true);
    }
  }
  if (detail === 'far') return;

  // Share the cuts between tracks so the centre infill meets both ballast edges.
  const cuts = [...new Set(sides.flatMap(side =>
    trackRings('RED',side,bankStart,bankEnd).map(p=>p.z)))].sort((a,b)=>b-a);
  const [west,east] = sides.map(side=>cuts.map(z=>trackRing('RED',side,z)));
  for (const rings of [west,east]) drawTrack(body,rings,detail);
  const inner = (p: TrackRing, sign: number) => ringPoint(p,-sign*BALLAST_HALF,0);
  const edge = (p: TrackRing, sign: number) => ringPoint(p,sign*3.7,0);
  const foot = ([x,y,z]: number[]) => [x,Math.min(y-.2,ground?.(x,z) ?? y-6)-.1,z];
  for (let i=1;i<cuts.length;i++) {
    body.quad(inner(west[i-1],-1),inner(west[i],-1),inner(east[i],1),inner(east[i-1],1),trackColours.formation);
    for (const [rings,sign] of [[west,-1],[east,1]] as const) {
      const a = rings[i-1], b = rings[i];
      const u = edge(a,sign), v = edge(b,sign);
      body.quad(ringPoint(a,sign*BALLAST_HALF,0),u,v,ringPoint(b,sign*BALLAST_HALF,0),trackColours.formation);
      // The shared concrete barrier caps the outside face.
      const top = (p: TrackRing, inset: number) => ringPoint(p,sign*(3.7-inset),1.05);
      body.quad(top(a,0),top(b,0),foot(v),foot(u),trackColours.concrete);
      body.quad(top(a,0),top(a,.25),top(b,.25),top(b,0),'#d8d2bf');
      body.quad(top(a,.25),ringPoint(a,sign*3.45,0),ringPoint(b,sign*3.45,0),top(b,.25),'#908b82');
    }
  }
  for (const i of [0,cuts.length-1]) {
    const a = edge(west[i],-1), b = edge(east[i],1);
    body.quad(a,b,foot(b),foot(a),trackColours.concrete);
  }
}
