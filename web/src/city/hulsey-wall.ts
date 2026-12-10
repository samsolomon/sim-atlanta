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

const grounds = ['#445f64', '#926d69', '#456965', '#7b647f', '#a98260', '#55748b', '#746a49'];
const inks = ['#242a36', '#342632', '#293333'];
const pigments = ['#e2a856', '#e77462', '#ccb7d6', '#74b5b2', '#afbd71', '#d0c19d', '#557f9b', '#c681a3'];

function designs(length: number) {
  const random = rng(44171);
  const art: Paint[] = [];
  const between = (min: number, max: number) => min + random() * (max - min);
  const pick = (palette: string[]) => palette[Math.floor(random() * palette.length)];
  const add = (points: P2[], colour: string, layer: number) => art.push({ points, colour, layer });

  // Shared jagged edges make a continuous ground. Their stations are independent
  // of the wall mesh and the marks sprayed over them.
  const levels = [-1, .68, 1.78, wallHeight];
  let left = levels.map(() => 0);
  for (let station = between(13, 29), index = 0; ; station += between(13, 34), index++) {
    const end = station >= length - 6;
    const lean = between(-4, 4);
    const right = levels.map((_, j) => end ? length : station + lean * j / 3 + between(-1.9, 1.9));
    const colour = grounds[(index + Math.floor(index / grounds.length)) % grounds.length];
    for (let j = 1; j < levels.length; j++) {
      add([[left[j - 1], levels[j - 1]], [right[j - 1], levels[j - 1]],
        [right[j], levels[j]], [left[j], levels[j]]], colour, 0);
    }
    if (end) break;
    left = right;
  }

  // Each strip is a chain of convex quads. The narrower pass leaves an ink rim
  // around the stroke without introducing coplanar faces at overlaps.
  function stroke(spine: P2[], widths: number[], colour: string, layer: number, rim = .1) {
    for (const inset of [0, rim]) {
      const fill = inset ? colour : inks[layer % inks.length];
      const edge = (j: number, side: number): P2 =>
        [spine[j][0], spine[j][1] + side * (widths[j] - inset)];
      for (let j = 1; j < spine.length; j++) {
        add([edge(j - 1, -1), edge(j, -1), edge(j, 1), edge(j - 1, 1)], fill, layer + Number(!!inset));
      }
    }
  }

  // Long passes vary in length, height, and direction. The two sets overlay
  // each other, with gaps between strokes within each set.
  for (const layer of [1, 3]) {
    for (let start = between(-16, 7); start < length; ) {
      const span = between(24, 61);
      const phase = between(-3, 3);
      const skew = between(1.6, 4.9);
      const lift = between(.75, 2.2);
      const ink = pick(pigments);
      const spine: P2[] = Array.from({ length: 7 }, (_, j) => [
        start + j / 6 * span, lift + .85 * Math.sin(phase + j / 6 * skew),
      ]);
      stroke(spine, [.16, .49, .63, .76, .63, .4, .16], ink, layer, .12);
      start += span + between(.4, 5.6);
    }
  }

  function outlined(points: P2[], colour: string, layer: number, inset = .84) {
    const middle = points.reduce(([x, h], p) => [x + p[0] / points.length, h + p[1] / points.length], [0, 0]);
    add(points, inks[layer % inks.length], layer);
    add(points.map(([x, h]) => [middle[0] + (x - middle[0]) * .93, middle[1] + (h - middle[1]) * inset]), colour, layer + 1);
  }

  // Independently spaced forms of different sizes, with no repeating sequence.
  for (let start = between(-3, 8); start < length;) {
    const width = between(3.5, 12.6), rise = between(.41, .91), height = between(.66, 2.53);
    const p = (u: number, v: number): P2 => [start + width * u, height + rise * v];
    const colour = pick(pigments);
    const shape = random();
    if (shape < .34) {
      const flip = random() < .5 ? -1 : 1;
      stroke([p(0, -.43 * flip), p(.23, .42 * flip), p(.58, .70 * flip), p(.90, -.1 * flip)],
        [.14, .30, .29, .13], colour, 5, .09);
    } else if (shape < .60) {
      // The shaft meets the point on a shared edge, leaving ink only on the silhouette.
      const slant = between(-.35, .35);
      const arrow = (inset: number, fill: string, layer: number) => {
        add([p(inset,slant-.46+inset), p(.59,-.24+inset),
          p(.59,.20-inset), p(inset,slant-.02-inset)], fill, layer);
        add([p(.59,-.84+inset), p(1-inset,.04), p(.59,.74-inset)], fill, layer);
      };
      arrow(0, inks[2], 5);
      arrow(.085, colour, 6);
    } else {
      // Irregular polygon silhouettes read as blobs and overspray.
      outlined([p(0,-.12), p(.19,-.63), p(.56,-.74), p(.93,-.28),
        p(1,.32), p(.65,.78), p(.32,.68), p(.10,.38)], colour, 5);
    }
    start += width + between(1.3, 9.9);
  }

  // Loose clusters, chiefly around knee height. Each swipe has its own spacing,
  // slant and length. A few scattered nicks show through to the metal.
  for (let station = between(1.6, 9.5); station < length; station += between(5.8, 17.3)) {
    const count = Math.floor(between(2, 6));
    const colour = pick(pigments);
    const baseline = random() < .16 ? between(1.65, 2.65) : between(.13, .77);
    let x = station;
    for (let i = 0; i < count; i++) {
      const dx = between(.14, .69), dh = between(.10, .42), slant = between(-.28, .30);
      const h = baseline + between(-.12, .26);
      add([[x,h], [x + dx,h + slant], [x + dx * .84,h + slant + dh], [x + dx * .27,h + dh]],
        random() < .06 ? '#8b8d83' : colour, 9);
      x += dx + between(.14, .48);
    }
    if (random() < .53) {
      const h = between(.8, 2.7), reach = between(.22, .93);
      add([[station-.23,h-reach], [station-.16,h-reach+.09], [station+.02,h],
        [station-.14,h+.09]], colour, 9);
    }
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
        for (let k = 1; k + 1 < vertices.length; k++) builder.tri(vertices[0], vertices[k], vertices[k + 1], colour);
      }
    }
  }
}
