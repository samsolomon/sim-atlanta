import { surfaces } from '../materials';
import { drapeTriangle, type TriangleSource } from '../terrain/drape';
import type { GroundYield } from '../terrain/surface';
import type { TerrainCity } from '../terrain/transport-data';
import { pointInRing, type Builder, type P2 } from '../vignette/geom';

type Ground = (x: number, z: number) => number | null;
type Vertex = [number, number, number];

const concrete = surfaces.concrete({ colour: 'light' }).colour;
const coping = '#ded5bf';
const steel = '#41474a';

const bowls: { centre: P2; rim: P2[]; depth: number }[] = [
  {
    centre: [2851, -1218],
    rim: [[2849.6, -1225.4], [2853.3, -1224.3], [2856.2, -1221.8], [2856, -1216.9],
      [2857.8, -1214.5], [2857.5, -1212.3], [2855.2, -1211], [2852.1, -1211],
      [2849.3, -1211.7], [2846.1, -1211.6], [2844.7, -1213], [2845.2, -1215.1],
      [2846.8, -1216.7], [2846.6, -1221], [2847.7, -1223.8]],
    depth: 2.4,
  },
  {
    centre: [2876.5, -1197.5],
    rim: [[2870.4, -1200.8], [2875, -1204.5], [2880, -1204.8], [2884.8, -1203.3],
      [2887.4, -1200.2], [2885.8, -1197.2], [2882.2, -1194.6], [2879.1, -1191.6],
      [2873.6, -1191.5], [2869.8, -1194.4], [2868, -1197.3]],
    depth: 1.4,
  },
];

// These inferred stations sit at the bowls and plaza rather than beside the trail.
const lamps: P2[] = [[2855, -1227], [2861.9, -1183.7], [2899, -1211], [2921.5, -1215.4]];
const pools = [
  { at: [2851, -1219] as P2, r: 14 },
  { at: [2865, -1192] as P2, r: 14 },
  { at: [2896, -1206] as P2, r: 16 },
  { at: [2921, -1214] as P2, r: 13 },
];

function footprint(city: TerrainCity) {
  return city.ground?.find(g => g.name === 'Historic Fourth Ward Skatepark')?.rings[0];
}

export function skateparkLights(city: TerrainCity) {
  if (footprint(city)) return { include: () => false, paths: [], lamps: [], pools };
}

function tracedBowls(ring: P2[]) {
  return bowls.filter(bowl => bowl.rim.every(p => pointInRing(...p, ring)));
}

function trace(ctx: CanvasRenderingContext2D, ring: P2[]) {
  ctx.beginPath();
  ctx.moveTo(...ring[0]);
  for (const p of ring.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
}

export function paintSkatepark(ctx: CanvasRenderingContext2D, city: TerrainCity) {
  const ring = footprint(city);
  if (!ring?.length) return;
  ctx.save();
  trace(ctx, ring);
  ctx.fillStyle = concrete;
  ctx.fill();
  ctx.clip();
  for (const bowl of tracedBowls(ring)) {
    trace(ctx, bowl.rim);
    ctx.fillStyle = '#bcbab1';
    ctx.fill();
    ctx.strokeStyle = coping;
    ctx.lineWidth = .48;
    ctx.stroke();
  }
  ctx.restore();
}

function grade(a: Vertex, b: Vertex, c: Vertex): GroundYield {
  const bx = b[0] - a[0], bz = b[2] - a[2], cx = c[0] - a[0], cz = c[2] - a[2];
  const area = bx * cz - bz * cx;
  return {
    grade: true,
    ring: [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]],
    floor: (x, z) => {
      const dx = x - a[0], dz = z - a[2];
      const u = (dx * cz - dz * cx) / area, v = (bx * dz - bz * dx) / area;
      return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
    },
  };
}

