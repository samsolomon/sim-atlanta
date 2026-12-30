/**
 * Midtown's I-85 from x 1800, where r16's deck ends, to the strip edge at z -6500 (square East S1).
 * The road kit drew both mapped ways at the lidar levels both sides share
 * (pipeline/prototypes/ga400/i85-join.json) and the result was cut there; the pack is what is left
 * (scripts/tiles/roads/midtown-i85.study.ts). The levels are inferred.
 */
import * as THREE from 'three';
import { welded } from '../city/east-far-parkway';
import { Builder, type P2 } from '../vignette/geom';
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

/** The same decks, lines and all, for East S1's far form: from r16 it is in sight just past x 1800. Null for a row that does not
 * map them (r16 holds their other ends, and its far road is flat paint). */
export function farI85(city: Pick<TerrainCity, 'bounds' | 'roads'>, zero: number): THREE.BufferGeometry | null {
  const ways = [...new Set(city.roads.flatMap(road => onFarDeck(city.bounds, road) ? wayOf(road)! : []))];
  if (!ways.length) return null;
  const builder = new Builder();
  for (const way of ways) add(builder, way, zero);
  const drawn = builder.geometry({ byteNormals: true });
  builder.release();
  const geometry = welded(drawn);
  drawn.dispose();
  return geometry;
}
