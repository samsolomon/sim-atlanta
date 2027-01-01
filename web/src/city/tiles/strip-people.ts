import type { TrainState } from '../../model/types';
import { ENTRANCES } from '../../models/landmarks/phipps-street';
import { roadWidth } from '../../terrain/transport-data';
import { CAR_FLOOR, CAR_WIDTH } from '../../vignette/cq400';
import { hashStr, Line, rng, segDist, type P2 } from '../../vignette/geom';
import { PlacementIndex } from '../../vignette/spatial';
import { local } from '../../vignette/time';
import { figureLooks } from '../figure-looks';
import { parkDensity, type Sky } from '../park-people';
import { stripFigureLimits } from '../street-figures';
import { travelSpeed, travellerAt, type Traveller } from '../walkways';
import type { Bridge } from './bridge';
import { branchGhost } from './buckhead-station-adapter';
import { frames, sites } from './buckhead-stations';
import { railSection } from './buckhead-track';
import { corridors } from './ground-traffic';
import { lenoxSpec } from './lenox-square';
import { bed, cross, mains, stationZ } from './north-track';
import { phippsSpec } from './phipps';
import { railLocator } from './station-kit';
import archive from './traffic-paths.json';

export const stripPeopleTier = 'illustrative' as const;
const red = 1, gold = 2;

type Ground = (x: number, z: number) => number | null;
type Group = {
  people: Traveller[];
  level?: Ground;
  service?: number;
  mall?: 'lenox' | 'phipps';
};
type Emit = (person: Traveller, pose: ReturnType<typeof travellerAt>, y: number) => boolean;

function walkers(points: P2[], count: number, waiting = false): Traveller[] {
  const line = new Line(points);
  const random = rng(hashStr(JSON.stringify(points[0])));
  const offset = random();
  return Array.from({ length: count }, (_, i) => ({
    way: { line, from: 0, to: line.length, trail: false },
    rider: false,
    phase: (offset + i / count) * 2 * line.length,
    speed: waiting ? 0 : travelSpeed(false, random()),
    size: .94 + random() * .11,
    look: Math.floor(random() * figureLooks.length),
  }));
}

function sidewalks(low: boolean) {
  const roads = new PlacementIndex<{ a: P2; b: P2; half: number; main: boolean }>(40);
  for (const road of archive.roads) {
    if (road.grade !== 'ground') continue;
    const main = corridors.some(name => road.name?.startsWith(name));
    const half = roadWidth({ cls: road.roadClass, name: road.name ?? undefined }) / 2;
    const points = road.points as P2[];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      roads.add({ a, b, half, main }, [a, b], Math.max(half + 1, main ? 26 : 0));
    }
  }
  const spacing = low ? 246 : 168;
  const selected = new Map<string, Line>();
  const usable = (x: number, z: number) => {
    let nearMain = false;
    for (const { a, b, half, main } of roads.at(x, z)) {
      const distance = segDist(x, z, a, b);
      if (distance < half + .9) return false;
      if (main && distance < 26) nearMain = true;
    }
    return nearMain;
  };
  for (const path of archive.paths) {
    if (path.kind !== 'sidewalk' || path.grade !== 'ground') continue;
    const line = new Line(path.points as P2[]);
    let run: P2[] = [];
    const keep = () => {
      if (run.length < 11) return;
      const piece = new Line(run);
      if (piece.length < 30) return;
      const { x, z } = piece.at(piece.length / 2);
      const key = `${Math.floor(x / spacing)},${Math.floor(z / spacing)}`;
      if ((selected.get(key)?.length ?? 0) < piece.length) selected.set(key, piece);
    };
    for (let s = 2; s <= line.length - 2; s += 3) {
      const { x, z } = line.at(s);
      if (z < -7100 && usable(x, z)) run.push([x, z]);
      else { keep(); run = []; }
    }
    keep();
  }
  return [...selected.values()].flatMap(line =>
    walkers(line.pts, Math.min(4, Math.ceil(line.length / 62))));
}

type Point3 = readonly [number, number, number];
function fixed(a: Point3, b: Point3, count: number, service?: number, waiting = false): Group {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  return {
    people: walkers([[a[0], a[2]], [b[0], b[2]]], count, waiting),
    level: (x, z) => a[1] + (b[1] - a[1]) * ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz),
    service,
  };
}

