import { Color } from 'three';
import { PAL } from '../vignette/world';
import type { TerrainCity } from '../terrain/transport-data';
import type { farBuffers } from './east-far';

// Both directions share this allowance. CPU + GPU, including farWindows.
// The two yellow lines share vertices at the eight panel edges.
// 227 white dashes include partial marks where the seam crosses a lane.
const dashes = 227;
const thinDashes = 187;
export const savedWestTriangles = (dashes-thinDashes)*2;
export const savedWestBytes = (dashes-thinDashes)*2*(4*21+6*2);
export const westDeckTriangles = 50 + 2*8*2 + dashes*2;
export const westDeckBytes = 2 * ((62 + 2*9*2 + dashes*4)*21 + westDeckTriangles*3*2);

// R16's context has no way IDs. Only remove the bridge portions of
// 38982156, 38983378 and 369529892. Keep the paint under both landings.
export function westDeckRoad(r: TerrainCity['roads'][number]) {
  if (!r.bridge || r.cls !== 'motorway' || r.sub === 'link' || r.pts.length < 2) return false;
  const [x,z] = r.pts[0], [u,v] = r.pts[r.pts.length-1];
  return (x === 1800 && z === -6387.04 && u === 1529.01 && v === -6269.26) ||
    (x === 1512.77 && z === -6232.2 && u === 1717.61 && v === -6327.17) ||
    (x === 1717.61 && z === -6327.17 && u === 1800 && v === -6362.07);
}

let treads: number[][] | undefined;
/** Height of the far deck's drawn road at (x, z), or null beside it. Its own triangles, so a car stands on what is drawn. */
export function westDeckHeight(x: number, z: number) {
  if (!treads) {
    const at: number[][] = [], index: number[] = [], road = new Color(PAL.asphaltHwy).toArray().map(c => Math.round(255*c)).join();
    appendWestDeck({ pos: [], index, 
      vertex: (px, py, pz, _nx, ny, _nz, rgb) => at.push([px/10, py/10-323.8, pz/10, ny === 1 && Array.from(rgb).join() === road ? 1 : 0]) }, 0, 0, 0);
    treads = [];
    for (let i = 0; i < index.length; i += 3) {
      const t = index.slice(i, i+3).map(k => at[k]);
      if (t.every(v => v[3])) treads.push(t.flatMap(v => v.slice(0, 3)));
    }
  }
  for (const [ax,ay,az,bx,by,bz,cx,cy,cz] of treads) {
    const d = (bz-cz)*(ax-cx) + (cx-bx)*(az-cz);
    const a = ((bz-cz)*(x-cx) + (cx-bx)*(z-cz)) / d, b = ((cz-az)*(x-cx) + (ax-cx)*(z-cz)) / d, c = 1-a-b;
    if (a > -1e-3 && b > -1e-3 && c > -1e-3) return a*ay + b*by + c*cy;
  }
  return null;
}

