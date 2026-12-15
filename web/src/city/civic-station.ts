import { DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { facadeGlow, patchFacades } from '../materials/facade';
import { PALETTE } from '../materials/library';
import { PAL } from '../vignette/world';
import { Builder } from '../vignette/geom';
import { civicAxis } from './civic-center';

// Estimated from 2018 3DEP roof returns and the freeway and entrance photographs
// linked in docs/handoffs/civic-center-station.md. The two halls are staggered
// along the diagonal cut. Dimensions in metres from the track axis, NAVD88.
const bend = -1401.1;
const halls = [
  { side: -1, start: -1446, end: -1346, outer: 21 },
  { side: 1, start: -1430, end: -1338, outer: 20 },
];
const concrete = PALETTE.concrete.light, slab = PALETTE.concrete.board;
const edge = PALETTE.precast.light, steel = '#47545a', reveal = '#343e42';

// Even the concourse follows West Peachtree's grade. Use the transport
// batch's vertex colours and model the panel reveals in relief.
function wing(mesh: Builder, zero: number, side: number) {
  const point = (u: number, y: number, z: number) => [civicAxis(z) + side * u, y - zero, z];
  type Offset = number | ((z: number) => number);
  function block(a: Offset, b: Offset, lo: number, hi: number, from: number, to: number,
    colour: string, sloped = false, lightTop?: (first: number) => void) {
    const section = (z: number) => {
      // 308 on this local section is a 15 cm kerb over the drawn tread
      // (307.65 + .12 at the bend), following each leg's measured slope.
      const rise = sloped ? -.08 + .52 * (z - bend) / (z < bend ? 63.32 : 67.94) : 0;
      const inner = typeof a === 'number' ? a : a(z);
      const outer = typeof b === 'number' ? b : b(z);
      return [point(inner, lo + rise, z), point(outer, lo + rise, z), point(outer, hi + rise, z), point(inner, hi + rise, z)];
    };
    const p = section(from), q = section(to);
    mesh.quad(p[0], p[1], p[2], p[3], colour);
    mesh.quad(q[3], q[2], q[1], q[0], colour);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const first = mesh.vertices;
      mesh.quad(p[i], q[i], q[j], p[j], colour);
      if (i === 2) lightTop?.(first);
    }
  }
  return { point, block };
}

function vault(mesh: Builder, zero: number, side: number, from: number, to: number) {
  const { point } = wing(mesh, zero, side);
  const pane = (i: number, z: number, lift = 0) => {
    const angle = Math.PI * i / 8;
    return point(14 + (3.55 + lift) * Math.cos(angle), 312 + (2.35 + lift) * Math.sin(angle), z);
  };
  for (let i = 0; i < 8; i++) {
    const strip = (a: number, b: number, y: number, colour: string) =>
      mesh.quad(pane(i, a, y), pane(i + 1, a, y), pane(i + 1, b, y), pane(i, b, y), colour);
    strip(from, to, 0, i < 4 ? PALETTE.glass.blueGreen : PALETTE.glass.blue);
    for (let z = from; z < to; z += 2) strip(z, z + .14, .055, steel);
    for (const z of [from, to]) mesh.tri(pane(i, z), pane(i + 1, z), point(14, 312, z), steel);
    mesh.quad(pane(i, from, .075), pane(i, to, .075), pane(i + .09, to, .075), pane(i + .09, from, .075), edge);
  }
  // Triangulated curb visible above the fascia from West Peachtree.
  for (let z = from; z < to; z += 2) {
    const a = pane(8, z, .09), b = pane(7, z + 1, .1), c = pane(8, z + 2, .09);
    const lower = ([x, y, v]: number[]) => [x, y - .13, v];
    mesh.quad(a, b, lower(b), lower(a), edge);
    mesh.quad(b, c, lower(c), lower(b), edge);
  }
}