/** Stationary waiting spots are expressed as fractions of the platform line. */
function platform(a: Point3, b: Point3, service: number, fractions: readonly number[]): Group {
  const group = fixed(a, b, fractions.length, service, true);
  group.people.forEach((person, i) => { person.phase = person.way.to * fractions[i]; });
  return group;
}

function stations(): Group[] {
  const buckhead = sites.buckhead;
  const locate = railLocator('RED', railSection, frames.buckhead);
  const buckPlatform = (u: number) => {
    const [a, b] = locate(u);
    return frames.buckhead.at(u, (a.v + b.v) / 2, (a.head + b.head) / 2 + CAR_FLOOR);
  };
  const lenox = sites.lenox;
  const ghost = branchGhost(lenox.lower);
  const lenoxFloor = lenox.lower - ghost.depthM! + 1.1; // branchCuts island: centre + half its height
  const lindberghPlatform = (z: number, side: boolean): Point3 => {
    const [left, right] = mains.map(m => cross(m.pts, z));
    // A small lateral offset also keeps people distinct from the posts in the
    // usual view along the platforms.
    const x = side ? right + (CAR_WIDTH / 2 + .13 + 3) / .976 + 1.15 : (left + right) / 2 - 1.15;
    return [x, bed(z) + .07 + CAR_FLOOR, z];
  };
  const lindberghEntrance = (x: number, u: number): Point3 => {
    const centre = (cross(mains[0].pts, stationZ) + cross(mains[1].pts, stationZ)) / 2;
    const z = stationZ + .976 * u + .218 * x;
    // The entrance apron is the street-level slab in drawLindbergh.
    return [centre + .976 * x - .218 * u, bed(z) + 6.4, z];
  };
  const lenoxApproach = (u: number, v: number): P2 => {
    const [x, , z] = frames.lenox.at(u, v, 0);
    return [x, z];
  };

  return [
    // Wait between the centreline posts (u = -56 through -16 every 8 m).
    platform(buckPlatform(-61), buckPlatform(-20), red, [0, 9 / 41, 25 / 41, 1]),
    fixed(frames.lenox.at(-66, 0, lenoxFloor), frames.lenox.at(62, 0, lenoxFloor), 4, gold, true),
    // Wait between the masts at local u = 49, 66 and 83. The side
    // platform's masts sit another 2.4 m south in world z.
    platform(lindberghPlatform(stationZ + 43, false), lindberghPlatform(stationZ + 88, false),
      red | gold, [0, 14 / 45, 30 / 45, 1]),
    platform(lindberghPlatform(stationZ + 45, true), lindberghPlatform(stationZ + 89, true),
      red | gold, [0, 14 / 44, 31 / 44, 1]),
    ...buckhead.walks.map(({ a, b }) => fixed(
      frames.buckhead.at(a[0] * .8 + b[0] * .2, a[1] * .8 + b[1] * .2, buckhead.walkDeck),
      frames.buckhead.at(a[0] * .1 + b[0] * .9, a[1] * .1 + b[1] * .9, buckhead.walkDeck), 2)),
    { people: walkers([lenoxApproach(-117, -19), lenoxApproach(-108, -19), lenoxApproach(-100, -18)], 2) },
    fixed(frames.lenox.at(63, -6.6, lenox.plaza.top), frames.lenox.at(88, -6.6, lenox.plaza.top), 2),
    fixed(lindberghEntrance(-6, -96), lindberghEntrance(7, -96), 2),
    fixed(lindberghEntrance(-6, 31), lindberghEntrance(7, 31), 2),
  ];
}

function malls(low: boolean): Group[] {
  const tier = low ? 'low' : 'high';
  const path = (spec: ReturnType<typeof lenoxSpec>, points: P2[]) => {
    const [x, , z] = spec.origin;
    const c = Math.cos(spec.turn), s = Math.sin(spec.turn);
    return points.map(([u, v]): P2 => [x + c * u + s * v, z - s * u + c * v]);
  };
  const phipps = ENTRANCES.east;
  return [
    { mall: 'lenox', people: walkers(path(lenoxSpec(tier), [[17, -211], [35, -211], [43, -215]]), 5) },
    { mall: 'phipps', people: walkers(path(phippsSpec(tier), [[phipps.u + 4, phipps.v - 10], [phipps.u + 4, phipps.v + 10]]), 5) },
  ];
}

// The centres' regular published hours, in Atlanta time. This ambient model
// does not ingest tenant hours or the changing holiday calendar.
export function mallOpen(mall: 'lenox' | 'phipps', hour: number, sunday: boolean) {
  const open = sunday ? 12 : mall === 'lenox' ? 10 : 11;
  const close = sunday ? (mall === 'lenox' ? 19 : 18) : 20;
  return hour >= open && hour < close;
}

