import { CylinderGeometry, Matrix4, ShapeUtils, Vector2, Vector3 } from 'three';
import { PALETTE, surfaces } from '../materials';
import type { P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { localLandmarkShell } from './landmark-shell';

export const piedmontDrivingClubId = 'osm:relation:3006786';
const origin: P2 = [1388, -3811];
const axis: P2 = [.84, .55];
const length = Math.hypot(...axis);
const c = axis[0] / length, s = axis[1] / length;
const local = ([x,z]: P2): P2 => [(x-origin[0])*c+(z-origin[1])*s, (z-origin[1])*c-(x-origin[0])*s];
const world = (u: number,v: number): P2 => [origin[0]+u*c-v*s, origin[1]+u*s+v*c];

const cream = '#dcd0aa', white = '#e2ded0', slate = '#575a52', paving = '#aaa593', membrane = '#cfccc2';
const granite = surfaces.graniteAshlar(), fieldstone = PALETTE.graniteAshlar.grey;
const plaster = surfaces.stucco();
const shingles = surfaces.asphaltRoof({ strength: .58 });
const glass = ['#555f5d', '#626862', '#4e5a59'];

/**
 * The roof, one connected surface: each wing is a convex plan piece with an exact hipped roof
 * (every edge an eave, one pitch per piece, capped at the shared ridge height), and the pieces
 * overlap through the wing junctions so the highest surface forms the valleys. Pieces end on an
 * outer wall or inside the wing they run into, and none crosses the open court. Fitted to the
 * mapped walls in clubhouse (u, v); wide masses keep a pale flat top at ridge height, as the
 * aerial shows membrane roofs inside pitched edges.
 */
const RIDGE = 4.9;
const PIECES: P2[][] = [
  [[-14.8,-7],[-14.6,-20],[-10.7,-29.9],[34.9,-29.6],[34.9,-8.15]],
  [[27.9,-45.6],[59.4,-40.8],[57.3,-23.6],[24.9,-27.8]],
  [[20,-28.6],[43.4,-25.4],[45.9,-21.3],[45.6,-11.3],[20,-11]],
  [[19.8,-29.6],[34.9,-29.6],[34.9,8.6],[31.5,9.2],[20.4,10.1]],
  [[-15.3,10.2],[31.5,10.05],[31.7,24.8],[30.4,31.4],[-17.4,31.5]],
  [[19.5,24],[31.7,24.8],[28.9,39.3],[19.4,38.7]],
  [[-44.8,-24.2],[-14.6,-20],[-14.8,-7],[-15.3,10.2],[-17.4,31.5],[-27.6,37.1],[-42.6,36.6],[-49,27.3],[-54.5,16.4]],
  [[-39.6,-23.5],[-36.9,-36.9],[-21.1,-33.6],[-22.1,-19.9]],
  [[-27.6,37.1],[-24.3,42.5],[-37,48.6],[-42.6,36.6]],
  [[-50.4,41.1],[-45.5,38.5],[-43.6,46.9],[-43.8,54.7],[-48,54.5]],
  [[-52.1,53.6],[-39.7,55.9],[-41.8,66.1],[-53.5,63.6]],
  [[-55.4,31.8],[-49,27.3],[-42.6,36.6],[-45.5,38.5],[-50.4,41.1]],
];
type Line = { nx: number; nz: number; c: number }; // inward distance = nx u + nz v + c
function edgeLines(poly: P2[]): Line[] {
  const area = poly.reduce((sum, [x, z], i) => { const [u, v] = poly[(i + 1) % poly.length]; return sum + x * v - z * u; }, 0);
  const sign = area > 0 ? 1 : -1;
  return poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / l * sign, nz = (b[0] - a[0]) / l * sign;
    return { nx, nz, c: -(nx * a[0] + nz * a[1]) };
  });
}
const dist = (l: Line, [u, v]: P2) => l.nx * u + l.nz * v + l.c;
const ROOFS = PIECES.map(poly => {
  const lines = edgeLines(poly);
  // Inradius by sampling; the pitch brings the piece to the shared ridge, within 0.5–0.85.
  const us = poly.map(p => p[0]), vs = poly.map(p => p[1]);
  let r = 0;
  for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) {
    const p: P2 = [Math.min(...us) + (Math.max(...us) - Math.min(...us)) * i / 30, Math.min(...vs) + (Math.max(...vs) - Math.min(...vs)) * j / 30];
    r = Math.max(r, Math.min(...lines.map(l => dist(l, p))));
  }
  return { poly, lines, pitch: Math.min(.85, Math.max(.5, RIDGE / Math.max(r, .1))) };
});
/** Roof height above the eave at a plan point, or null off the roof. */
export function drivingClubRoofAt(p: P2) {
  let best: number | null = null;
  for (const { lines, pitch } of ROOFS) {
    const d = Math.min(...lines.map(l => dist(l, p)));
    if (d >= 0) best = Math.max(best ?? 0, Math.min(RIDGE, pitch * d));
  }
  return best;
}
/** Clips a convex polygon to f(p) <= 0 for a linear f. */
function clip(poly: P2[], f: (p: P2) => number): P2[] {
  const out: P2[] = [];
  for (const [i, a] of poly.entries()) {
    const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
/** Each piece's roof faces in plan: one per eave (where its plane is lowest) plus the flat cap. */
export function drivingClubRoofFaces() {
  const faces: { ring: P2[]; y: (p: P2) => number; cap: boolean }[] = [];
  for (const { poly, lines, pitch } of ROOFS) {
    for (const [i, li] of lines.entries()) {
      let ring = poly;
      for (const [j, lj] of lines.entries()) if (j !== i) ring = clip(ring, p => dist(li, p) - dist(lj, p));
      ring = clip(ring, p => pitch * dist(li, p) - RIDGE);
      if (ring.length >= 3) faces.push({ ring, y: p => pitch * dist(li, p), cap: false });
    }
    let cap = poly;
    for (const l of lines) cap = clip(cap, p => RIDGE - pitch * dist(l, p));
    if (cap.length >= 3) faces.push({ ring: cap, y: () => RIDGE, cap: true });
  }
  return faces;
}

function ccw(ring: P2[]) {
  const area = ring.reduce((sum, [x,z], i) => {
    const [u,v] = ring[(i+1)%ring.length];
    return sum+x*v-z*u;
  }, 0);
  return area < 0 ? ring.slice().reverse() : ring;
}

export function createPiedmontDrivingClub(buildings: VBuilding[], site: VBuilding, foundation: number | null,
  groundAt: (x: number, z: number) => number | null) {
  const entry = groundAt(1318,-3784);
  if (entry === null || foundation === null || site.rings.length !== 2) return null;
  const shell = localLandmarkShell(buildings, site, 'Piedmont Driving Club clubhouse',
    origin, axis, [[-38, 30],[0,22]], foundation - entry - .25, entry);
  if (!shell) return null;
  const { body, facade, lights, paint, prism } = shell;
  const outer = ccw(shell.ring);
  const court = ccw(site.rings[1].map(local)).reverse();
  const eave = 6.85;

  // Both rings contribute walls. The shared cover is triangulated around the open court.
  for (const ring of [outer, court]) for (const [i,a] of ring.entries()) {
    const b = ring[(i+1)%ring.length];
    const surface = (low: number, high: number, colour: string) =>
      body.quad([a[0],low,a[1]],[a[0],high,a[1]],[b[0],high,b[1]],[b[0],low,b[1]],colour);
    paint(granite, () => surface(shell.base,.3,fieldstone));
    paint(plaster, () => surface(.3,eave-.36,cream));
    surface(eave-.36,eave,white);
    const metres = Math.hypot(a[0]-b[0],a[1]-b[1]);
    if (metres < 3) continue;
    if (ring === court && metres > 28)
      facade(a,b,.65,5.95,1,3.3,.74,.9,glass,.55);
    else
      facade(a,b,.7,eave-.45,2,3.1,.43,.69,glass,.45);
  }
  // A low flat cover under the pitched roofs closes the few slivers no wing piece reaches.
  const points = [...outer,...court];
  const vertices = (ring: P2[]) => ring.map(([u,v]) => new Vector2(u,v));
  for (const [a,b,c] of ShapeUtils.triangulateShape(vertices(outer),[vertices(court)])) {
    const roofPoint = (i: number) => [points[i][0],eave-.08,points[i][1]];
    body.tri(roofPoint(a),roofPoint(c),roofPoint(b),slate);
  }
  for (const face of drivingClubRoofFaces()) {
    const draw = () => {
      const at = (p: P2) => [p[0], eave + face.y(p), p[1]];
      for (let i = 1; i < face.ring.length - 1; i++) {
        const [a, b, c] = [at(face.ring[0]), at(face.ring[i]), at(face.ring[i + 1])];
        // Face up: three.js takes the normal as (c - b) x (a - b).
        const ny = (c[2] - b[2]) * (a[0] - b[0]) - (c[0] - b[0]) * (a[2] - b[2]);
        const colour = face.cap ? membrane : slate;
        if (ny >= 0) body.tri(a, b, c, colour); else body.tri(a, c, b, colour);
      }
    };
    if (face.cap) draw(); else paint(shingles, draw);
  }

  // Chimneys rise through the slopes from below the roofline. The 1938 street photograph shows
  // stone stacks on the historic west range and the street wing; each stands well inboard.
  const roofAt = (p: P2) => drivingClubRoofAt(p) ?? 0;
  for (const [u, v, w, d] of [[-49.2, 59.6, 1.1, 1.6], [-38.5, -12, 1.2, 1.9], [-41.5, 18, 1.2, 1.9], [-31, -27.5, 1.1, 1.6]]) {
    const base = eave + roofAt([u, v]) - 1;
    const top = eave + Math.max(roofAt([u - w, v - d]), roofAt([u + w, v + d]), roofAt([u, v])) + 1.6;
    paint(granite, () => body.box(w, top - base, d, u, (top + base) / 2, v, fieldstone));
    body.box(w + .2, .18, d + .2, u, top + .09, v, '#8f8d88');
  }

  // The rounded south projection and the compact stone street wing are distinct
  // from the long roofs. The arrival lane follows the southwest mapped notch.
  const rotunda = shell.ring.slice(12,27);
  prism(rotunda,eave,eave+.55,white,'#c9c7bc',{ wall:plaster });
  // The round pavilion takes a low faceted dome over its parapet.
  const arc = rotunda.slice(1, -1);
  const centre: P2 = [arc.reduce((t,p) => t+p[0],0)/arc.length, arc.reduce((t,p) => t+p[1],0)/arc.length];
  const tiers = [[1,0],[.8,1.35],[.48,2.45],[0,2.9]];
  paint(shingles, () => {
    for (let k = 1; k < tiers.length; k++) for (const [i,p] of rotunda.entries()) {
      const q = rotunda[(i+1)%rotunda.length];
      const at = (r: P2, [f,h]: number[]) => [centre[0]+(r[0]-centre[0])*f, eave+.55+h, centre[1]+(r[1]-centre[1])*f];
      const [a,b,c,d] = [at(p,tiers[k-1]),at(q,tiers[k-1]),at(q,tiers[k]),at(p,tiers[k])];
      const ny = (c[2]-b[2])*(a[0]-b[0])-(c[0]-b[0])*(a[2]-b[2]);
      if (ny >= 0) { body.tri(a,b,c,slate); if (k < tiers.length-1) body.tri(a,c,d,slate); }
      else { body.tri(a,c,b,slate); if (k < tiers.length-1) body.tri(a,d,c,slate); }
    }
  });

  // A small portico square to the street wing's south wall: a short gable hood with a white
  // fascia and pediment on two Tuscan columns, over a granite landing at the door.
  const wallA: P2 = [-53.5,63.6], wallB: P2 = [-41.8,66.1];
  const run = Math.hypot(wallB[0]-wallA[0], wallB[1]-wallA[1]);
  const t: P2 = [(wallB[0]-wallA[0])/run, (wallB[1]-wallA[1])/run], out: P2 = [-t[1], t[0]];
  const door: P2 = [wallA[0]+t[0]*run*.6, wallA[1]+t[1]*run*.6];
  const frame = new Matrix4().makeRotationY(-Math.asin(t[1])).setPosition(door[0], 0, door[1]);
  const at = (a: number, y: number, n: number) => { const p = new Vector3(a, y, n).applyMatrix4(frame); return [p.x, p.y, p.z]; };
  const footAt = (a: number, n: number) => (groundAt(...world(door[0]+t[0]*a+out[0]*n, door[1]+t[1]*a+out[1]*n)) ?? entry)-entry-.1;
  const landing = Math.min(footAt(-1.7,2.3), footAt(1.7,2.3), footAt(0,0));
  paint(granite, () => {
    body.box(3.6,.42-landing,1.9,0,(.42+landing)/2,.95,fieldstone,frame);
    body.box(3,.24-landing,.45,0,(.24+landing)/2,2.12,fieldstone,frame);
  });
  for (const a of [-1.35,1.35]) {
    body.box(.66,.3,.66,a,.57,1.55,white,frame);
    body.addGeometry(new CylinderGeometry(.24,.29,2.7,10).translate(a,.72+1.35,1.55).applyMatrix4(frame),white);
    body.box(.64,.24,.64,a,3.54,1.55,white,frame);
  }
  const eaveY = 3.66, peak = 4.75;
  body.box(3.5,.36,2.1,0,eaveY+.18,.95,white,frame); // entablature and fascia
  paint(shingles, () => {
    body.quad(at(-1.95,eaveY+.36,2.2),at(0,peak,2.2),at(0,peak,-.1),at(-1.95,eaveY+.36,-.1),slate);
    body.quad(at(1.95,eaveY+.36,-.1),at(0,peak,-.1),at(0,peak,2.2),at(1.95,eaveY+.36,2.2),slate);
  });
  paint(plaster, () => body.tri(at(-1.75,eaveY+.36,2.0),at(1.75,eaveY+.36,2.0),at(0,peak-.12,2.0),white));
  // The entrance door the portico shelters: a pair of dark glazed leaves, over the wall's windows.
  body.quad(at(-.8,.42+.05,.12),at(.8,.42+.05,.12),at(.8,2.9,.12),at(-.8,2.9,.12),'#46504d');
  body.quad(at(-.05,.47,.13),at(.05,.47,.13),at(.05,2.9,.13),at(-.05,2.9,.13),white);
  facade([-41.9,62.8],[-51.5,64.1],1.1,3.8,1,4.1,.43,.65,glass,.5);

  // White courtyard colonnade and the park-facing terrace. Keep the center of
  // the mapped court clear and model only the observed warm terrace luminaires.
  // Seated into the east wall (u 34.9) and kept within the footprint allowance.
  const veranda: P2[] = [[34.6,-10.7],[37.4,-10.7],[37.4,8.1],[34.6,8.1]];
  prism(veranda,1.1,1.35,paving,paving,{ wall:granite });
  prism(veranda,5.05,5.42,white,slate,{ wall:plaster });
  for (const v of [-10.45,-6.35,-2.25,1.85,5.95,7.85]) {
    body.box(.46,3.74,.46,37.1,3.21,v,white);
    lights.box(.38,.3,.42,36.2,5.12,v,'#bcb59c'); // recessed: stays under the slab top (5.42)
  }
  body.box(.12,.11,18.75,37.27,2.22,-1.3,'#4f5147');

  const gallery: P2[] = [[-14.6,8.6],[19.6,8.6],[19.6,10.45],[-14.6,10.45]];
  prism(gallery,4.9,5.32,white,'#c5bd9f',{ wall:plaster });
  for (let u=-14.3;u<20;u+=4.7) {
    const foot = (groundAt(...world(u,8.75)) ?? entry)-entry;
    body.box(.38,4.92-foot,.38,u,(4.92+foot)/2,8.75,white);
  }
  return shell.finish('#efd09f', .6);
}