// Square shafts like Hulsey Yard's, splayed in plan along the freeway banks.
// Coordinates are estimated. Check every foot against the rendered lanes.
export const civicPiers = [
  [366, -1445], [379, -1444], [395, -1428],
  [361, -1418], [379, -1406], [395, -1395],
  [361, -1365], [379, -1354], [395, -1344],
];

export function civicStation(mesh: Builder, zero: number, ground: (x: number, z: number) => number | null) {
  for (const [x, z] of civicPiers) {
    const heights = [-.8, .8].flatMap(dx => [-.8, .8].map(dz => ground(x + dx, z + dz))).filter(y => y !== null);
    const top = 301.4 - zero, foot = Math.min(...heights) - .5;
    if (foot < top) mesh.box(1.6, top - foot, 1.6, x, (foot + top) / 2, z, '#9c978d');
  }
  for (const { side, start, end, outer } of halls) {
    const { block } = wing(mesh, zero, side);
    // Estimated 301 m bed. Keep the edge clear of the 3.2 m cars on 4.2 m centres.
    block(3.98, 8, 300.32, 302.54, -1462, -1335, slab);
    block(3.98, 4.45, 302.54, 302.59, -1462, -1335, '#e2b654');
    for (const u of [9, 14, outer - 1]) {
      block(u - .34, u + .34, 300.38, 301.33, start, end, '#837e75');
      block(u - .67, u + .67, 300.3, 300.61, start, end, slab);
    }
    for (let z = start + 2; z < end; z += 8) block(7, outer, 300.55, 301.4, z, z + .65, slab);
    // West Peachtree bends west of the rail axis. Follow both legs of its
    // 9 m carriageway to the kerb, including the intermediate vertex.
    const curb = (z: number) => {
      const street = 379.72 - (z - bend) * (z < bend ? 1.23 / 63.32 : .52 / 67.94);
      return 4.5 + side * (street - civicAxis(z));
    };
    // A low protective wall on the walk, set back from the kerb. The
    // entrances face the clear walk between this wall and the colonnade.
    for (const [a, b] of [[-1464.42, bend], [bend, -1333.16]]) {
      block(z => curb(z) + .12, z => curb(z) + .5, 307.98, 308.45, a, b, PAL.concrete, true);
    }
    // Return the platform parapets into the portal cheeks.
    for (const z of [-1462, -1335.5]) block(4.12, 8, 302.5, 303.75, z, z + .5, concrete);
    for (const [a, b] of [[-1464.42, start], [end, -1333.16]]) {
      block(7.6, 8, 302.5, 303.75, Math.max(a, -1462), Math.min(b, -1335), concrete);
      block(curb, 8, 307, 308, a, b, slab, true);
      block(7.6, 8, 307.9, 308.95, a, b, concrete, true);
      for (let z = Math.max(a, -1462) + 2; z < Math.min(b, -1335); z += 8) block(7.35, 7.95, 302.5, 307.4, z, z + .55, slab);
    }

    // Two deeply recessed ribbons. Leave real openings between the mullions.
    block(curb, 8, 306.76, 308, start, bend, slab, true);
    block(curb, 8, 306.76, 308, bend, end, slab, true);
    block(outer - .64, outer, 302.54, 303.47, start, end, concrete);
    // Keep a continuous level spandrel in front of the sloping concourse.
    block(outer - .8, outer, 305.85, 308.65, start, end, concrete);
    block(outer - .9, outer, 310.67, 312.28, start, end, concrete);
    block(outer - .98, outer + .15, 312.18, 312.4, start, end, edge);
    block(8.4, outer - .45, 311.48, 312.04, start, end, slab);
    block(8.2, 8.55, 311.18, 312.32, start, end, concrete);
    for (let u = 8.66; u < 9.65; u += .18) block(u, u + .07, 311.43, 311.5, start, end, steel);
    for (const z of [start, end - .6]) {
      block(8, outer, 302.52, 312.25, z, z + .6, concrete);
      block(9, outer - 1, 308.8, 310.65, z - .03, z + .63, reveal);
    }
    // The face is one straight chord. Its joints must follow the same
    // chord, or the bend in the rail axis buries some and lifts others.
    const joint = (v: number) => outer + side * (civicAxis(start) +
      (civicAxis(end) - civicAxis(start)) * (v - start) / (end - start) - civicAxis(v));
    for (let z = start + 2; z < end; z += 2) {
      block(outer - .78, outer - .56, 303.44, 311, z, z + .12, steel);
      if ((z - start) % 8 !== 0) continue;
      block(outer - 1.65, outer - .86, 302.51, 311.65, z, z + .7, slab);
      block(8.75, 9.38, 302.51, 311.65, z, z + .62, concrete);
      block(v => joint(v) - .04, v => joint(v) + .04, 305.91, 308.59, z, z + .065, '#827d75');
      block(8.45, 9.7, 311.14, 311.55, z, z + .34, edge);
    }
    // Stair enclosures and recessed entrance portals under the street canopy.
    for (const z of [start + 12, end - 20]) {
      block(10, 15, 302.51, 311.6, z, z + 8, slab);
      block(9.42, 9.7, 308, 311, z, z + 8, reveal, true);
      for (let i = 0; i <= 8; i += 2) block(9.2, 9.45, 308, 311.3, z + i, z + i + .16, edge, true);
      block(8.7, 9.46, 310.72, 311.02, z, z + 8, PALETTE.terracotta.red, true);
      block(8.01, 8.33, 310.15, 310.68, z + 2, z + 6, reveal, true);
      for (const at of [z + 2.3, z + 5.6]) block(8.14, 8.22, 309.98, 311.4, at, at + .09, steel);
    }
    vault(mesh, zero, side, start + 14, end - 14);
  }
}

