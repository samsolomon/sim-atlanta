import * as THREE from 'three';
import { PALETTE, surfaces } from '../materials';
import { drapeRing } from '../landscape/primitives';
import { drapeTriangle, type DrapeGround } from '../terrain/drape';
import { Builder, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { localLandmarkShell } from './landmark-shell';

export const ansleyClubhouseId = 'osm:way:269222144';
const origin: P2 = [1453, -5157];
const axis: P2 = [.435, -.9];
const length = Math.hypot(...axis);
const c = axis[0] / length, s = axis[1] / length;
const world = (u: number, v: number): P2 => [origin[0] + c * u - s * v, origin[1] + s * u + c * v];

const siding = surfaces.clapboard();
const stone = surfaces.granite({ course: .42 });
const roof = surfaces.asphaltRoof({ strength: .65 });
// The street-side stone (portico piers, side-entry wing, vestibule and west chimney) is pale
// random-coursed granite with thin light mortar in the contractor's front photograph.
const ashlar = surfaces.graniteAshlar();
const fieldstone = PALETTE.graniteAshlar.grey;
const white = '#e6e2d6', masonry = '#a9a69b', charcoal = '#535557';
const windows = ['#4e5958', '#566464', '#626b64'];

export function createAnsleyClubhouse(buildings: VBuilding[], site: VBuilding, foundation: number | null,
  groundAt: (x: number, z: number) => number | null) {
  const grade = groundAt(...world(12, 28));
  if (foundation === null || grade === null || site.rings.length !== 1) return null;
  const shell = localLandmarkShell(buildings, site, 'Ansley Golf Club clubhouse', origin, axis,
    [[0, 0], [11, 20], [-12, -8]], foundation - grade - .2, grade);
  if (!shell) return null;
  const { body, facade, paint, prism, lights } = shell;
  // The covered valet lane occupies the outer six metres of the mapped entrance wing.
  // The small stone side-entry wing (u -7.1 to -2.1) is drawn on its own below, lower than the
  // clapboard eave, so the clapboard ring closes straight across behind it.
  const ring = shell.ring.map(([u, v]): P2 => u > 5 && u < 19 && v > 22.4 ? [u, 22.4] : [u, v])
    .map(([u, v]): P2 => u > -7.05 && u < -7 && v > 21 && v < 22 ? [-7.05, 14.55] : [u, v])
    .filter(([u, v]) => !(u > -7.05 && u < -2 && v > 14.5 && v < 21.5));
  prism(ring, shell.base, .3, masonry, white, { wall: stone });
  prism(ring, .3, 5.6, white, charcoal, { wall: siding });
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (length < 3) continue;
    // Ring winding faces out from the clapboard. The downhill foundation has a lower level.
    const from = b, to = a;
    if (Math.max(a[1], b[1]) < -10 || Math.max(a[0], b[0]) < -23) {
      facade(from, to, -4.8, -.45, 1, 3.2, .56, .54, windows, .5);
      facade(from, to, .3, 5.55, 2, 2.8, .82, .77, windows, .65);
    } else {
      facade(from, to, .55, 4.9, 1, 3.7, .45, .67, windows, .5);
    }
  }

  const gable = (u0: number, u1: number, back: number, front: number, eave: number, ridge: number) => {
    const mid = (u0 + u1) / 2;
    paint(roof, () => {
      body.quad([u0, eave, back], [u0, eave, front], [mid, ridge, front], [mid, ridge, back], charcoal);
      body.quad([mid, ridge, back], [mid, ridge, front], [u1, eave, front], [u1, eave, back], charcoal);
    });
    paint(siding, () => {
      body.tri([u0, eave, front], [u1, eave, front], [mid, ridge, front], white);
      body.tri([u1, eave, back], [u0, eave, back], [mid, ridge, back], white);
    });
  };
  const hip = (u0: number, u1: number, v0: number, v1: number, eave: number, ridge: number, inset = 5) => paint(roof, () => {
    const v = (v0 + v1) / 2;
    const a = [u0 + inset, ridge, v], b = [u1 - inset, ridge, v];
    body.quad([u0, eave, v0], [u1, eave, v0], b, a, charcoal);
    body.quad([u1, eave, v1], [u0, eave, v1], a, b, charcoal);
    body.tri([u0, eave, v1], [u0, eave, v0], a, charcoal);
    body.tri([u1, eave, v0], [u1, eave, v1], b, charcoal);
  });
  hip(-27, 29.4, -14.4, 11, 5.62, 9.6);
  gable(-24.4, -7.1, 6, 24.4, 5.64, 10.2);
  gable(6.3, 18.15, 12, 29.35, 5.64, 10.75);
  body.box(12, .38, 15.45, 12.2, 5.44, 21.65, white);
  // Lowest drawn ground under a local rectangle, relative to the portico grade.
  const footOf = (u0: number, u1: number, v0: number, v1: number) =>
    Math.min(...[[u0, v0], [u1, v0], [u0, v1], [u1, v1]].map(([u, v]) => groundAt(...world(u, v)) ?? grade)) - grade - .1;
  // Broad stone piers at the outer corners, round white columns between them.
  for (const u of [7.05, 17.4]) {
    const foot = footOf(u - .7, u + .7, 28, 29.4);
    paint(ashlar, () => body.box(1.4, 5.25 - foot, 1.4, u, (5.25 + foot) / 2, 28.7, fieldstone));
  }
  for (const u of [9.6, 14.85]) {
    const foot = footOf(u - .3, u + .3, 28.4, 29);
    body.addGeometry(new THREE.CylinderGeometry(.27, .3, 5.25 - foot, 10).translate(u, (5.25 + foot) / 2, 28.7), white);
  }
  // The vestibule under the portico is stone on all three open sides.
  const vestibule = footOf(6.2, 18.3, 16, 22.5);
  paint(ashlar, () => body.box(12.1, 5.3 - vestibule, 6.55, 12.25, (5.3 + vestibule) / 2, 19.2, fieldstone));
  facade([15.9, 22.52], [8.55, 22.52], .26, 4.6, 1, 2.45, .76, .85, windows, .65);
  // The stone side-entry wing west of the portico, under its own low hip.
  const wing = footOf(-7.15, -2.05, 14.45, 21.45);
  paint(ashlar, () => body.box(5.1, 4.3 - wing, 7, -4.6, (4.3 + wing) / 2, 17.95, fieldstone));
  hip(-7.4, -1.8, 14.2, 21.7, 4.3, 6.1, 2.8);
  facade([-2.6, 21.47], [-6.6, 21.47], .6, 3.6, 1, 2.2, .45, .6, windows, .6);
  // Illustrative night lighting (no night photograph exists): warm lanterns on the portico piers
  // and a lit soffit under the porte-cochere. They share the lamps mesh the windows already use.
  for (const u of [7.05, 17.4]) lights.box(.4, .7, .4, u + (u < 12 ? .85 : -.85), 3.3, 28.7, '#f2d5a5');
  lights.box(9.6, .08, 3.4, 12.2, 5.2, 26.6, '#f2d5a5');
  // The tall stone chimney on the west street gable.
  paint(ashlar, () => body.box(1.25, 8.2, 1.5, -21.05, 5.2, 14.4, fieldstone));

  // Two narrow veranda levels run along the course-facing edge.
  for (const y of [-2.9, .28, 3.35]) {
    body.box(29, .23, 2.8, -11.8, y, -14.55, white);
    if (y < 3) body.box(29, .15, .13, -11.8, y + .92, -15.84, white);
  }
  for (let u = -25.8; u <= 2.6; u += 3.55) {
    body.box(.37, 6.55, .37, u, .15, -15.78, white);
  }
  return shell.finish('#edc99b', .6);
}

