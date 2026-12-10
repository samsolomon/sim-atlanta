import { ShapeUtils, Vector2 } from 'three';
import { Line, rng, type Builder, type P2 } from '../vignette/geom';

// Wylie trail face, west to east. Aerial trace refined against the narrow top
// returns in the USGS 3DEP cloud. See docs/landmarks/hulsey-wall.md.
const face: P2[] = [
  [2622, 171.3], [2629, 176.2],
  [2675, 163.1], [2712, 152.5], [2764, 137.7], [2784, 133.7],
  [2802, 131.7], [2821, 131.8], [2862, 135.1], [2909, 138],
  [2970, 139.6], [3012, 140.3], [3085, 141.7], [3149, 143.2],
];
const wallHeight = 3.15;

// Keep the 4 m stroke clear of the face through the bend. The original way
// stays in use through the tunnel approach and the crossing at the east end.
export function hulseyTrail(road: { cls: string; name?: string | null; pts: P2[] }): P2[] | undefined {
  if (road.cls !== 'cycleway' || road.name !== 'Atlanta Beltline Southeast Trail'
      || !road.pts.some(([x, z]) => x > 2700 && x < 3100 && z > 130 && z < 180)) return;
  return road.pts.map(([x, z]) => {
    if (x < 2629 || x > 3149) return [x, z];
    const end = face.findIndex(([endX]) => endX > x);
    if (end < 1) return [x, z];
    const [ax, az] = face[end - 1], [bx, bz] = face[end];
    const edge = az + (bz - az) * (x - ax) / (bx - ax);
    return [x, Math.max(z, edge + 2.4)];
  });
}

type Paint = { points: P2[]; colour: string; layer: number };

const palettes = [
  ['#ff527e', '#ff975e', '#fff1b6'], ['#09c9dc', '#378bff', '#dcffff'],
  ['#b96bff', '#ff73bb', '#ffeaff'], ['#ff9a16', '#ffdb38', '#fff9d5'],
  ['#64ed97', '#05baa7', '#e9ffde'], ['#ff6241', '#ffab27', '#ffedcc'],
];
const ink = '#241c35';
// Each silhouette has an inward fold between the upper strokes.
const bubble: P2[] = [[.53,.48],[.81,.88],[.99,.73],[.93,.23],[.70,.02],
  [.18,.06],[0,.31],[.08,.83],[.33,1],[.52,.9]];
const spike: P2[] = [[.51,.49],[1,.76],[.78,.22],[.98,.06],[.15,.01],
  [.31,.42],[0,.65],[.69,1]];
const hook: P2[] = [[.40,.57],[.89,.97],[.97,.68],[.71,.38],[.94,.28],
  [.78,.05],[.31,.01],[.05,.25],[.11,.72],[.32,.92]];
const bent: P2[] = [[.49,.44],[.99,.57],[.78,.28],[.93,.03],
  [.04,.18],[.29,.50],[.06,.96],[.62,.81]];
