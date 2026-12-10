import { panelFence, parkedYard, yardBumpers, entranceRoof, lightMast, yardBuildings, type YardTrack } from "./yard-kit";
import { apron, mastBases, siding, southFence, stacks } from "./fixtures/hulsey-stock";
import { drawHulseyWall } from './hulsey-wall';
import fixture from './fixtures/hulsey-rail.json';
import { Line, pointInRing, rng, type Builder, type P2 } from '../vignette/geom';
import { cuttingYields } from '../terrain/cutting';
import type { GroundYield } from '../terrain/surface';
import { pierObstacles } from '../terrain/pier-clearance';
import type { VRoad } from '../vignette/world';
import { drawRaisedTrackBed } from '../terrain/track-bed';
import type { RowRailRun } from '../model/types';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { MARTA_TRACK_OFFSET } from '../vignette/world';
import { hulseyDeckDepth, hulseyDeckHalf, hulseyGuidewayJoin, hulseyGuidewayPoint } from './hulsey-guideway-join';
import { hulseyMiddleDeckJoin } from './hulsey-track-joins';
import type { TrackJoin, TrackJoins } from '../terrain/track-join';

// One clipped run per physical OSM track. Same shape as terrainTransport.rail;
// the fixture supplies the runs until the row bake can publish them.
type Row = keyof typeof fixture;
const runs = fixture as Record<Row, (TransportRun & { id: string })[]>;
export function hulseyRow({ bounds }: TerrainCity): Row | undefined {
  if (bounds.minX !== 1800 || bounds.maxX !== 3500) return;
  if (bounds.minZ === -520 && bounds.maxZ === 280) return 'east-s9';
  if (bounds.minZ === 280 && bounds.maxZ === 1100) return 'east-s10';
}

const yardServiceWays = [
  ['osm:way:871673946', [2214.29, 242.03], [3477.03, -179.79]],
  ['osm:way:871673953', [3477.03, -179.79], [2001.65, 280]],
  ['osm:way:871673953', [2001.65, 280], [1870.16, 337.67]],
  ['osm:way:871673964', [3453.08, -210.46], [2265.02, 237.08]],
  ['osm:way:871673965', [3461.82, -199.26], [2303.33, 233.73]],
  // Surface approaches to the old entrance booths. The five covered ways
  // between the approaches already stay out of the ground paint.
  ['osm:way:871673947', [2214.14, 247.97], [2302.99, 242.89]],
  ['osm:way:871673948', [2213.99, 254.21], [2288.68, 249.48]],
  ['osm:way:871673949', [2142.46, 241.9], [2188.76, 259.5]],
  ['osm:way:871673950', [2142.46, 241.9], [2188.61, 265.17]],
  ['osm:way:871673951', [2142.46, 241.9], [2249.41, 266.58]],
  ['osm:way:871673952', [2142.46, 241.9], [2302.99, 242.89]],
  ['osm:way:871676361', [2142.46, 241.9], [2189.21, 241.45]],
  ['osm:way:871676362', [2142.46, 241.9], [2189.06, 247.58]],
  ['osm:way:871676363', [2142.46, 241.9], [2188.9, 253.69]],
  ['osm:way:871676364', [2213.84, 259.95], [2274.83, 255.52]],
  ['osm:way:871676365', [2213.7, 265.75], [2262.21, 261.01]],
] as const;

export function hulseyServiceWay(road: Pick<VRoad, 'cls' | 'id' | 'pts'>) {
  if (road.cls !== 'service' || road.pts.length < 2) return false;
  // Old context packs omit IDs. Match both endpoints in those packs, since
  // unrelated driveways touch the same road junctions.
  const [start, end] = [road.pts[0], road.pts.at(-1)!];
  const same = (a: P2, b: readonly [number, number]) => a[0] === b[0] && a[1] === b[1];
  return yardServiceWays.some(([id, a, b]) => road.id ? road.id === id
    : (same(start, a) && same(end, b)) || (same(start, b) && same(end, a)));
}

