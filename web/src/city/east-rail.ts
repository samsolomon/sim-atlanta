/**
 * MARTA east of the downtown board, to King Memorial. City attaches it once the King Memorial area
 * mounts (`?east=king-memorial`); until then nothing here is fetched or built. Sources and status
 * of every height are in docs/king-memorial-corridor.md.
 *
 * Heights:
 * - Measured: the guideway east of the Floyd face. It comes from scene.json's `connector-viaduct`
 *   anchors, which are lidar beds and already run to s 9372 on 155177.
 * - Estimated: the deck under the King Memorial canopy, which the lidar did not see. It is a
 *   separate `roofed` station span, marked schematic, that interpolates between the anchors on
 *   either side.
 * - Measured: the canopy roof (lidar).
 * - Inferred: platforms at car-floor level on the estimated bed.
 * - Illustrative: station columns, stair towers and piers.
 * - Estimated: what is enclosed under the platforms (ENCLOSURES); the rest is an open undercroft.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { RailSpan, SceneManifest } from '../core/scene-data';
import { makeProjector, railBedY } from '../core/scene-data';
import { runSync } from '../core/slice';
import type { RoutesFile } from '../model/types';
import type { GroundGrid } from '../terrain/grid';
import type { TriangleSource } from '../terrain/drape';
import { alignment } from '../vignette/alignment';
import { CAR_FLOOR, CAR_WIDTH } from '../vignette/cq400';
import { Builder, compactAttributes } from '../vignette/geom';
import { MARTA_TRACK_OFFSET } from '../vignette/world';
import { drawBoulevardLights } from './boulevard-underpass';
import { hulseyDeckDepth, hulseyDeckHalf, hulseyGuidewayJoin, hulseyGuidewayPoint } from './hulsey-guideway-join';
import {
  RAISED_TRACK_FINISH, TRACK_GAUGE, TRACK_RAIL_LIFT, TRACK_RAIL_WIDTH,
  TRACK_TIE_HALF, TRACK_TIE_LIFT, TRACK_TIE_PERIOD,
} from '../terrain/track-bed';
import type { Berth } from './trains';

type XZ = [number, number];
export interface CorridorPack {
  station?: { platforms: { osm: string; ring: [number, number][] }[] };
  guideway: { s: number; x: number; z: number; top: number | null; roof: number | null; status: string }[];
  crossings: { s: number; x: number; z: number; kind: string }[];
}

/** Canopy ends: where the measured guideway disappears under the King Memorial roof, on 155177. */
export const CANOPY_ENDS: [XZ, XZ] = [[1388.33, 470.68], [1571.21, 402.34]];
/** Lateral extents, metres right of eastbound travel from the GTFS line (lidar, 155177). */
export const DECK = [-2.6, 6.9] as const;
export const ROOF = [-8.8, 13.0] as const;
/** Platform boarding lips fitted to City's drawn tracks (±MARTA_TRACK_OFFSET), with the
 * level-boarding gap used in the Model Lab. The real track axis is about 1.7 m right of the GTFS
 * line; City draws on the line, as at Georgia State. */
const LIP = MARTA_TRACK_OFFSET + CAR_WIDTH / 2 + 0.075;
/** Platform length along the line (OSM ways 319512574 and 319512585: s 8951–9129 on 155177). */
const PLATFORM_S: [number, number] = [8951, 9129];
/** King Memorial's station envelope, OSM way 270494115 (v7, building=train_station, layer 1). It
 * outlines the whole station, platforms included, and the busway (OSM 287316287) and the kiss-ride
 * drive run through it at street level, so it is not an enclosed volume. See ENCLOSURES. */
export const STATION_BUILDING: readonly [number, number][] = [[-84.3746072, 33.7502219], [-84.374583, 33.7501668], [-84.3749974, 33.7500398], [-84.3749904, 33.7500238], [-84.3759165, 33.74974], [-84.3759214, 33.7497511], [-84.3764924, 33.7495761], [-84.3765155, 33.7496284], [-84.3765321, 33.7496662], [-84.3765508, 33.7497089], [-84.3765708, 33.7497547], [-84.3760022, 33.749929], [-84.3760227, 33.7499758], [-84.3758021, 33.7500434], [-84.3758446, 33.7501402], [-84.3760799, 33.7501021], [-84.3760909, 33.7501628], [-84.3759133, 33.7501899], [-84.3756318, 33.7502331], [-84.3756199, 33.7501779], [-84.3757425, 33.750156], [-84.3756945, 33.7500591], [-84.3750886, 33.7502448], [-84.3750778, 33.7502201], [-84.3747742, 33.7503131], [-84.3746623, 33.7503474]];
/** What is enclosed inside that envelope, from Street View on Decatur St (Nov and Dec 2025), at
 * Borders Dr (Mar 2025) and across the CSX tracks (Mar 2025), the 2017 photosphere under the west
 * end, and Sam's three photos. Everything else under the platforms is an open undercroft on round
 * columns: the busway, the kiss-ride drive and parking. s along 155177, v metres right of eastbound
 * (north is negative). Extents about ±8 m; heights estimated.
 * - lobby: the glazed street-level fare lobby and stair hall behind the Decatur St canopy.
 * - mezzanine: the beige upper mass with ribbon windows, lifted over the open street level and
 *   carrying the platforms. West and east of it the platforms stand on columns over open ground. */