function designs(length: number, high: boolean) {
  const random = rng(44171);
  const between = (lo: number, hi: number) => lo + random() * (hi - lo);
  const art: Paint[] = [];
  const add = (points: P2[], colour: string, layer: number) => art.push({ points, colour, layer });
  for (let x = 3; x < length; x += between(13, 25)) {
    const end = x + between(4, 12);
    add([[x,.12],[end,.35],[end-.6,2.65],[x+.4,2.9]], '#a4a0a3', 0);
  }
  // Fragments of an older fill peek out at shoulders and between new pieces.
  const faded = ['#8c638b', '#587c90', '#a36f77', '#597e79'];
  for (let x = 4, i = 0; x < length; x += 22 + 4 * Math.sin(++i)) {
    add([[x,.55],[x+1.8,2.4],[x+4.2,2.85],[x+5.7,2.33],[x+7.4,2.96],
      [x+10.1,2.58],[x+11.5,1.87],[x+8.4,.61],[x+4.1,1.08]],
      faded[i % faded.length], .5);
  }
  for (let x = -.6, piece = 0; x < length; piece++) {
    const throwUp = piece % 11 === 3;
    const span = throwUp ? between(2,4) : between(5.8,10);
    const count = span > 7 ? 3 : 2;
    const palette = throwUp ? ['#ded2cc','#c3c7d8','#fffaf4'] : palettes[Math.floor(random()*palettes.length)];
    const angular = random() < .44;
    const lean = between(-.23,.27);
    for (let j = 0; j < count; j++) {
      const bentStroke = (piece + j * 2) % 5 < 3;
      const silhouette = angular ? (bentStroke ? bent : spike) : (bentStroke ? hook : bubble);
      const form = high ? silhouette : silhouette.filter((_, i) => i !== 3 && i !== 6);
      const width = span / count;
      const rise = throwUp ? between(1.1,1.65) : between(2.06,2.64);
      const base = between(.06,.42);
      const tilt = lean + between(-.21,.21);
      const point = (u: number,v: number): P2 => [x + width*(j + 1.23*u + tilt*(v-.5)), base + rise*v];
      const layer = 1 + (piece % 2)*4 + j*.9;
      add(form.map(([u,v]) => point(u,v)), ink, layer);
      add(form.map(([u,v]) => point(.08+.84*u,.09+.85*v)), palette[j===1 ? 1 : 0], layer+.3);
      if (high) {
        if (bentStroke && j !== 0) {
          add([point(.23,.31),point(.37,.37),point(.70,.23),point(.55,.19)], palette[2], layer+.6);
        }
        // Follow the actual crown of the fill, including the pointed strokes.
        const crown = form.reduce((best, p, k) => p[1] > form[best][1] ? k : best, 0);
        const [u, v] = form[crown];
        const edgeGlint = (du: number, dv: number): P2 => point(.08+.84*(u+du), .09+.85*(v+dv));
        const [lu, lv] = form[(crown + form.length - 1) % form.length];
        const [ru, rv] = form[(crown + 1) % form.length];
        add([edgeGlint((lu-u)*.48,(lv-v)*.48),edgeGlint(0,0),
          edgeGlint((ru-u)*.28,(rv-v)*.28)], palette[2], layer+.6);
        if ((piece+j)%5===0) add([point(.28,.13),point(.30,-.14),point(.32,.13)],palette[0],layer+.6);
      }
      // The tapered counters turn a few folds into loops. Leave the other
      // lobes open so successive pieces have different rhythms.
      if (j === 0 && piece % 3 !== 0) {
        add([point(.26,.53),point(.38,.62),point(.42,.46),point(.29,.40)], ink, layer+.6);
      }
      if ((piece===21 || piece===38) && j===1) {
        for (const u of [.29,.62]) add([point(u,.55),point(u+.09,.54),point(u+.07,.41)],ink,layer+.6);
        add([point(.28,.32),point(.56,.20),point(.77,.35)],ink,layer+.6);
      }
    }
    if (high && piece%7===2) {
      const signature: P2[] = [[0,.77],[.47,1.30],[.30,.70],[.83,1.21],
        [.68,.73],[1.20,.99],[.86,.54],[1.45,.73]];
      for (let j = 1; j < signature.length; j++) {
        const [a, y] = signature[j - 1], [b, h] = signature[j];
        add([[x+span+a,y],[x+span+b,h],[x+span+b+.045,h+.04],
          [x+span+a+.045,y+.04]], ink, 9+j*.03);
      }
    }
    x += span + (piece%5===2 ? between(1,2.2) : between(-.7,.2));
  }
  return art;
}

function clipAt(points: P2[], station: number, side: number, axis: 0 | 1 = 0) {
  const out: P2[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const inside = (a[axis] - station) * side >= 0;
    if (inside) out.push(a);
    if (inside !== ((b[axis] - station) * side >= 0)) {
      const t = (station - a[axis]) / (b[axis] - a[axis]);
      const other = 1 - axis;
      const along = a[other] + (b[other] - a[other]) * t;
      out.push(axis === 0 ? [station, along] : [along, station]);
    }
  }
  return out;
}