/** Offsets a centreline into a closed ribbon ring of the given width. */
function ribbonRing(line: P2[], width: number): P2[] {
  const left: P2[] = [], right: P2[] = [];
  for (const [i, p] of line.entries()) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, h = width / 2;
    left.push([p[0] - dz / l * h, p[1] + dx / l * h]);
    right.push([p[0] + dz / l * h, p[1] - dx / l * h]);
  }
  return [...left, ...right.reverse()];
}

// The valet drive (clubhouse u, v): in from Montgomery Ferry Drive (v ≈ 47.6) along the mapped
// service entrance, under the porte-cochere between the vestibule and the columns, and out along
// the mapped service drive toward Golf Circle. The lawn it encloses with the two streets is the
// planted island of the front photograph.
const DRIVE: P2[] = [[-2.3, 43.9], [-2.1, 35], [-1.6, 29.5], [.2, 26.4], [3.2, 25.4], [7, 25.5], [17.5, 25.5],
  [22, 24.6], [28, 24.2], [34.1, 24.6], [40, 25.1], [46, 25.8]];

/**
 * The pool, the concrete valet drive, its planted bed and the flagpole follow the board beside the
 * clubhouse. They are appended to `b`, the Ansley golf-flag mesh (terrain/golf.ts): vertex
 * colours on that mesh's existing material, so the grounds add no draw call and no program.
 * Returns false when the clubhouse's ground is off the board.
 */