/** Shape the 5 m elevation samples into transitions that remain visible in the existing night map. */
export function skateparkGrades(city: TerrainCity, ground: Ground) {
  const ring = footprint(city);
  if (!ring) return [];
  const cuts: GroundYield[] = [];
  for (const { centre, rim, depth } of tracedBowls(ring)) {
    const levels = rim.map(p => ground(...p));
    if (levels.some(y => y === null)) continue;
    const lip = levels as number[];
    const floor = Math.max(Math.min(...lip) - .65, Math.max(...lip) - depth);
    const level = (scale: number, drop: number): Vertex[] => rim.map(([x, z], i) => [
      centre[0] + (x - centre[0]) * scale,
      lip[i] + (floor - lip[i]) * drop,
      centre[1] + (z - centre[1]) * scale,
    ]);
    const layers = [level(1, 0), level(.79, .72), level(.48, 1)];
    const bed: Vertex = [centre[0], floor, centre[1]];
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      for (let k = 0; k + 1 < layers.length; k++) {
        const outer = layers[k], inner = layers[k + 1];
        cuts.push(grade(outer[i], inner[i], inner[j]), grade(outer[i], inner[j], outer[j]));
      }
      cuts.push(grade(layers[2][i], bed, layers[2][j]));
    }
  }
  return cuts;
}

function drawBank(mesh: Builder, ground: Ground, triangles: TriangleSource, a: P2, b: P2, width: number, height: number) {
  const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = -(b[1] - a[1]) * width / (2 * span), dz = (b[0] - a[0]) * width / (2 * span);
  const ring: P2[] = [[a[0] - dx, a[1] - dz], [a[0] + dx, a[1] + dz], [b[0] + dx, b[1] + dz], [b[0] - dx, b[1] - dz]];
  const levels = ring.map(p => ground(...p));
  if (levels.some(y => y === null)) return;
  const points = ring.map(([x, z], i): Vertex => [x, levels[i]!, z]);
  for (const [indices, opposite] of [[[0, 1, 2], 1], [[0, 2, 3], 2]] as const) {
    const [p, q, r] = indices.map(i => points[i]);
    drapeTriangle(triangles, p, q, r, .04, (...vertices) => {
      const top = vertices.map(([x, y, z, ...weights]) => [x, y + height * weights.reduce((rise, w, i) => rise + (indices[i] >= 2 ? w : 0), 0), z]);
      mesh.tri(top[0], top[1], top[2], concrete);
      // Close only the external edges of the two triangles.
      for (let u = 0; u < 3; u++) {
        const v = (u + 1) % 3;
        const boundary = [0, 1, 2].some(k => k !== opposite &&
          vertices[u][3 + k] < 1e-6 && vertices[v][3 + k] < 1e-6);
        if (boundary) {
          const [x, , z] = vertices[u], [tx, , tz] = vertices[v];
          mesh.quad(top[u], top[v], [tx, ground(tx, tz)! - .02, tz], [x, ground(x, z)! - .02, z], '#aca79a');
        }
      }
    });
  }
}

export function drawSkatepark(mesh: Builder, city: TerrainCity, ground: Ground, triangles: TriangleSource) {
  const ring = footprint(city);
  if (!ring) return;
  drawBank(mesh, ground, triangles, [2895.7, -1207.2], [2897.4, -1204.6], 4.1, .75);
  drawBank(mesh, ground, triangles, [2915, -1213.7], [2917.4, -1212.4], 4.5, .88);
  for (const [x, z] of lamps) {
    if (!pointInRing(x, z, ring)) continue;
    const y = ground(x, z);
    if (y === null) continue;
    mesh.box(.25, 8.5, .25, x, y + 4.25, z, steel);
    mesh.box(1.25, .26, .6, x, y + 8.5, z, '#c6c4b6');
    mesh.box(.9, .08, .48, x, y + 8.36, z, '#fff3de');
  }
}

export function drawNorthParkEntrance(mesh: Builder, ground: Ground) {
  // Keep the bases beyond the mapped footway and cycleway edges at the two entrances.
  for (const [x, z] of [[2451.6, -1900.1], [2454.55, -1899.4], [2457.5, -1899.95], [2393, -1900.5], [2397.8, -1901.35]]) {
    const y = ground(x, z);
    if (y === null) continue;
    mesh.box(.28, .22, .28, x, y + .1, z, '#353737');
    mesh.box(.19, .79, .19, x, y + .56, z, '#292d2c');
    mesh.box(.23, .12, .23, x, y + 1, z, '#404645');
  }
  const x = 2448.6, z = -1897.3, y = ground(x, z);
  if (y === null) return;
  mesh.box(.1, 1.62, .22, x - .53, y + .79, z, steel);
  mesh.box(.1, 1.62, .22, x + .53, y + .79, z, steel);
  mesh.box(1.2, .77, .16, x, y + 1.3, z, '#566750');
  mesh.box(1.09, .12, .18, x, y + 1.5, z, '#c8c7a4');
}
