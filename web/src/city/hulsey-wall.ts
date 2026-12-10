import { Line, rng, type Builder, type P2 } from '../vignette/geom';

// Wylie trail face, west to east. Aerial trace refined against the narrow top
// returns in the USGS 3DEP cloud. See docs/landmarks/hulsey-wall.md.
const face: P2[] = [
  [2604, 160], [2613, 163], [2620, 171.7], [2629, 176.2],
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

const colours = [
  ['#284552', '#5d9997', '#f1b65f', '#ed7463', '#ead0ab'],
  ['#543849', '#c56f81', '#eac360', '#8a6ca0', '#ecd4be'],
  ['#35535a', '#44a1a9', '#ed9269', '#aed378', '#d9dfce'],
  ['#5a4038', '#db8156', '#f1cc6d', '#7698ab', '#ebd5ad'],
  ['#3a4563', '#7489bd', '#e6a383', '#62aa99', '#ddd6bc'],
  ['#435239', '#98aa63', '#eea957', '#c7666a', '#efe1b6'],
];

function designs(length: number) {
  const random = rng(4409);
  const art: Paint[] = [];
  const add = (points: P2[], colour: string, layer: number) => art.push({ points, colour, layer });
  for (let left = 0, i = 0; left < length; i++) {
    const width = Math.min(9 + random() * 10, length - left);
    const right = left + width;
    const [dark, main, warm, cool, light] = colours[(i + Math.floor(random() * 3)) % colours.length];
    const p = (u: number, h: number): P2 => [left + width * u, h];
    // Uneven underpainting, with bare metal at occasional overlaps and worn edges.
    add([p(0,.18), p(.65,.10), p(.98,.22), p(1,2.7), p(.76,2.95),
      p(.25,2.93), p(.01,2.54)], i % 5 === 3 ? main : dark, 0);

    const oval = (u: number, h: number, rx: number, ry: number, tilt: number, fill: string, layer: number, sides: number) =>
      add(Array.from({ length: sides }, (_, j) => {
        const angle = (j + .3) * Math.PI * 2 / sides;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        return p(u + rx * dx, h + ry * dy + dx * tilt);
      }), fill, layer);

    switch (i % 4) {
      case 0:
        oval(.28,1.47,.26,1.26,.28,main,1,10);
        oval(.59,1.50,.31,.96,-.31,cool,2,9);
        oval(.70,1.82,.13,.70,.26,warm,3,9);
        oval(.32,1.62,.11,.58,-.13,light,3,7);
        break;
      case 1:
        add([p(.02,1.19),p(.25,.42),p(.75,.39),p(.98,1.78),p(.89,2.55),p(.37,2.32)], main, 1);
        add([p(.09,2.29),p(.29,.58),p(.58,.23),p(.76,1.04),p(.58,2.73)], cool, 2);
        add([p(.24,2.63),p(.42,1.12),p(.54,.95),p(.81,2.38),p(.63,2.85)], warm, 3);
        add([p(.69,1.02),p(.87,.61),p(.98,1.42),p(.92,1.82)], light, 3);
        break;
      case 2: {
        // Two broad curving strokes cross and cover the underpainting.
        const ribbon = (start: number, end: number, phase: number, fill: string, layer: number) => {
          const steps = 7;
          const section = (j: number, side: number) => {
            const t = j / steps;
            return p(start + (end - start) * t, 1.49 + .82 * Math.sin(t * 5.4 + phase)
              + side * (.13 + .45 * Math.sin(t * Math.PI)));
          };
          for (let j = 0; j < steps; j++) {
            add([section(j,-1),section(j+1,-1),section(j+1,1),section(j,1)], fill, layer);
          }
        };
        ribbon(.02,.94,-1,main,1);
        ribbon(.16,.96,1.2,warm,2);
        oval(.76,1.27,.13,.58,.23,cool,3,8);
        break;
      }
      default:
        oval(.40,1.49,.36,1.22,.10,light,1,10);
        add([p(.17,1.41),p(.35,.39),p(.66,.26),p(.87,1.31),p(.60,2.56),p(.35,2.24)], cool, 2);
        oval(.63,1.45,.16,.64,-.25,main,3,9);
        add([p(.17,2.36),p(.22,1.22),p(.50,1.63),p(.52,2.15)], warm, 3);
        break;
    }
    // Small spray marks and flecks weave around the larger compositions.
    for (let j = 0; j < 5; j++) {
      const u = .08 + j * .19 + random() * .07;
      const h = j % 2 ? .28 + random() * .55 : 2.5 + random() * .33;
      const span = .025 + random() * .045;
      add([p(u,h),p(u+span,h-.12),p(u+span*.7,h+.23)], j % 2 ? warm : light, 4);
    }
    if (i % 3 !== 2 && right + .7 < length) {
      // Overpaint across the edge of the next composition, as well as wall bays.
      add([p(.82,.72),p(1.05,.66),p(1.13,1.18),p(.87,1.05)], cool, 5);
    }
    left = right;
  }
  return art;
}

function clipAt(points: P2[], station: number, side: number) {
  const out: P2[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const inside = (a[0] - station) * side >= 0;
    if (inside) out.push(a);
    if (inside !== ((b[0] - station) * side >= 0)) {
      const t = (station - a[0]) / (b[0] - a[0]);
      out.push([station, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

export function drawHulseyWall(builder: Builder, ground: (x: number, z: number) => number | null, high: boolean) {
  const line = new Line(face);
  const paint = designs(line.length);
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
      builder.quad(d,c,g,h,'#a4a79b');
      if (i === 1 && j === 0) builder.quad(e,a,d,h,'#85887f');
      if (i === face.length - 1 && j === bays - 1) builder.quad(b,f,g,c,'#85887f');
      if (high) {
        builder.quad(point(from,3.04,.012),point(to,3.04,.012),c,d,'#b9b8a6');
        const mid = (from + to) / 2;
        builder.quad(point(mid-.06,0,-.174),point(mid-.06,3.11,-.174),
          point(mid+.06,3.11,-.174),point(mid+.06,0,-.174),'#9ca095');
      }
      for (const { points, colour, layer } of paint) {
        if (points.every(([s]) => s < from) || points.every(([s]) => s > to)) continue;
        // Slice the composition at the same stations as the shell so it keeps
        // the wall's bends and grade. Adjacent bays share their paint endpoints.
        const clipped = clipAt(clipAt(points, from, 1), to, -1);
        if (clipped.length < 3) continue;
        // Millimetres of separation keep overlapping colours apart in depth
        // without creating a visible silhouette around the painted shapes.
        const vertices = clipped.map(([s,h]) => point(s, h, .008 + .004 * layer));
        for (let k = 1; k + 1 < vertices.length; k++) builder.tri(vertices[0], vertices[k], vertices[k + 1], colour);
      }
    }
  }
}