export class StripPeople {
  private readonly sidewalk: Traveller[];
  private readonly groups: Group[];
  private readonly walkLimit: number;
  private minute = NaN;
  private crowd = 0;
  private service = 0;
  private skyKey = '';
  private surface = -1;
  version = 0;
  private lenoxOpen = false;
  private phippsOpen = false;

  constructor(private readonly bridge: Bridge, low: boolean, private readonly reduced: boolean) {
    this.walkLimit = stripFigureLimits.sidewalk[low ? 'low' : 'high'];
    this.sidewalk = sidewalks(low);
    this.groups = [...stations(), ...malls(low)];
  }

  refresh(ms: number, sky: Sky, trains: readonly TrainState[]) {
    const surface = this.bridge.ready ? this.bridge.streetHeight.revision : -1;
    let service = 0;
    if (surface >= 0) for (const { routeId } of trains) {
      if (routeId === 'marta:route:RED') service |= red;
      if (routeId === 'marta:route:GOLD') service |= gold;
    }
    const minute = Math.floor(ms / 60_000);
    const skyKey = [sky.dark, sky.rain, sky.snow, sky.fog].map(amount => Math.round(amount * 16)).join(',');
    if (this.minute === minute && this.skyKey === skyKey && this.service === service && this.surface === surface) return;
    this.minute = minute;
    this.skyKey = skyKey;
    this.service = service;
    this.surface = surface;
    const { hour, weekday } = local(new Date(ms));
    this.lenoxOpen = mallOpen('lenox', hour, weekday === 'Sun');
    this.phippsOpen = mallOpen('phipps', hour, weekday === 'Sun');
    this.crowd = parkDensity(ms, sky);
    this.version++;
  }

  emit(ms: number, eye: { x: number; y: number; z: number }, reachSq: number, emit: Emit) {
    const { x, z } = eye;
    // Keep the near-strip detail out of the host row exchange and large orbits.
    reachSq = Math.min(reachSq, 600 ** 2);
    if (this.surface < 0 || z > this.bridge.mask[3] + Math.sqrt(reachSq)) return;
    const ground = (x: number, z: number) => this.bridge.streetHeight.at(x, z, 'ground');
    const resolve = (person: Traveller, level?: Ground) => {
      const pose = travellerAt(person, this.reduced ? 0 : ms / 1000);
      if ((pose.x - x) ** 2 + (pose.z - z) ** 2 > reachSq) return;
      // The rendered station deck is authoritative. In a rail cut there may
      // be no ground triangle below a valid deck, and the coarse sample can
      // put a person on the track below an entrance bridge.
      const y = level
        ? this.bridge.rows.some(({ key, coverage: [l, t, r, b] }) =>
          pose.x >= l && pose.x <= r && pose.z >= t && pose.z <= b && this.bridge.runtime.railAreas.has(key))
          ? level(pose.x, pose.z) : null
        : ground(pose.x, pose.z);
      if (y === null) return;
      if (this.reduced || !person.speed) pose.stride = 0;
      return { person, pose, y };
    };
    for (const group of this.groups) {
      if (group.service && (!(this.service & group.service) || !this.bridge.way)) continue;
      if (group.mall === 'lenox' && !this.lenoxOpen || group.mall === 'phipps' && !this.phippsOpen) continue;
      const count = group.mall ? 3 + Math.round(2 * this.crowd)
        : group.service ? 2 + Math.round(2 * this.crowd) : 1 + Math.round(this.crowd);
      for (let i = 0; i < count; i++) {
        const figure = resolve(group.people[i], group.level);
        if (figure) emit(figure.person, figure.pose, figure.y);
      }
    }
    const nearby = this.sidewalk.flatMap(person => {
      const figure = resolve(person);
      if (!figure) return [];
      const { pose, y } = figure;
      const distance = (pose.x - x) ** 2 + (y + .85 - eye.y) ** 2 + (pose.z - z) ** 2;
      return [{ ...figure, distance }];
    });
    nearby.sort((a, b) => a.distance - b.distance);
    let shown = 0;
    for (const { person, pose, y } of nearby) {
      if (shown >= this.walkLimit) break;
      // The renderer checks the frustum and three-dimensional reach here.
      if (emit(person, pose, y)) shown++;
    }
  }
}