// Inferred from highway-four/east-sections.json. Scene metres above
// 323.8 m NAVD88. Run down to the coarse ground over 84 m NB and 30 m SB.
// Keep the diagonals paired with the white lines on the twisted panels.
export function appendWestDeck(out: Pick<ReturnType<typeof farBuffers>, 'pos' | 'index' | 'vertex'>, ox: number, oz: number, zero: number, thin = false) {
  const finish = (hex: string) => new Color(hex).toArray().map(x => Math.round(255*x));
  const road = finish(PAL.asphaltHwy), side = finish('#898780'), white = finish(PAL.lineWhite);
  const vertices: [number,number,number,number,number,number,number[]][] = [
    [1487.14,-53.72,-6230.82,0,1,0,road],
    [1497.05,-56.36,-6211.91,0,1,0,road],
    [1562.87,-53.32,-6268.02,0,1,0,road],
    [1572.09,-54.13,-6248.77,0,1,0,road],
    [1727.1,-54.74,-6342.81,0,1,0,road],
    [1735.47,-54.68,-6323.17,0,1,0,road],
    [1782.37,-55.02,-6366.34,0,1,0,road],
    [1790.62,-54.95,-6346.65,0,1,0,road],
    [1800.01,-55.12,-6373.62,0,1,0,road],
    [1800.0,-54.98,-6350.52,0,1,0,road],
    [1800.01,-54.96,-6362.07,0,1,0,road],
    [1497.05,-56.36,-6211.91,0.335,-0.0,0.942,side],
    [1497.05,-57.01,-6211.91,0.335,-0.0,0.942,side],
    [1572.09,-54.13,-6248.77,0.335,-0.0,0.942,side],
    [1572.09,-54.78,-6248.77,0.335,-0.0,0.942,side],
    [1735.47,-54.68,-6323.17,0.335,-0.0,0.942,side],
    [1735.47,-55.33,-6323.17,0.335,-0.0,0.942,side],
    [1790.62,-54.95,-6346.65,0.335,-0.0,0.942,side],
    [1790.62,-55.6,-6346.65,0.335,-0.0,0.942,side],
    [1800.0,-54.98,-6350.52,0.335,-0.0,0.942,side],
    [1800.0,-55.63,-6350.52,0.335,-0.0,0.942,side],
    [1496.279,-56.125,-6213.38,0,1,0,white],
    [1496.15,-56.09,-6213.628,0,1,0,white],
    [1571.373,-54.037,-6250.267,0,1,0,white],
    [1571.252,-54.026,-6250.519,0,1,0,white],
    [1734.819,-54.655,-6324.697,0,1,0,white],
    [1734.709,-54.655,-6324.955,0,1,0,white],
    [1789.979,-54.925,-6348.181,0,1,0,white],
    [1789.87,-54.926,-6348.439,0,1,0,white],
    [1800.002,-54.947,-6352.316,0,1,0,white],
    [1800.002,-54.946,-6352.619,0,1,0,white],
    [1488.25,-52.89,-6261.99,0,1,0,road],
    [1497.29,-55.36,-6242.65,0,1,0,road],
    [1515.43,-52.09,-6274.69,0,1,0,road],
    [1524.47,-52.88,-6255.35,0,1,0,road],
    [1708.11,-54.63,-6358.91,0,1,0,road],
    [1716.64,-54.65,-6339.33,0,1,0,road],
    [1779.74,-55.05,-6390.04,0,1,0,road],
    [1788.08,-54.99,-6370.39,0,1,0,road],
    [1800.0,-55.11,-6398.64,0,1,0,road],
    [1800.01,-55.08,-6375.45,0,1,0,road],
    [1800.0,-54.95,-6387.04,0,1,0,road],
    [1488.25,-52.89,-6261.99,-0.327,0.0,-0.945,side],
    [1488.25,-53.54,-6261.99,-0.327,0.0,-0.945,side],
    [1515.43,-52.09,-6274.69,-0.327,0.0,-0.945,side],
    [1515.43,-52.74,-6274.69,-0.327,0.0,-0.945,side],
    [1708.11,-54.63,-6358.91,-0.327,0.0,-0.945,side],
    [1708.11,-55.28,-6358.91,-0.327,0.0,-0.945,side],
    [1779.74,-55.05,-6390.04,-0.327,0.0,-0.945,side],
    [1779.74,-55.7,-6390.04,-0.327,0.0,-0.945,side],
    [1800.0,-55.11,-6398.64,-0.327,0.0,-0.945,side],
    [1800.0,-55.76,-6398.64,-0.327,0.0,-0.945,side],
    [1488.953,-53.052,-6260.486,0,1,0,white],
    [1489.071,-53.084,-6260.233,0,1,0,white],
    [1516.133,-52.121,-6273.186,0,1,0,white],
    [1516.251,-52.132,-6272.933,0,1,0,white],
    [1708.773,-54.602,-6357.388,0,1,0,white],
    [1708.885,-54.602,-6357.131,0,1,0,white],
    [1780.388,-55.015,-6388.512,0,1,0,white],
    [1780.498,-55.015,-6388.254,0,1,0,white],
    [1800.0,-55.055,-6396.836,0,1,0,white],
    [1800.0,-55.051,-6396.532,0,1,0,white],
  ];
  const faces = [
    1,2,0, 1,3,2, 3,4,2, 3,5,4, 5,6,4,
    5,7,6, 6,7,10, 7,9,10, 6,10,8, 11,12,14,
    11,14,13, 13,14,16, 13,16,15, 15,16,18, 15,18,17,
    17,18,20, 17,20,19, 21,24,22, 21,23,24, 23,26,24,
    23,25,26, 25,28,26, 25,27,28, 27,30,28, 27,29,30,
    32,33,31, 32,34,33, 34,35,33, 34,36,35, 36,37,35,
    36,38,37, 37,38,41, 38,40,41, 37,41,39, 42,45,43,
    42,44,45, 44,47,45, 44,46,47, 46,49,47, 46,48,49,
    48,51,49, 48,50,51, 52,53,55, 52,55,54, 54,55,57,
    54,57,56, 56,57,59, 56,59,58, 58,59,61, 58,61,60,
  ];
  // Match the kit's 3.55 m lanes and 28 cm paint. Trace each stripe across
  // the actual tread diagonals, including the centre fan at the east cut.
  const yellow = finish(PAL.lineYellow);
  type Point = [number, number, number];
  const mix = (a: Point, b: Point, t: number): Point =>
    [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1]), a[2]+t*(b[2]-a[2])];
  const length = (a: Point, b: Point) => Math.hypot(a[0]-b[0], a[2]-b[2]);
  for (const start of [0,31]) {
    const north = start === 0;
    const at = (i: number) => vertices[start+i].slice(0,3) as Point;
    const path = (offset: number) => {
      const t = .5 + offset/21.35;
      // From the oblique cut towards the landing. A constant lateral
      // fraction on each triangle meets its neighbour on the shared edge.
      const points = t < .5
        ? [mix(at(8),at(10),2*t), mix(at(6),at(10),2*t)]
        : [mix(at(10),at(9),2*t-1), mix(at(10),at(7),2*t-1)];
      points.push(mix(at(6),at(7),t));
      for (let i=4; i>=0; i-=2)
        points.push(mix(at(i+2),at(i+1),t), mix(at(i),at(i+1),t));
      return points;
    };
    // Distance west of the centreline cut, measured along the lane.
    // The cut crosses the different lanes at different stations.
    const slope = north ? 41.88/101.44 : 8.21/19.36;
    const edge = (offset: number) => {
      const points = path(offset);
      const distances = [offset*slope];
      for (let i=1; i<points.length; i++)
        distances.push(distances[i-1] + length(points[i-1],points[i]));
      const sample = (s: number) => {
        if (s <= distances[0]) return points[0];
        const i = distances.findIndex(d => d >= s);
        if (i < 0) return points[points.length-1];
        return mix(points[i-1],points[i],(s-distances[i-1])/(distances[i]-distances[i-1]));
      };
      return { points, distances, sample };
    };
    const stripe = (offset: number, solid: boolean) => {
      const left = edge(offset-.14), right = edge(offset+.14);
      const vertex = (p: Point) => vertices.push([p[0],p[1]+.03,p[2],0,1,0,solid ? yellow : white]);
      const quad = (k: number) => faces.push(k,k+2,k+1, k+1,k+2,k+3);
      if (solid) {
        for (let i=0; i<left.points.length; i++) {
          vertex(left.points[i]); vertex(right.points[i]);
          if (i) quad(vertices.length-4);
        }
        return;
      }
      // Projecting the eastern packet onto each axis gives the last
      // dash at [-3,0] northbound and [-5.14,-2.14] southbound. Sample
      // the edges separately so a long panel diagonal cannot skew a dash.
      const end = Math.min(left.distances.at(-1)!,right.distances.at(-1)!);
      // Keep the phase at the join and the same painted fraction all
      // the way west, including when Low spaces the far dashes out.
      for (let s=north ? -3 : -5.14; s<end; ) {
        const period = thin && s>=84 ? 16 : 12;
        const start = s;
        s += period;
        const stop = start+period/4;
        if (stop <= right.distances[0]) continue;
        vertex(left.sample(start)); vertex(right.sample(start));
        vertex(left.sample(stop)); vertex(right.sample(stop));
        quad(vertices.length-4);
      }
    };
    stripe(north ? -8.875 : 8.875,true);
    for (const lane of [-1.5,-.5,.5,1.5]) stripe(lane*3.55,false);
  }
  const base = out.pos.length/3;
  if (base + vertices.length > 65535) throw Error('R16 far deck needs a wider index');
  for (const [x,y,z,nx,ny,nz,rgb] of vertices)
    out.vertex((x-ox)*10,(y+323.8-zero)*10,(z-oz)*10,nx,ny,nz,rgb);
  for (const i of faces) out.index.push(base+i);
}
