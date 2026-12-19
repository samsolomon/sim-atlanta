import type { P2 } from '../vignette/geom';
import type { GroundManifest } from './grid';
import type { TransportRun } from './transport-data';

// Frozen source-east/east-s11.json.gz. Match both endpoints because the row builder
// drops OSM ids and layer. The source contract test checks the uncut ways and tags.
export const bridgeSources = [
  { id: 38943945, a: [2169.46,1160.78], b: [2169.71,1128.5], lanes: 7, layer: 1 },
  { id: 1314608839, a: [2169.25,1179.31], b: [2169.46,1160.78], lanes: 6, layer: 1 },
  { id: 1314608838, a: [2169.28,1208.21], b: [2169.25,1179.31], lanes: 7, layer: 1 },
  { id: 760540825, a: [2153.82,1208.28], b: [2154.34,1128.91], lanes: 0, layer: 1 },
  { id: 760582652, a: [2183.47,1208.17], b: [2183.88,1128.59], lanes: 0, layer: 1 },
];

const same = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
const parallel = (a: P2, p: P2, b: P2) =>
  (p[0]-a[0])*(b[0]-p[0]) + (p[1]-a[1])*(b[1]-p[1]) >=
  Math.cos(Math.PI/12)*Math.hypot(p[0]-a[0],p[1]-a[1])*Math.hypot(b[0]-p[0],b[1]-p[1]);

/** Keep city.roads for routing. Only the structural runs become one bank-to-bank
 * axis, so the inferred profile and piers see both carriageways at once. */
export function chainStreet(runs: TransportRun[], sources = bridgeSources) {
  const parts: { run: TransportRun; pts: P2[]; lanes: number }[] = [];
  for (const source of sources) {
    const matches = runs.filter(r => r.kind === 'bridge' && !r.deckNavd88M && !r.deckWeight &&
      !r.drawTread && !r.ownSupports && !r.replaced && r.pts.length >= 2 &&
      [source.a,source.b].every(p => same(r.pts[0],p) || same(r.pts.at(-1)!,p)));
    if (!source.lanes) {
      if (matches.length === 1 && matches[0].sub === 'sidewalk') matches[0].bridgeLayer = source.layer;
      continue;
    }
    if (matches.length !== 1 || source.layer !== sources[0].layer) return;
    const run = matches[0];
    if (run.cls === 'motorway' || !run.name || (parts.length &&
        (run.name !== parts[0].run.name || run.cls !== parts[0].run.cls))) return;
    parts.unshift({run, pts: same(run.pts[0],source.a) ? run.pts : [...run.pts].reverse(), lanes: source.lanes});
  }
  if (parts.length < 2) return;
  const pts = [...parts[0].pts];
  for (const {pts: next} of parts.slice(1)) {
    const joint = pts.at(-1)!;
    if (!same(joint,next[0]) || !parallel(pts.at(-2)!,joint,next[1]) ||
        runs.filter(r => r.pts.some(p => same(p,joint))).length !== 2) return;
    pts.push(...next.slice(1));
  }
  const lanes = Math.max(...parts.map(p => p.lanes));
  const owner = parts[0].run;
  owner.pts = pts;
  owner.bridgeLayer = sources[0].layer;
  // Opposing left-turn pockets fit inside one envelope. Infer the two margins.
  owner.crossSection = { lanes, opposing: Math.floor(lanes/2), width: lanes * 3.1 + 1.5 };
  for (const {run} of parts.slice(1)) runs.splice(runs.indexOf(run),1);
}

/** The DEM interpolates the upper street into both freeway lanes. Restore
 * each east-west section between its two clean samples before solving clearance. */
export function boulevardGround(m: GroundManifest, bytes: ArrayBuffer) {
  const data = new DataView(bytes.slice(0));
  const at = (x: number,z: number) => 2*((z-m.bounds.minZ)*m.cols+x-m.bounds.minX)/m.stepM;
  for (let z = 1145; z <= 1195; z += m.stepM) {
    const west = data.getInt16(at(2150,z),true), east = data.getInt16(at(2205,z),true);
    for (let x = 2150+m.stepM; x < 2205; x += m.stepM) {
      data.setInt16(at(x,z), Math.round(west+(east-west)*(x-2150)/55),true);
    }
  }
  return data.buffer;
}