export function drawHulseyWall(builder: Builder, ground: (x: number, z: number) => number | null, high: boolean) {
  const line = new Line(face);
  const paint = designs(line.length, high);
  for (let i = 1; i < face.length; i++) {
    const [ax, az] = face[i - 1], [bx, bz] = face[i];
    const station = line.cum[i - 1];
    const metres = line.cum[i] - station;
    const bays = Math.ceil(metres / 8);
    for (let j = 0; j < bays; j++) {
      const from = station + j / bays * metres;
      const to = station + (j + 1) / bays * metres;
      const x = ax + (bx - ax) * j / bays, z = az + (bz - az) * j / bays;
      const nx = ax + (bx - ax) * (j + 1) / bays, nz = az + (bz - az) * (j + 1) / bays;
      const y = ground(x, z + 2.4), ny = ground(nx, nz + 2.4);
      if (y === null || ny === null) continue;
      const bottom = Math.min(y, ground(x, z) ?? y) - .38;
      const nextBottom = Math.min(ny, ground(nx, nz) ?? ny) - .38;
      const point = (at: number, h: number, depth = 0) => {
        const t = (at - from) / (to - from);
        return [x + (nx - x) * t, y + (ny - y) * t + h, z + (nz - z) * t + depth];
      };
      const a = point(from,bottom-y), b = point(to,nextBottom-ny);
      const c = point(to,wallHeight), d = point(from,wallHeight);
      const e = point(from,bottom-y,-.17), f = point(to,nextBottom-ny,-.17);
      const g = point(to,wallHeight,-.17), h = point(from,wallHeight,-.17);
      builder.quad(a,b,c,d,'#8b8d83');
      builder.quad(f,e,h,g,'#7e827a');
      const capWest = high ? point(from,wallHeight,.013) : d;
      const capEast = high ? point(to,wallHeight,.013) : c;
      builder.quad(capWest,capEast,g,h,'#a4a79b');
      if (i === 1 && j === 0) builder.quad(e,a,d,h,'#85887f');
      if (i === face.length - 1 && j === bays - 1) builder.quad(b,f,g,c,'#85887f');
      if (high) {
        builder.quad(point(from,3.07,.013),point(to,3.07,.013),
          capEast,capWest,'#b9b8a6');
        const mid = (from + to) / 2;
        builder.quad(point(mid-.06,0,-.174),point(mid-.06,3.11,-.174),
          point(mid+.06,3.11,-.174),point(mid+.06,0,-.174),'#9ca095');
      }
      for (const { points, colour, layer } of paint) {
        if (points.every(([s]) => s < from) || points.every(([s]) => s > to)) continue;
        // Slice the composition at the same stations as the shell so it keeps
        // the wall's bends and grade. Adjacent bays share their paint endpoints.
        const clipped = clipAt(clipAt(points, from, 1), to, -1);
        const withinFace = layer === 0 ? clipped : clipAt(clipAt(clipped, -.08, 1, 1), wallHeight - .09, -1, 1);
        if (withinFace.length < 3) continue;
        // Millimetres of separation keep overlapping colours apart in depth
        // without creating a visible silhouette around the painted shapes.
        const vertices = withinFace.map(([s,h]) => {
          const t = (s - from) / (to - from);
          const floor = (bottom - y) * (1 - t) + (nextBottom - ny) * t;
          return point(s, layer === 0 ? Math.max(floor, h) : h, .006 + .004 * layer);
        });
        // A bay edge may cut through an inward fold. Triangulate the
        // clipped outline so the fold stays open on both sides of the join.
        const contour = withinFace.map(([s, h]) => new Vector2(s, h));
        for (const [a, b, c] of ShapeUtils.triangulateShape(contour, [])) {
          builder.tri(vertices[a], vertices[b], vertices[c], colour);
        }
      }
    }
  }
}
