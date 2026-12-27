import type { Build } from '../core/slice';
import { formationEnvelope, formationJoin, formationWindows } from './north-formation-ends';
import * as THREE from 'three';
import type { Area } from '../square-board/sections';
import type { TerrainQuality } from '../terrain/surface';
import profiles from './fixtures/north-profile-study.json';
import { Builder, Line } from '../vignette/geom';
import { orientedBox } from './midtown-marta-guideway';
import { nearestOnLine } from './line-distance';

const BED_HALF = 1.6;
const SLEEPER_HALF = 1.28;
const RAIL_HALF_GAUGE = .7175;
const BALLAST = '#898375';
const SLEEPER = '#65594f';
const RAIL = '#c0b7a9';

export const ARMOUR_LEAD_ID = 'osm:way:429222724';
// The archived R16 way from MARTA switch 4283507014 to City's northern edge.
const armourAxis = new Line([[1380.74,-6390.68],[1407.99,-6441.03],[1426.03,-6473.14],[1440.19,-6500]]);

export const extensions = profiles.map(profile => {
  const line = new Line(profile.rows.map(r => [r[1], r[3]]));
  const at = (s: number) => {
    const vertex = line.vertexAt(s);
    const i = Math.min(line.pts.length - 2, Math.floor(vertex));
    return THREE.MathUtils.lerp(profile.rows[i][2], profile.rows[i + 1][2], vertex - i);
  };
  return { line, at, track: profile.track };
});

const nr = extensions.find(profile => profile.track === 'NR')!;
type Height = Area['terrainAt'];

export function armourLead(bare: Height) {
  const mainAt = (s: number) => {
    const { x, z } = armourAxis.at(s);
    return nearestOnLine(nr.line, x, z);
  };
  // Share the switch grade with NR. Fit the rest to the lead's own ground, using
  // a few widely spaced samples so the ballast does not follow each DEM ripple.
  const stations = [45, 65, 85, 105, armourAxis.length];
  const depths = stations.map(s => {
    const { x, z } = armourAxis.at(s);
    const ground = bare(x, z);
    return ground === null ? 0 : ground + .13 - nr.at(mainAt(s).s);
  });
  const at = (s: number) => {
    const main = mainAt(s);
    if (s <= stations[0]) return nr.at(main.s);
    const end = stations.findIndex(knot => knot >= s);
    const i = end < 0 ? stations.length - 2 : end - 1;
    const fraction = THREE.MathUtils.clamp((s - stations[i]) / (stations[i + 1] - stations[i]), 0, 1);
    const blend = THREE.MathUtils.smoothstep(s, stations[0], stations[2]);
    return nr.at(main.s) + blend * THREE.MathUtils.lerp(depths[i], depths[i + 1], fraction);
  };
  const innerEdge = (s: number) => {
    const a = armourAxis.at(s), main = mainAt(s), b = nr.line.at(main.s);
    const alignment = a.nx * b.nx + a.nz * b.nz;
    return (main.d - BED_HALF) / alignment;
  };
  return { line: armourAxis, at, innerEdge };
}

/** Trim the inner ballast and sleepers to the eastern edge of NR until the
 * formation splits. The turnout rails and the common ballast stay on grade. */
function* drawArmourLead(body: Builder, lead: ReturnType<typeof armourLead>, high: boolean) {
  const { line, at, innerEdge } = lead;
  const point = (s: number, offset: number, lift = 0) => {
    const p = line.at(s);
    return [p.x + p.nx * offset, at(s) + lift, p.z + p.nz * offset];
  };
  const step = high ? 1.5 : 3;
  const blade = 1.5;
  const stations = [...new Set([...line.cum, blade,
    ...Array.from({ length: Math.ceil(line.length / step) }, (_, i) => i * step)])].sort((a,b) => a-b);
  const inner = (s: number) => THREE.MathUtils.clamp(innerEdge(s), -BED_HALF, BED_HALF);
  // Each station's inner edge is the next cell's start: solve it once.
  let va = inner(stations[0]), vb = va;
  for (let i = 1; i < stations.length; i++, va = vb) {
    yield 'Armour turnout mesh';
    const a = stations[i - 1], b = stations[i];
    vb = inner(b);
    body.quad(point(a, -BED_HALF), point(b, -BED_HALF), point(b, vb), point(a, va), BALLAST);
    // The common rails at the switch share the first metre. Once the blades
    // separate, both strips follow the mapped lead to the board edge.
    if (a >= blade) for (const offset of [-RAIL_HALF_GAUGE, RAIL_HALF_GAUGE]) {
      body.quad(point(a, offset - .045, .07), point(b, offset - .045, .07),
        point(b, offset + .045, .07), point(a, offset + .045, .07), RAIL);
    }
    if (a > 0 && va > -SLEEPER_HALF) {
      const tip = Math.min(SLEEPER_HALF, va);
      const end = Math.min(b, a + .22);
      body.quad(point(a, -SLEEPER_HALF, .04), point(end, -SLEEPER_HALF, .04),
        point(end, tip, .04), point(a, tip, .04), SLEEPER);
    }
  }
}

/** The inferred North Line extension, cutting its formation under the budget of an area build. */
export function* studyRailsSteps(area: Pick<Area, 'grid' | 'terrainAt' | 'carveSteps'>,
  quality: TerrainQuality): Build<THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>> {
  const body = new Builder();
  for (const { line, at } of extensions) {
    for (let s = 0; s < line.length; s += 1.5) {
      if (s % 24 === 0) yield 'north rail mesh';
      const end = Math.min(s + 1.5, line.length);
      const a = line.at(s), b = line.at(end);
      const edge = (p: typeof a, h: number, offset: number) =>
        [p.x + p.nx * offset, h, p.z + p.nz * offset];
      const h = at(s), k = at(end);
      const quad = [edge(a,h,-BED_HALF),edge(a,h,BED_HALF),edge(b,k,BED_HALF),edge(b,k,-BED_HALF)] as const;
      body.quad(quad[0],quad[3],quad[2],quad[1],BALLAST);
      orientedBox(body,a.x,a.z,a.dx,a.dz,h,h+.04,.11,SLEEPER_HALF,SLEEPER);
      for (const rail of [-RAIL_HALF_GAUGE,RAIL_HALF_GAUGE]) {
        body.quad(edge(a,h+.07,rail-.045),edge(b,k+.07,rail-.045),
          edge(b,k+.07,rail+.045),edge(a,h+.07,rail+.045),RAIL);
      }
    }
  }
  yield 'north rail mesh';
  const { vertical } = area.grid.manifest;
  const lead = armourLead((x,z) => {
    const height = area.grid.sample(x,z);
    return height === null ? null : height - vertical.sceneZeroNavd88M;
  });
  const high = quality === 'high';
  const cuts = [];
  for (const profile of extensions) {
    const windows = yield* formationWindows(profile, area.terrainAt);
    cuts.push(...(yield* formationEnvelope(profile, windows, area.terrainAt, area.grid.manifest, high)));
    yield 'North Line formation ' + profile.track;
  }
  yield* area.carveSteps([
    ...formationJoin(nr, area.grid.manifest),
    ...cuts,
    ...(yield* formationEnvelope(lead, [[0, lead.line.length]], area.terrainAt, area.grid.manifest, high)),
  ]);
  yield 'north rail cut';
  yield* drawArmourLead(body, lead, high);
  yield 'Armour turnout mesh';
  const mesh = new THREE.Mesh(body.geometry(), new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name = 'Inferred North Line extension';
  yield 'north rail buffers';
  return mesh;
}