export const ENCLOSURES = {
  lobby: { s: [9010, 9046], v: [-24, -12] },
  mezzanine: { s: [9010, 9094], v: [-13, 14] },
} as const;
const EAST_IDS = ['155177', '155181', '155185', '155188', '155214', '155215', '155216', '155221', '155222', '155223'];

/** Nearest s on a path to a scene point. */
function sOnPath(path: RoutesFile['paths'][number], project: (lon: number, lat: number) => XZ, [x, z]: XZ) {
  let best = { d: Infinity, s: 0 };
  for (let i = 0; i + 1 < path.cum.length; i++) {
    const [ax, az] = project(path.coords[2 * i], path.coords[2 * i + 1]);
    const [bx, bz] = project(path.coords[2 * i + 2], path.coords[2 * i + 3]);
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    if (!l2) continue;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(ax + t * dx - x, az + t * dz - z);
    if (d < best.d) best = { d, s: path.cum[i] + t * (path.cum[i + 1] - path.cum[i]) };
  }
  return best;
}

/** City's downtown board edges (vignette.json) with its east edge pushed past the guideway's end, so
 * `alignment()` here samples the same line City's trains run on. */
const TRAIN_BOUNDS = { minX: -1000, maxX: 2100, minZ: -1300, maxZ: 700 };

/**
 * The frame the guideway (deck, walls, soffit, rails, ties) is drawn on: a point `v` metres right of
 * eastbound travel at path distance `s`, on the line the trains run on. The raw GTFS points zigzag
 * from rounding (about 8 m apart, turning up to 9 degrees, s 8572–8906), and a segment's own heading
 * steps the deck's edges at every bend. The station, roof and piers stay on the raw frame.
 */
export function trainFrame(rf: RoutesFile, manifest: SceneManifest, pid: string) {
  const train = alignment(rf, manifest, TRAIN_BOUNDS, pid);
  const metres = train.line.cum.map(d => train.pathMetresAt(d));
  return (s: number, v: number): [number, number] => {
    let lo = 0, hi = metres.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (metres[mid] <= s) lo = mid; else hi = mid;
    }
    const t = Math.min(1, Math.max(0, (s - metres[lo]) / Math.max(1e-9, metres[hi] - metres[lo])));
    const d = train.line.cum[lo] + t * (train.line.cum[hi] - train.line.cum[lo]);
    const p = train.line.at(d);
    // Headings averaged over ±4 m, so offset edges don't step at a vertex.
    const a = train.line.at(d - 4), c = train.line.at(d + 4);
    const len = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return [p.x - (c.z - a.z) / len * v, p.z + (c.x - a.x) / len * v];
  };
}

/**
 * A copy of the manifest whose East Line paths carry rail spans through the east area: the measured
 * viaduct up to the canopy, an estimated roofed station span under it, then the measured viaduct
 * again to the path's end. Downtown spans are untouched.
 */
export function extendRail(manifest: SceneManifest, rf: RoutesFile): SceneManifest {
  const rail = structuredClone(manifest.rail!);
  const project = makeProjector(manifest.origin);
  rail.evidence['king-memorial-canopy'] = {
    name: 'King Memorial station under its canopy roof',
    checked: '2026-11-22',
    sources: ['osm:way/319512574', 'osm:way/319512585', 'usgs-3dep-ept:GA_Statewide_B2_2018'],
    precisionM: 5,
    note: 'Roof measured by lidar; the deck under it was not seen. The bed is an estimate interpolated between the measured anchors either side.',
  };
  for (const id of EAST_IDS) {
    const pid = `marta:path:${id}`;
    const spans = rail.paths[pid];
    const path = rf.paths.find(p => p.id === pid);
    const i = spans?.findIndex(sp => sp.ev === 'connector-viaduct') ?? -1;
    if (!spans || !path || i < 0) continue;
    const via = spans[i];
    const [a, b] = CANOPY_ENDS.map(p => sOnPath(path, project, p));
    if (a.d > 8 || b.d > 8) continue; // a shape that doesn't pass the station
    const east = sOnPath(path, project, [1800, 340]).s > via.s0; // travelling toward King Memorial
    const [c0, c1] = [Math.min(a.s, b.s), Math.max(a.s, b.s)];
    const end = east ? path.cum[path.cum.length - 1] : 0;
    const station: RailSpan = { ...via, s0: c0, s1: c1, cover: 'roofed', form: 'station', height: 'schematic', ev: 'king-memorial-canopy' };
    const toward: RailSpan = east ? { ...via, s1: c0 } : { ...via, s0: c1 };
    const beyond: RailSpan = east ? { ...via, s0: c1, s1: end } : { ...via, s0: end, s1: c0 };
    const parts = east ? [toward, station, beyond] : [beyond, station, toward];
    spans.splice(i, 1, ...parts.filter(sp => sp.s1 - sp.s0 >= 1));
  }
  return { ...manifest, rail };
}

/**
 * King Memorial berths per East Line path: the GTFS stop's distance on the path and the usable
 * platform ends, from the OSM platform rings in the corridor pack. Only a path whose stop and both
 * platform ends lie within 15 m of it gets a berth (low-confidence geometry gets none). The ends
 * are the stretch both platforms share.
 */