// Estimated warm spill on the floors and inner glass, seen through open
// ribbons. Use the existing facade program on the single station light draw.
export function civicLights(zero: number) {
  const mesh = new Builder(), glow = facadeGlow();
  const radiance: number[] = [];
  function light(first: number, r: number, g: number, b: number) {
    glow.range.value.set([first, mesh.vertices], 2 * glow.count.value++);
    radiance.push(r, g, b);
  }
  const floor = (first: number) => light(first, .20, .13, .055);
  for (const { side, start, end, outer } of halls) {
    const { block } = wing(mesh, zero, side);
    // Only the top faces glow. Keeping these interior floors off the road
    // material also prevents its depth bias pulling their edges through
    // the concrete band at grazing angles.
    block(8, outer, 301.32, 302.54, start, end, slab, false, floor);
    for (const [a, b] of [[start, bend], [bend, end]]) {
      block(8, outer - .35, 306.76, 308, a, b, slab, true, floor);
    }
    const glass = mesh.vertices;
    block(9.65, 10, 307.56, 311.54, start, end, PALETTE.glass.blue);
    light(glass, .16, .094, .038);
  }
  const fixtures = mesh.vertices;
  for (const { side, start, end, outer } of halls) {
    const { block } = wing(mesh, zero, side);
    for (let z = start + 1; z < end - 3; z += 4) {
      block(8.14, 8.53, 310.98, 311.18, z, z + 3.6, '#effaff');
      block(6, 6.33, 306.59, 306.76, z, z + 2.8, '#effaff', true);
      block(outer - 1.25, outer - 1, 305, 305.32, z, z + 3, '#effaff', true);
      block(outer - 1.25, outer - 1, 309.77, 310.09, z, z + 3, '#effaff');
    }
  }
  light(fixtures, .86, .95, 1);
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  patchFacades(material, undefined, { plain: true, glow });
  const lamps = new Mesh(mesh.geometry(), material);
  lamps.castShadow = lamps.receiveShadow = true;
  return {
    lamps,
    setNight(factor: number) {
      for (let i = 0; i < radiance.length; i++) glow.rgb.value[i] = radiance[i] * factor;
    },
  };
}