// Estimated worn formation from the Feb 2026 aerial. Broad mottled aggregate in
// the loading area and finer scrub at the edges, all on the existing ground map.
const formation: P2[] = [
  [2136, 241], [2180, 238], [2270, 215], [2415, 152], [2556, 108], [2745, 57], [2990, 6],
  [3190, -57], [3330, -133], [3487, -233], [3508, -206], [3445, -123],
  [3340, -42], [3225, 43], [3148, 99], [3000, 100], [2860, 120], [2710, 145],
  [2625, 166], [2520, 194], [2360, 225], [2263, 264], [2248, 272], [2185, 270],
];

export function paintHulseyFormation(ctx: CanvasRenderingContext2D) {
  const random = rng(907);
  ctx.save();
  ctx.beginPath();
  formation.forEach(([x, z], i) => i ? ctx.lineTo(x, z) : ctx.moveTo(x, z));
  ctx.closePath();
  ctx.strokeStyle = '#aea48b';
  ctx.lineJoin = 'round';
  for (const width of [10, 6, 3]) {
    ctx.globalAlpha = .22;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.clip();
  ctx.globalAlpha = .62;
  ctx.fillStyle = '#b6ab96';
  ctx.fillRect(2125, -240, 1395, 520);
  const colours = ['#a39b82', '#8b8b69', '#bfb49d', '#c5bcaa'];
  for (let i = 0; i < 3600; i++) {
    const x = 2125 + 1395 * random(), z = -240 + 520 * random();
    const r = .4 + 5 * random();
    ctx.globalAlpha = .16 + .16 * random();
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.ellipse(x, z, r * 2.1, r, -.25, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}

export function apronAccess(road: Pick<VRoad, 'cls' | 'pts'>) {
  return road.cls === 'service' && road.pts.length > 1 && road.pts.every(([x,z]) => pointInRing(x,z,apron));
}

// Pale jointed slabs between the ballast shoulders. Paint precedes the track pass.
export function paintYardApron(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.beginPath();
  apron.forEach(([x,z], i) => i ? ctx.lineTo(x,z) : ctx.moveTo(x,z));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "#c9c5b6";
  ctx.fillRect(2170,-240,1350,525);
  ctx.rotate(-.29);
  const random = rng(182);
  for (let x = 1920; x < 3600; x += 18) {
    for (let z = 570; z < 1260; z += 9) {
      ctx.fillStyle = random() < .5 ? "#b4b1a6" : "#e0dbca";
      ctx.globalAlpha = .07 + .18 * random();
      ctx.fillRect(x,z,17.8,8.8);
      ctx.fillStyle = "#7e7a6d";
      ctx.fillRect(x,z,.18,9);
    }
  }
  ctx.restore();
}

const hulseyFixture = { strings: [siding], stacks };

function spurLine(way: string) {
  const track = runs['east-s9'].find(r => r.id === way && r.kind === 'ground' && r.sub === 'spur');
  return track && new Line(track.pts);
}

export function hulseyStock(ground: (x: number, z: number) => number | null, high: boolean,
  tracks: ReadonlyMap<string, readonly YardTrack[]> | undefined) {
  return parkedYard(hulseyFixture, way => tracks?.get(way)?.find(run => run.line.length >= siding.end), ground, high);
}

export function drawHulseyFurniture(b: Builder, ground: (x: number, z: number) => number | null, high: boolean) {
  yardBumpers(b, hulseyFixture, spurLine, ground, high);
  entranceRoof(b, [2201.5,253.5], 25.1, 30.3, ground, high);
  drawHulseyWall(b, ground, high);
  if (high) {
    for (const pts of southFence) panelFence(b, pts, ground);
    for (const at of mastBases) lightMast(b, at, 17, ground);
  }
}

export function hulseyGroundTracks(row: Row): Pick<RowRailRun, 'id' | 'pts'>[] {
  return runs[row].filter(run => run.kind === 'ground') as Pick<RowRailRun, 'id' | 'pts'>[];
}

// NAVD88 metres. West end follows the measured King Memorial deck; the gradual
// descent through Krog to the mapped end of the viaduct is schematic.
const profile: P2[] = [[2150, 322.12], [2550, 320.45], [2830, 319.15], [2950, 317.95], [3016.3, 316.8], [3017.42, 316.45]];
const deckProfiles: Record<'joined' | 'source', P2[]> = {
  joined: [[hulseyGuidewayJoin.at[0], hulseyGuidewayJoin.bed], [1800, 322.42], ...profile],
  source: [[1785, 322.20], [1800, 322.42], ...profile],
};

export function* hulseyGuidewaySections(row: Row, zero: number,
  ground: (x: number, z: number) => number | null, rowSeams = true) {
  for (const run of runs[row]) {
    if (run.kind !== 'bridge') continue;
    const eastbound = run.pts[0][0] < run.pts.at(-1)![0];
    // Match each half of King Memorial's full-width terminal section. Fade back to
    // the mapped track axes at the next vertex.
    const king: TrackJoin | undefined = rowSeams && row === 'east-s10' ? {
      ...hulseyGuidewayJoin,
      at: hulseyGuidewayPoint(eastbound ? MARTA_TRACK_OFFSET : -MARTA_TRACK_OFFSET),
      bed: hulseyGuidewayJoin.bed - zero,
      slab: { left: MARTA_TRACK_OFFSET, right: hulseyDeckHalf - MARTA_TRACK_OFFSET, depth: hulseyDeckDepth },
    } : undefined;
    const pts: P2[] = king ? eastbound ? [king.at, ...run.pts] : [...run.pts, king.at]
      : row === 'east-s9' ? run.pts : eastbound ? [[1785, 325.25], ...run.pts] : [...run.pts, [1785, 320.93]];
    const line = new Line(pts);
    const [endX, endZ, endHeight] = eastbound ? [3017.42, -42.07, 316.45] : [3016.3, -46.28, 316.8];
    const endGround = ground(endX, endZ);
    const deckProfile = rowSeams ? deckProfiles.joined : deckProfiles.source;
    function height(x: number) {
      let i = 1;
      while (i < deckProfile.length - 1 && x > deckProfile[i][0]) i++;
      const [a, y0] = deckProfile[i - 1], [b, y1] = deckProfile[i];
      const deck = y0 + (y1 - y0) * (x - a) / (b - a) - zero;
      if (x < 2940 || endGround === null) return deck;
      const t = Math.min(1, (x - 2940) / (endX - 2940));
      return deck + t * t * (endGround + .03 - endHeight + zero);
    }
    const endpoint = (point: P2) => point === king?.at ? king
      : point[1] === 280 ? hulseyMiddleDeckJoin(run.id, height(point[0])) : undefined;
    const joins: TrackJoins | undefined = rowSeams ? [endpoint(pts[0]), endpoint(pts.at(-1)!)] : undefined;
    yield { line, height, joins };
  }
}

export function drawHulseyGuideway(builder: Builder, row: Row, city: Pick<TerrainCity, 'bounds' | 'roads'>,
  zero: number, ground: (x: number, z: number) => number | null, detailed: boolean, rowSeams = true): GroundYield[] {
  const cuts: GroundYield[] = [];
  const clear = pierObstacles(city.roads, (x) => Math.abs(x - 2566) < 17,
    runs[row].filter(run => run.cls === 'standard_gauge'));
  for (const { line, height, joins } of hulseyGuidewaySections(row, zero, ground, rowSeams)) {
    const bed = drawRaisedTrackBed(builder, line, height, detailed, joins);
    // Let the abutment formation yield to the last deck panels where a
    // terrain triangle crosses their bed, as on downtown's ballast cuts.
    if (row === 'east-s9') {
      const approach = bed.filter(quad => quad.some(p => p[0] > 2985));
      if (approach.length) cuts.push(...cuttingYields([approach], ground, city.bounds));
    }
    // Estimate supports from the deck rhythm visible in the aerial. Keep both
    // Krog mouths and every mapped street clear of new columns.
    for (let s = 13; s < line.length; s += 27) {
      const { x, z } = line.at(s);
      if (!clear(x, z, 1, 0, .65, .625)) continue;
      const y = ground(x, z), base = height(x) - 1.03;
      if (y === null || base - y < .4) continue;
      builder.box(1.25, base - y + .15, 1.3, x, (base + y - .15) / 2, z, '#9a9991');
    }
  }
  return cuts;
}

export function hulseyBuilding(id: string | undefined) {
  if (id === 'osm:way:270491241') return yardBuildings.office;
  if (id === 'osm:way:871673955') return yardBuildings.shed;
}