export function kingMemorialBerths(rf: RoutesFile, manifest: SceneManifest,
  platforms: { ring: [number, number][] }[], stopDistances: (pathId: string, stopId: string) => number[]): Map<string, Berth[]> {
  const project = makeProjector(manifest.origin);
  const stops = ['marta:stop:908436', 'marta:stop:908693'].map(id => rf.stops.find(s => s.id === id)).filter(Boolean);
  const out = new Map<string, Berth[]>();
  if (platforms.length !== 2 || stops.length !== 2) return out;
  for (const id of EAST_IDS) {
    const path = rf.paths.find(p => p.id === `marta:path:${id}`);
    if (!path) continue;
    const ranges = platforms.map(pl => pl.ring.map(([lon, lat]) => sOnPath(path, project, project(lon, lat))));
    if (ranges.some(r => r.some(q => q.d > 15))) continue;
    const p0 = Math.max(...ranges.map(r => Math.min(...r.map(q => q.s))));
    const p1 = Math.min(...ranges.map(r => Math.max(...r.map(q => q.s))));
    // Where the timetable stops this path's trains at King Memorial (pattern distance), not the
    // stop coordinate: they can differ by tens of metres. A stop far off the platform is skipped.
    const at = stops.flatMap(st => stopDistances(path.id, st!.id)).filter(s => s > p0 - 60 && s < p1 + 60);
    if (!at.length || p1 - p0 < 50) continue;
    out.set(path.id, at.map(stopS => ({ stopS, p0, p1 })));
  }
  return out;
}

/** Ground over downtown and the east area, for terrainAlignment (only `sample` and the vertical zero are used). */
export function joinedGround(downtown: GroundGrid, eastGround: (x: number, z: number) => number | null): GroundGrid {
  const zero = downtown.manifest.vertical.sceneZeroNavd88M;
  return {
    manifest: downtown.manifest,
    sample: (x: number, z: number) => downtown.sample(x, z) ?? ((h) => (h == null ? null : h + zero))(eastGround(x, z)),
  } as unknown as GroundGrid;
}

/**
 * The station and the guideway east of x 1000, in scene metres along the reference eastbound
 * path. `ground` returns scene y.
 */
export function buildEastRail(...args: Parameters<typeof eastRailSteps>) {
  return runSync(eastRailSteps(...args));
}

/** buildEastRail in steps, for City to spread over frames (core/slice.ts). A yield only hands the
 * frame back: the geometry is the same either way. */