export function ansleyClubGround(ground: DrapeGround, b: Builder) {
  const y = ground(...world(2, -40));
  if (y === null) return false;
  const map = (ring: P2[]) => ring.map(([u, v]) => world(u, v));
  const pool = map([[-8.3, -49.8], [-8.3, -28.3], [14.8, -30], [15.5, -52.2]]);
  const apron = map([[-13.3, -54.5], [-12.8, -24.1], [19.5, -25.1], [20.2, -57.4]]);
  const drawn = ground.triangles;
  const pave = (ring: P2[], color: string, holes: P2[][] = [], lift = .12) => {
    const emit = (a: number[], c: number[], d: number[]) => b.tri(a, c, d, color);
    drapeRing(ring, 2, (x, z) => (ground(x, z) ?? y) + lift, (a, c, d) => {
      // Draped vertices carry three interpolation weights after XYZ; the builder takes XYZ only.
      if (drawn) drapeTriangle(drawn, a, c, d, lift, (p, q, r) => emit(p.slice(0, 3), q.slice(0, 3), r.slice(0, 3)));
      else emit(a, c, d);
    }, holes);
  };
  pave(apron, '#c6bca7', [pool]);
  // Concrete drive, above the mapped asphalt service road (+0.12) and its lines (+0.15).
  pave(map(ribbonRing(DRIVE, 6)), '#cfcac0', [], .17);
  // The side-entry forecourt between the stone wing and the vestibule.
  pave(map([[-2, 19.4], [6.2, 19.4], [6.2, 24], [-2, 24]]), '#cfcac0', [], .17);
  // Low clipped boxwood hedges (about 0.9 m) line the island edge facing the portico, in two
  // rows on a mulched strip, after Sam's photograph.
  const bed: P2[] = [[.8, 31], [3, 29.3], [21, 29.3], [24, 30.8], [24, 32.6], [21, 31.4], [3, 31.4], [.8, 32.8]];
  pave(map(bed), '#4f3d30', [], .16);
  const hedge = (line: P2[], width: number, height: number, color: string) => {
    for (let i = 1; i < line.length; i++) {
      const [a, c] = [line[i - 1], line[i]];
      const du = c[0] - a[0], dv = c[1] - a[1], l = Math.hypot(du, dv), nu = -dv / l * width / 2, nv = du / l * width / 2;
      const corner = (p: P2, side: number, up: number) => {
        const [x, z] = world(p[0] + nu * side, p[1] + nv * side);
        return [x, (ground(x, z) ?? y) + .1 + up, z];
      };
      const [a0, a1, c0, c1] = [corner(a, -1, 0), corner(a, 1, 0), corner(c, -1, 0), corner(c, 1, 0)];
      const [A0, A1, C0, C1] = [corner(a, -1, height), corner(a, 1, height), corner(c, -1, height), corner(c, 1, height)];
      b.quad(A0, A1, C1, C0, color);
      b.quad(a0, c0, C0, A0, color);
      b.quad(c1, a1, A1, C1, color);
      b.quad(a1, a0, A0, A1, color);
      b.quad(c0, c1, C1, C0, color);
    }
  };
  hedge([[1.4, 31.5], [3.3, 30.1], [20.7, 30.1], [23.4, 31.5]], .8, .9, '#2f4a2c');
  hedge([[3.6, 31.2], [20.4, 31.2]], .7, .75, '#36522f');
  // Two blue spruces in the bed, flanking the portico, and the flagpole on its low round stone
  // base at the west corner of the entry drive.
  const at = (u: number, v: number) => { const [x, z] = world(u, v); return [x, ground(x, z) ?? y, z] as const; };
  for (const [u, v, h] of [[2.6, 30.3, 5.4], [21.8, 30.6, 6.2]]) {
    const [x, g, z] = at(u, v);
    b.addGeometry(new THREE.ConeGeometry(1.25, h, 7).translate(x, g + .4 + h / 2, z), '#6e8781');
    b.addGeometry(new THREE.CylinderGeometry(.12, .15, .6, 5).translate(x, g + .3, z), '#5d4636');
  }
  const [fx, fg, fz] = at(-8, 31.5);
  b.addGeometry(new THREE.CylinderGeometry(1.15, 1.25, .55, 14).translate(fx, fg + .2, fz), '#aeaca6');
  b.addGeometry(new THREE.CylinderGeometry(.05, .08, 10, 6).translate(fx, fg + .45 + 5, fz), '#ecebe6');
  // A generic striped flag, 1.8 × 1.2 m, flying downwind (east) from the truck.
  const fly = (y0: number, y1: number, x0: number, x1: number, color: string, dz = 0) => {
    const top = fg + 10.45;
    const z = fz + dz;
    b.quad([fx + x0, top - y0, z], [fx + x1, top - y0, z], [fx + x1, top - y1, z], [fx + x0, top - y1, z], color);
  };
  for (let i = 0; i < 5; i++) fly(.1 + i * .24, .34 + i * .24, .06, 1.86, i % 2 ? '#efece4' : '#b8333a');
  fly(.1, .7, .06, .8, '#2d3b6c', .01);
  const top = Math.max(...pool.map(([x, z]) => ground(x, z) ?? y)) + .13;
  const [a, c, d, e] = pool;
  const vertex = ([x, z]: P2) => [x, top, z];
  b.quad(vertex(a), vertex(c), vertex(d), vertex(e), '#509797');
  for (const [i, a] of pool.entries()) {
    const next = pool[(i + 1) % pool.length];
    const bed = ([x, z]: P2) => [x, ground(x, z) ?? y, z];
    b.quad(vertex(a), vertex(next), bed(next), bed(a), '#b9b39e');
  }
  return true;
}
