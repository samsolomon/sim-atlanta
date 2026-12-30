/**
 * Midtown's I-85 from x 1800, where r16's deck ends, to the strip edge at z -6500 (square East S1).
 * The road kit drew both mapped ways at the lidar levels both sides share
 * (pipeline/prototypes/ga400/i85-join.json) and the result was cut there; the pack is what is left
 * (scripts/tiles/roads/midtown-i85.study.ts). The levels are inferred.
 */
import * as THREE from 'three';
import { welded } from '../city/east-far-parkway';
import { Builder, Line, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { matchRibbon } from './connector-corridor';
import pack from './i85-viaduct.json';
import type { TerrainCity, TransportRun } from './transport-data';

type Way = (typeof pack.ways)[number];
/** Where r16's deck ends and these begin. */
const WEST = 1800;
const colours = pack.colours.map(name => PAL[name as keyof typeof PAL] as string);
const ASPHALT = pack.colours.indexOf('asphaltHwy');

/** Draws one way's faces and returns the first vertex of each tread triangle. */
function add(builder: Builder, way: Way, zero: number): number[] {
  const top: number[] = [];
  const at = (i: number) => [way.verts[3 * i] / 100, way.verts[3 * i + 1] / 100 + pack.zeroM - zero, way.verts[3 * i + 2] / 100];
  for (let f = 0; f < way.colour.length; f++) {
    const colour = Number(way.colour[f]);
    const [a, b, c] = [0, 1, 2].map(k => at(way.faces[3 * f + k]));
    // The tread is the asphalt that faces up or down; the deck's sides are concrete.
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const ny = uz * vx - ux * vz;
    if (colour === ASPHALT && Math.abs(ny) > .9 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)) top.push(builder.pos.length / 3);
    builder.tri(a, b, c, colours[colour]);
  }
  return top;
}

function wayOf(road: { cls: string; sub?: string | null; pts: number[][] }) {
  if (road.cls !== 'motorway' || road.pts.length < 2) return undefined;
  const id = matchRibbon(road.pts[0] as P2, road.pts[1] as P2, road.sub === 'link')?.id;
  return pack.ways.find(w => w.way === id);
}

/** Give East S1's two I-85 bridge ways their deck. Without a profile the kit leaves a way cut at both
 * ends undrawn, and its traffic drove the ground 10 m under the road. */
export function i85Viaduct(city: TerrainCity): TerrainCity {
  const transport = city.terrainTransport!;
  const roads = transport.roads.map((run): TransportRun => {
    const way = run.kind === 'bridge' ? wayOf(run) : undefined;
    if (!way) return run;
    // At Armour Drive the ramp passes under the northbound axis. Reach just
    // beyond the inner shoulder at 80 m. Both ordinary outer feet fit at 120 m.
    // Six southbound bents can span between their outer columns alone.
    const pierLayout: TransportRun['pierLayout'] = way.way === 369529892
      ? { straddles: [[80, -11, 9.175], [120, -9.175, 9.175]] }
      : { outerPair: true };
    return { ...run, sourceAxis: run.pts as P2[], pierMinZ: city.bounds.minZ, pierLayout,
      drawTread: (builder, zero) => add(builder, way, zero) };
  });
  return { ...city, terrainTransport: { ...transport, roads } };
}

/** Whether East S1's far form decks this road, so its far map must not paint it on the ground too. */
export function onFarDeck(bounds: TerrainCity['bounds'], road: TerrainCity['roads'][number]) {
  return !!road.bridge && bounds.minX >= WEST && !!wayOf(road);
}

// The near mesh's final stations (after sliding), cap tops in NAVD88 and
// signed offsets of the two outside surviving feet. At three-post bents
// the distant silhouette keeps just the outer two. See i85-bents.test.ts.
type Portal = [station: number, top: number, left: number, right: number];
const outer = 9.175;
const portals: Record<number, Portal[]> = {
  369529892: [
    [40, 267.845, 0, outer], [80, 267.652, -11, outer], [120, 267.460, -outer, outer],
    [169, 267.237, -outer, 0], [209, 267.019, -outer, outer], [249, 266.787, -outer, outer],
    [289, 266.483, 0, outer], [318, 266.225, 0, outer],
  ],
  38982156: [
    [40, 266.809, -outer, outer], [80, 267.003, -outer, outer], [120, 267.192, -outer, outer],
    [160, 267.365, -outer, outer], [200, 267.576, -outer, outer], [235, 267.760, -outer, outer],
    [275, 267.854, -outer, 0],
  ],
};

type Ground = (x: number, z: number) => number | null;

// Near columns receive the slab's shadow. The far mass draw does not
// receive shadows. Tint sheltered posts towards the mean shaded face in
// linear RGB, leaving the caps and sun-facing northbound posts exposed.
const shade = new THREE.Color(PAL.concreteDark).multiply(new THREE.Color(0.345, 0.36, 0.43));

function addPortals(builder: Builder, way: Way, line: Line, zero: number, ground: Ground, feet: number[]) {
  for (const [s, level, left, right] of portals[way.way]) {
    const p = line.at(s), top = level - zero, beam = top - 0.9;
    const point = (offset: number, y: number) => [p.x - p.dz * offset, y, p.z + p.dx * offset];
    const half = Math.max(10.175, -left + 0.6, right + 0.6);
    const legs = [left, right].map(offset => {
      const a = point(offset - 0.6, 0), b = point(offset + 0.6, 0);
      const lo = ground(a[0], a[2]), hi = ground(b[0], b[2]);
      if (lo === null || hi === null || Math.max(lo, hi) >= beam) return null;
      a[1] = lo; b[1] = hi;
      return [a, b, point(offset + 0.6, beam), point(offset - 0.6, beam)];
    });
    if (!legs[0] || !legs[1]) continue;
    builder.quad(point(-half, beam), point(half, beam), point(half, top), point(-half, top), PAL.concreteDark);
    for (const [i, [a, b, c, d]] of [legs[0], legs[1]].entries()) {
      const first = builder.pos.length / 3;
      feet.push(first, first + 1);
      const exposed = way.way === 369529892 && i === 1 && right > 0;
      builder.quad(a, b, c, d, exposed ? PAL.concreteDark : shade);
    }
  }
}

/** The same decks, lines and all, for East S1's far form: from r16 it is in sight just past x 1800. Null for a row that does not
 * map them (r16 holds their other ends, and its far road is flat paint). */
export function farI85(city: Pick<TerrainCity, 'bounds' | 'roads'>, zero: number, ground?: Ground): THREE.BufferGeometry | null {
  const ways = [...new Set(city.roads.flatMap(road => onFarDeck(city.bounds, road) ? wayOf(road)! : []))];
  if (!ways.length) return null;
  const builder = new Builder();
  const feet: number[] = [];
  for (const way of ways) {
    add(builder, way, zero);
    if (ground) {
      const road = city.roads.find(r => r.bridge && wayOf(r) === way)!;
      addPortals(builder, way, new Line(road.pts), zero, ground, feet);
    }
  }
  const drawn = builder.geometry({ byteNormals: true });
  builder.release();
  const geometry = welded(drawn);
  if (feet.length) geometry.userData.portalFeet = feet.map(i => geometry.index!.getX(i));
  drawn.dispose();
  return geometry;
}