export function* eastRailSteps(manifest: SceneManifest, rf: RoutesFile, pack: CorridorPack,
  ground: (x: number, z: number) => number | null, zero: number, seamX = 1000, detailed = true) {
  const pid = 'marta:path:155177';
  const path = rf.paths.find(p => p.id === pid)!;
  const via = manifest.rail!.paths[pid].find(sp => sp.ev === 'connector-viaduct')!;
  const project = makeProjector(manifest.origin);
  const pts = Array.from({ length: path.cum.length }, (_, i) => project(path.coords[2 * i], path.coords[2 * i + 1]));
  const at = (s: number) => {
    // The first segment that ends at or past s, held to the last segment.
    let i = 0, hi = path.cum.length - 2;
    while (i < hi) {
      const mid = (i + hi) >> 1;
      if (path.cum[mid + 1] < s) i = mid + 1; else hi = mid;
    }
    const t = (s - path.cum[i]) / Math.max(1e-9, path.cum[i + 1] - path.cum[i]);
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    return { x: ax + t * (bx - ax), z: az + t * (bz - az), tx: (bx - ax) / len, tz: (bz - az) / len };
  };
  // Bed (scene y) on the measured anchors; under the canopy this is the estimate.
  const bed = (s: number) => railBedY({ ...via, s0: -Infinity, s1: Infinity }, s, 0, (x, z) => ground(x, z) ?? 0, zero);
  const roofAt = (s: number) => {
    const r = pack.guideway.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));
    return r.roof == null ? null : r.roof - zero;
  };
  const sSeam = sOnPath(path, project, [seamX, at(8542).z]).s;
  const sEnd = sOnPath(path, project, [1795, 350]).s;
  // Released once the guideway is drawn: the returned closures share this scope.
  let frame: ((s: number, v: number) => number[]) | undefined = trainFrame(rf, manifest, pid);
  const b = new Builder();
  const canopyLamps: { x: number; z: number; y: number; g: number }[] = [];
  type Stair = { x: number; z: number; flights: number; rise: number };
  const exterior: { stair?: Stair; eastStair?: Stair; canopy?: { x: number; z: number; underside: number; length: number; width: number } } = {};
  const concrete = '#b9b4aa', deckSide = '#9c978d', track = '#5b544e', roofCol = '#cfd3d6', platformCol = '#c9c3b6', edge = '#e2bd3c';
  // A local frame point: s along, v right of travel, y up.
  const P = (s: number, v: number, y: number) => {
    if (s === sEnd) {
      const [x, z] = hulseyGuidewayPoint(v);
      return [x, y, z];
    }
    const p = at(s);
    return [p.x - p.tz * v, y, p.z + p.tx * v];
  };
  // The guideway's frame. Its last 24 m ease into the fitted Hulsey end.
  const D = (s: number, v: number, y: number) => {
    if (s === sEnd) return P(s, v, y);
    const [x, z] = frame!(s, v);
    const t = Math.max(0, (s - (sEnd - 24)) / 24);
    if (!t) return [x, y, z];
    const [hx, hz] = hulseyGuidewayPoint(v), [ex, ez] = frame!(sEnd, v), w = t * t * (3 - 2 * t);
    return [x + (hx - ex) * w, y, z + (hz - ez) * w];
  };
  type Finish = string | ((s: number) => THREE.ColorRepresentation);
  const tint = (finish: Finish, a: number, b: number) => typeof finish === 'string' ? finish : finish((a + b) / 2);
  const strip = (s0: number, s1: number, v0: number, v1: number, y: (s: number) => number, color: Finish, step = 4, F = P) => {
    for (let s = s0; s < s1; s += step) {
      const e = Math.min(s + step, s1);
      b.quad(F(s, v0, y(s)), F(s, v1, y(s)), F(e, v1, y(e)), F(e, v0, y(e)), tint(color, s, e));
    }
  };
  const wall = (s0: number, s1: number, v: number, y0: (s: number) => number, y1: (s: number) => number, color: Finish, step = 4, F = P) => {
    for (let s = s0; s < s1; s += step) {
      const e = Math.min(s + step, s1);
      b.quad(F(s, v, y0(s)), F(e, v, y0(e)), F(e, v, y1(e)), F(s, v, y1(s)), tint(color, s, e));
    }
  };
  // Deck centred on City's drawn tracks (the real deck is 9.6 m wide; see DECK), 1.2 m deep (illustrative).
  const half = hulseyDeckHalf;
  // The real structure is direct-fixation track on an aerial deck (no ties) all the way to the board's
  // edge and beyond. The ties and ballast colours from here east match the Hulsey board's finish at
  // the join. The joint is a clean one: no fade.
  const ballastStart = sEnd - 112;
  const blend = (from: string, to: string) => (s: number) => (s < ballastStart ? from : to);
  // The rail head drops onto the ties over 24 m (a height ramp only).
  const finishMix = (s: number) => Math.max(0, Math.min(1, (s - ballastStart) / 24));
  /** A finish change never falls inside a quad. */
  const jointed = (draw: (s0: number, s1: number) => void) => { draw(sSeam, ballastStart); draw(ballastStart, sEnd); };
  const top = (s: number) => s === sEnd ? hulseyGuidewayJoin.bed - zero : bed(s) + 0.25;
  const underside = (s: number) => top(s) - hulseyDeckDepth;
  yield 'rail frame';
  jointed((s0, s1) => strip(s0, s1, -half, half, top, blend(concrete, RAISED_TRACK_FINISH.ballast), 4, D));
  yield 'rail deck';
  for (const v of [-half, half]) jointed((s0, s1) => wall(s0, s1, v, underside, top, blend(deckSide, RAISED_TRACK_FINISH.sides), 4, D));
  yield 'rail deck sides';
  // Soffit, so the deck reads as a solid slab from the open street level below.
  jointed((s0, s1) => strip(s0, s1, -half, half, underside, blend(deckSide, RAISED_TRACK_FINISH.soffit), 4, D));
  yield 'rail soffit';
  const railFinish = blend(track, RAISED_TRACK_FINISH.rail);
  for (const side of [-1, 1]) {
    const axis = side * MARTA_TRACK_OFFSET;
    for (const r of [-TRACK_GAUGE / 2, TRACK_GAUGE / 2]) {
      const v = axis + r;
      jointed((s0, s1) => strip(s0, s1, v - TRACK_RAIL_WIDTH / 2, v + TRACK_RAIL_WIDTH / 2,
        s => top(s) + THREE.MathUtils.lerp(.31, TRACK_RAIL_LIFT, finishMix(s)), railFinish, 2, D));
      yield 'rail track';
    }
    if (detailed) {
      const tieFinish = blend(concrete, RAISED_TRACK_FINISH.sleeper);
      for (let s = sEnd - TRACK_TIE_PERIOD / 2; s > ballastStart; s -= TRACK_TIE_PERIOD) {
        strip(s - .1, s + .1, axis - TRACK_TIE_HALF, axis + TRACK_TIE_HALF,
          at => top(at) + TRACK_TIE_LIFT, tieFinish, 4, D);
      }
      yield 'rail ties';
    }
  }
  frame = undefined;
  // Piers every 26 m (illustrative), clear of the mapped crossings and under the station's own columns.
  const avoid = pack.crossings.map(c => c.s);
  for (let s = Math.ceil(sSeam / 26) * 26; s < sEnd; s += 26) {
    if (avoid.some(c => Math.abs(c - s) < 6) || (s > PLATFORM_S[0] - 5 && s < PLATFORM_S[1] + 5)) continue;
    const p = at(s), g = ground(p.x, p.z);
    if (g == null) continue;
    const h = top(s) - 1.2 - g;
    if (h < 1) continue;
    const pier = new THREE.BoxGeometry(1.6, h + 0.5, 1.6);
    pier.translate(p.x, g - 0.5 + (h + 0.5) / 2, p.z);
    b.addGeometry(pier, deckSide);
  }
  yield 'rail piers';
  // Station: side platforms at car-floor level on the estimated bed, under the measured roof.
  const floor = (s: number) => bed(s) + 0.55 + CAR_FLOOR;
  // North platform (left of eastbound, beside the westbound track) and south platform: from the
  // boarding lip out to just inside the measured roof edge.
  const platforms: { lip: number; outer: number; s: [number, number] }[] = [];
  for (const [lip, outer] of [[-LIP, ROOF[0] + 0.3], [LIP, ROOF[1] - 0.3]] as const) {
    platforms.push({ lip, outer, s: PLATFORM_S });
    const [a, c] = lip < outer ? [lip, outer] : [outer, lip];
    strip(PLATFORM_S[0], PLATFORM_S[1], a, c, floor, platformCol, 3);
    for (const v of [a, c]) wall(PLATFORM_S[0], PLATFORM_S[1], v, s => floor(s) - 0.8, floor, deckSide, 3);
    strip(PLATFORM_S[0], PLATFORM_S[1], a, c, s => floor(s) - 0.8, deckSide, 3); // soffit
    const inward = Math.sign(outer - lip);
    strip(PLATFORM_S[0], PLATFORM_S[1], Math.min(lip, lip + inward * 0.6), Math.max(lip, lip + inward * 0.6), s => floor(s) + 0.012, edge, 3);
    yield 'rail platform';
  }
  // Canopy roof slab at the measured roof heights; the raised centre section where it was measured.
  const roofS: [number, number] = [8945, 9135];
  const roofY = (s: number) => roofAt(s) ?? roofAt(9000)!;
  const roofDrawn: { s: number; y: number }[] = [];
  for (let s = roofS[0]; s < roofS[1]; s += 5) roofDrawn.push({ s, y: roofY(s) });
  strip(roofS[0], roofS[1], ROOF[0], ROOF[1], roofY, roofCol, 5);
  for (const v of ROOF) wall(roofS[0], roofS[1], v, s => roofY(s) - 0.9, roofY, roofCol, 5);
  yield 'rail roof';
  // Columns carry the station deck, and slimmer posts carry the roof above the platforms
  // (illustrative: the photos show round columns under the station; spacing is not surveyed).
  // Outside the enclosed mezzanine each column row carries a transverse crosshead under both
  // platforms and the track deck, so the open street level shows what holds the station up.
  // Between the platforms the crosshead (like the mezzanine) stops at the deck soffit, so nothing
  // rises into the trackway.
  const xhead = (s: number) => ({ y0: top(s) - 2.0, y1: floor(s) - 0.8 });
  const xbox = (s0: number, s1: number, v0: number, v1: number, y0: number, y1: number, side: string, end: string) => {
    for (const v of [v0, v1]) b.quad(P(s0, v, y0), P(s1, v, y0), P(s1, v, y1), P(s0, v, y1), side);
    for (const sx of [s0, s1]) b.quad(P(sx, v0, y0), P(sx, v1, y0), P(sx, v1, y1), P(sx, v0, y1), end);
    b.quad(P(s0, v0, y0), P(s0, v1, y0), P(s1, v1, y0), P(s1, v0, y0), side);
    b.quad(P(s0, v0, y1), P(s0, v1, y1), P(s1, v1, y1), P(s1, v0, y1), side);
  };
  for (let s = roofS[0] + 6; s < roofS[1]; s += 18) {
    const inMezz = s > ENCLOSURES.mezzanine.s[0] - 1 && s < ENCLOSURES.mezzanine.s[1] + 1;
    if (!inMezz) {
      const { y0, y1 } = xhead(s), [s0, s1] = [s - 0.7, s + 0.7];
      xbox(s0, s1, ROOF[0] + 0.4, -half, y0, y1, deckSide, concrete);
      xbox(s0, s1, -half, half, y0, top(s) - 1.2, deckSide, concrete);
      xbox(s0, s1, half, ROOF[1] - 0.4, y0, y1, deckSide, concrete);
    }
    for (const v of [ROOF[0] + 1.2, ROOF[1] - 1.2]) {
      const [x, , z] = P(s, v, 0), g = ground(x, z);
      if (g == null) continue;
      const under = inMezz ? floor(s) - 0.8 : xhead(s).y0;
      const col = new THREE.CylinderGeometry(0.7, 0.7, under - g, 10);
      col.translate(x, g + (under - g) / 2, z);
      b.addGeometry(col, concrete);
      const post = new THREE.CylinderGeometry(0.2, 0.2, roofY(s) - 0.9 - floor(s), 6);
      post.translate(x, (floor(s) + roofY(s) - 0.9) / 2, z);
      b.addGeometry(post, deckSide);
    }
    yield 'rail columns';
  }
  // Station exterior from Street View (Decatur St, Dec 2025) and Sam's reference photos.
  // Positions about ±8 m; dimensions estimated (illustrative).
  // 1. The open zigzag stairs at either end, north of the deck: switchback flights with rounded
  //    landings on round columns, rising to the platform.
  const zigzag = (sC: number, vC: number) => {
    const p = at(sC);
    const along = new THREE.Vector3(p.tx, 0, p.tz), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(-p.tz, 0, p.tx);
    const [ox, , oz] = P(sC, vC, 0);
    const g = ground(ox, oz);
    if (g != null) {
      const L = 7.2, lane = 1.3, half = 2.6, thick = 0.6, top = floor(sC);
      const n = Math.max(2, Math.round((top - g) / 4.3)), h = (top - g) / n;
      const lp = (x: number, y: number, z: number) => [ox + along.x * x + right.x * z, y, oz + along.z * x + right.z * z];
      const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
        // Top, underside and the two long sides of a sloped flight between (x0,y0) and (x1,y1).
        b.quad(lp(x0, y0, z0), lp(x1, y1, z0), lp(x1, y1, z1), lp(x0, y0, z1), concrete);
        b.quad(lp(x0, y0 - thick, z1), lp(x1, y1 - thick, z1), lp(x1, y1 - thick, z0), lp(x0, y0 - thick, z0), deckSide);
        for (const z of [z0, z1]) for (const t of [0, z > 0 ? 0.22 : -0.22]) b.quad(lp(x0, y0 - thick, z + t), lp(x1, y1 - thick, z + t), lp(x1, y1 + 1.1, z + t), lp(x0, y0 + 1.1, z + t), concrete); // solid parapets, 0.22 m thick
      };
      const basis = new THREE.Matrix4().makeBasis(along, up, right);
      // `open`: the top landing leaves the platform-side quarter of its rounded parapet open for the bridge.
      const landing = (x: number, y: number, outward: 1 | -1, open = false) => {
        const box = new THREE.BoxGeometry(1.2, thick, 2 * half);
        box.translate(x + outward * 0.6, y - thick / 2, 0);
        const round = new THREE.CylinderGeometry(half, half, thick, 14, 1, false, outward > 0 ? 0 : Math.PI, Math.PI);
        round.translate(x + outward * 1.2, y - thick / 2, 0);
        const wall = open
          ? new THREE.CylinderGeometry(half, half, 1.1, 7, 1, true, outward > 0 ? Math.PI / 2 : Math.PI, Math.PI / 2)
          : new THREE.CylinderGeometry(half, half, 1.1, 14, 1, true, outward > 0 ? 0 : Math.PI, Math.PI);
        wall.translate(x + outward * 1.2, y + 0.55, 0);
        for (const geo of [box, round, wall]) { geo.applyMatrix4(basis); geo.translate(ox, 0, oz); b.addGeometry(geo, concrete); }
      };
      for (let k = 0; k < n; k++) {
        const y0 = g + k * h, y1 = y0 + h, east = k % 2 === 0;
        const z = east ? -lane : lane;
        slab(east ? -L / 2 : L / 2, east ? L / 2 : -L / 2, y0, y1, z - lane, z + lane);
        landing(east ? L / 2 : -L / 2, y1, east ? 1 : -1, k === n - 1);
      }
      // Round columns under the landings, and a short bridge from the top landing to the platform.
      for (const x of [-L / 2 - 1.6, L / 2 + 1.6]) for (const z of [-1.8, 1.8]) {
        const [cx, , cz] = lp(x, 0, z), cg = (ground(cx, cz) ?? g) - 0.3; // each column on its own ground
        const col = new THREE.CylinderGeometry(0.6, 0.6, top - cg, 12);
        col.translate(cx, cg + (top - cg) / 2, cz);
        b.addGeometry(col, concrete);
      }
      const xTop = n % 2 ? L / 2 + 1.2 : -L / 2 - 1.2;
      const reach = (ROOF[0] + 0.3) - vC - half + 0.6; // to the north platform's outer edge
      const bridge = new THREE.BoxGeometry(2.6, thick, reach);
      bridge.translate(xTop, top - thick / 2, half + reach / 2 - 0.3);
      bridge.applyMatrix4(basis); bridge.translate(ox, 0, oz);
      b.addGeometry(bridge, concrete);
      return { x: ox, z: oz, flights: n, rise: top - g };
    }
    return undefined;
  };
  // West: against the deck by Grant St, north of the north platform. East: the matching stair by
  // Borders Dr (Street View, Decatur St, Nov 2025 and Mar 2025), east of the upper mass.
  exterior.stair = zigzag(PLATFORM_S[0] + 12, ROOF[0] - 3.0);
  yield 'rail stair';
  exterior.eastStair = zigzag(9108, ROOF[0] - 3.0);
  yield 'rail stair';
  // 2. The long white entry and bus canopy on round columns along Decatur St (pano IyOLr4MeUbTilypkCjNWJg,
  //    heading 160): between the building's north face and the curb, rounded ends.
  {
    const a: XZ = [1407, 409], c: XZ = [1552, 381]; // Decatur St SE centreline (OSM way 629238160)
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
    const sx = -dz, sz = dx; // toward the station (south of the street)
    // In front of the building's recessed entrance (OSM 270494115: face ~20 m off the centreline for u 59–118,
    // the subway_entrance node 11877267661 inside it), out toward the curb. Extent estimated.
    const u0 = 60, u1 = 118, w0 = 8.5, w1 = 21;
    const pt = (u: number, w: number): XZ => [a[0] + dx * u + sx * w, a[1] + dz * u + sz * w];
    const gC = ground(...pt((u0 + u1) / 2, (w0 + w1) / 2));
    if (gC != null) {
      const under = gC + 4.6, depth = 1.6, white = '#eceae4';
      const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(sx, 0, sz));
      const [cx, cz] = pt((u0 + u1) / 2, (w0 + w1) / 2), W = w1 - w0;
      const slabG = new THREE.BoxGeometry(u1 - u0 - W, depth, W);
      slabG.translate(0, under + depth / 2, 0);
      const ends = [-1, 1].map(e => { const cyl = new THREE.CylinderGeometry(W / 2, W / 2, depth, 16, 1, false, e > 0 ? 0 : Math.PI, Math.PI);
        cyl.translate(e * (u1 - u0 - W) / 2, under + depth / 2, 0); return cyl; });
      for (const geo of [slabG, ...ends]) { geo.applyMatrix4(basis); geo.translate(cx, 0, cz); b.addGeometry(geo, white); }
      for (let u = u0 + 6; u <= u1 - 6; u += 10.5) {
        const [x, z] = pt(u, w0 + 1.6), gg = ground(x, z) ?? gC;
        const col = new THREE.CylinderGeometry(0.32, 0.32, under - gg, 10);
        col.translate(x, gg + (under - gg) / 2, z);
        b.addGeometry(col, white);
      }
      exterior.canopy = { x: cx, z: cz, underside: under - gC, length: u1 - u0, width: W };
      // Recessed downlights under the canopy (Street View pano IyOLr4MeUbTilypkCjNWJg). Spacing illustrative.
      for (let u = u0 + 5; u <= u1 - 5; u += 6) for (const w of [w0 + 3, w1 - 4]) {
        const [x, z] = pt(u, w);
        canopyLamps.push({ x, z, y: under - 0.02, g: ground(x, z) ?? gC });
      }
    }
  }
  yield 'rail canopy';
  // What is enclosed under the platforms (ENCLOSURES); the rest of the envelope stays open, so the
  // busway, drive and columns read beneath the lifted station.
  const groundAt = (s: number, v: number) => { const [x, , z] = P(s, v, 0); return ground(x, z); };
  const samples = (sr: readonly number[], vr: readonly number[]) => {
    const out: number[] = [];
    for (let s = sr[0]; s <= sr[1]; s += 6) for (let v = vr[0]; v <= vr[1]; v += 3) { const g = groundAt(s, v); if (g != null) out.push(g); }
    return out;
  };
  /** A closed box in the station frame from y0 to y1, with a soffit. `face` colours the long north side. */
  const block = (sr: readonly number[], vr: readonly number[], y0: number, y1: number, wallCol: string, soffitCol: string,
    roofCol: string, face?: (y0: number, y1: number) => void) => {
    const [s0, s1] = sr, [v0, v1] = vr;
    wall(s0, s1, v0, () => y0, () => y1, wallCol, 6);
    wall(s0, s1, v1, () => y0, () => y1, wallCol, 6);
    for (const sx of [s0, s1]) b.quad(P(sx, v0, y0), P(sx, v1, y0), P(sx, v1, y1), P(sx, v0, y1), wallCol);
    strip(s0, s1, v0, v1, () => y0, soffitCol, 6);
    strip(s0, s1, v0, v1, () => y1, roofCol, 6);
    face?.(y0, y1);
  };
  const enclosed: { lobby?: { base: number; top: number }; mezzanine?: { underside: number; top: number } } = {};
  {
    const beige = '#c8bda8', soffit = '#a79d8b', glass = '#56636c', band = '#3f4a52';
    // Lifted mezzanine: its soffit clears the street level by at least 6.5 m on the Decatur side and
    // 4 m on the (interpolated) south ground; its top meets the platform fascia.
    const M = ENCLOSURES.mezzanine;
    const north = samples(M.s, [M.v[0], M.v[0]]), south = samples(M.s, [M.v[1], M.v[1]]);
    if (north.length && south.length) {
      const underside = Math.max(Math.max(...north) + 6.5, Math.max(...south) + 4.0);
      const mTop = Math.min(floor(M.s[0]), floor(M.s[1])) - 0.8;
      // Under the track deck it stops at the deck soffit (the lowest along its length), so it never
      // rises into the trackway; under the platforms it meets the platform fascia.
      let soffitY = Infinity;
      for (let s = M.s[0]; s <= M.s[1]; s += 2) soffitY = Math.min(soffitY, top(s) - 1.2);
      block(M.s, [M.v[0], -half], underside, mTop, beige, soffit, '#9e968a', (y0, y1) => {
        // Ribbon windows along the Decatur face (the photos' dark band), slightly proud of the wall.
        const w0 = y0 + (y1 - y0) * 0.38, w1 = y0 + (y1 - y0) * 0.62;
        wall(M.s[0] + 3, M.s[1] - 3, M.v[0] - 0.05, () => w0, () => w1, band, 6);
      });
      block(M.s, [-half, half], underside, soffitY, beige, soffit, deckSide);
      block(M.s, [half, M.v[1]], underside, mTop, beige, soffit, '#9e968a');
      enclosed.mezzanine = { underside, top: mTop };
    }
    yield 'rail mezzanine';
    // Street-level glazed lobby behind the canopy, under the canopy's underside.
    const L = ENCLOSURES.lobby;
    const lg = samples(L.s, L.v);
    if (lg.length) {
      const base = Math.min(...lg) - 0.5, top = Math.min(...lg) + 4.2;
      block(L.s, L.v, base, top, glass, soffit, '#9e968a', (y0, y1) => {
        wall(L.s[0], L.s[1], L.v[0] - 0.05, () => y1 - 0.7, () => y1, beige, 6);
      });
      enclosed.lobby = { base, top };
    }
  }
  yield 'rail lobby';
  // Platform lighting. The 2015 Commons platform photo (Gman197002, CC BY-SA 4.0) shows rows of
  // round pendant downlights under the roof trusses along each platform. Their positions here are
  // illustrative: two rows per platform, every 6 m. Each light is a lamp disc under the roof and a
  // warm pool on the platform, shown only after dark.
  const glow = new Builder();
  const lampY = (s: number) => roofY(s) - 1.6;
  for (const p of platforms) {
    const [a, c] = p.lip < p.outer ? [p.lip, p.outer] : [p.outer, p.lip];
    for (const v of [a + (c - a) * 0.3, a + (c - a) * 0.7]) {
      for (let s = PLATFORM_S[0] + 3; s < PLATFORM_S[1]; s += 6) {
        const disc = new THREE.CircleGeometry(0.32, 8);
        disc.rotateX(Math.PI / 2);
        const [x, , z] = P(s, v, 0);
        disc.translate(x, lampY(s), z);
        glow.addGeometry(disc, '#ffe2a8');
        const pool = new THREE.CircleGeometry(1.7, 12);
        pool.rotateX(-Math.PI / 2);
        pool.translate(x, floor(s) + 0.03, z);
        glow.addGeometry(pool, '#3a2e1c');
      }
      yield 'rail platform lights';
    }
  }
  for (const l of canopyLamps) {
    const disc = new THREE.CircleGeometry(0.28, 8);
    disc.rotateX(Math.PI / 2);
    disc.translate(l.x, l.y, l.z);
    glow.addGeometry(disc, '#ffe2a8');
    const pool = new THREE.CircleGeometry(1.6, 12);
    pool.rotateX(-Math.PI / 2);
    pool.translate(l.x, l.g + 0.05, l.z);
    glow.addGeometry(pool, '#3a2e1c');
  }
  yield 'rail canopy lights';
  // Undercroft downlights in the mezzanine soffit and under the deck over the busway (Street View
  // pano under the Decatur canopy, Dec 2025, and the 2017 photosphere at the west end show soffit
  // lights). Positions illustrative; no night photograph of the undercroft was found.
  const mz = enclosed.mezzanine;
  for (let s = PLATFORM_S[0] + 4; s < PLATFORM_S[1]; s += 9) for (const v of [-3, 3]) {
    const inMezz = mz && s >= ENCLOSURES.mezzanine.s[0] && s <= ENCLOSURES.mezzanine.s[1];
    const y = inMezz ? mz.underside - 0.05 : top(s) - 1.25;
    const g = groundAt(s, v);
    if (g == null) continue;
    const [x, , z] = P(s, v, 0);
    const disc = new THREE.CircleGeometry(0.3, 8);
    disc.rotateX(Math.PI / 2);
    disc.translate(x, y, z);
    glow.addGeometry(disc, '#ffe2a8');
    // Rest the pool on the highest ground under it, so a slope doesn't bury half of it.
    const rim = [0, 1, 2, 3].map(k => ground(x + 2.2 * Math.cos(k * Math.PI / 2), z + 2.2 * Math.sin(k * Math.PI / 2)) ?? g);
    const pool = new THREE.CircleGeometry(2.2, 12);
    pool.rotateX(-Math.PI / 2);
    pool.translate(x, Math.max(g, ...rim) + 0.05, z);
    glow.addGeometry(pool, '#3a2e1c');
  }
  // The glazed lobby is open while trains run, so its Decatur St glass glows after dark. No night
  // photograph of the station was found; brightness is illustrative.
  const lb = enclosed.lobby;
  if (lb) {
    const L = ENCLOSURES.lobby, v = L.v[0] - 0.08;
    glow.quad(P(L.s[0] + 1, v, lb.base + 0.6), P(L.s[1] - 1, v, lb.base + 0.6), P(L.s[1] - 1, v, lb.top - 0.8), P(L.s[0] + 1, v, lb.top - 0.8), '#4a3a22');
  }
  yield 'rail undercroft lights';
  const glowGeometry = compactAttributes(glow.geometry({ byteNormals: true }));
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    transparent: true, depthWrite: false, forceSinglePass: true });
  const lights = new THREE.Mesh(glowGeometry, glowMaterial);
  lights.name = 'King Memorial platform lights';
  lights.visible = false;
  let boulevardGround: TriangleSource | undefined;
  const setBoulevardGround = (ground: TriangleSource | undefined) => {
    if (ground === boulevardGround) return;
    boulevardGround = ground;
    if (lights.geometry !== glowGeometry) lights.geometry.dispose();
    lights.geometry = glowGeometry;
    if (!ground) return;
    const boulevard = new Builder();
    drawBoulevardLights(boulevard, zero, ground);
    const spill = compactAttributes(boulevard.geometry({ byteNormals: true }));
    lights.geometry = mergeGeometries([glowGeometry, spill]) ?? glowGeometry;
    spill.dispose();
  };
  yield 'rail glow geometry';
  const geometry = compactAttributes(b.geometry({ byteNormals: true }));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.add(lights);
  mesh.name = 'MARTA east: guideway and King Memorial station';
  mesh.castShadow = mesh.receiveShadow = true;
  return {
    mesh, bed, floor, sSeam, sEnd, stationS: PLATFORM_S, roofS, platforms, roofDrawn, enclosed, exterior,
    lampCount: glowGeometry.attributes.position.count,
    setNight(dark: number, boulevardTerrain?: TriangleSource) {
      const d = Math.min(1, Math.max(0, dark));
      lights.visible = d > 0.01;
      glowMaterial.color.setScalar(d);
      setBoulevardGround(d > .01 ? boulevardTerrain : undefined);
    },
    dispose() { setBoulevardGround(undefined); mesh.removeFromParent(); geometry.dispose(); material.dispose(); glowGeometry.dispose(); glowMaterial.dispose(); },
  };
}
