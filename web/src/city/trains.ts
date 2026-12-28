import * as THREE from 'three';
import { makeProjector, type SceneManifest } from '../core/scene-data';
import type { TerminalRail, TrainState } from '../model/types';
import { CAR_GAP, CAR_LENGTH, cq400Geometry, cq400Material } from '../vignette/cq400';
import { Line } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { MARTA_TRACK_OFFSET, trackVisible, type Alignment, type VData } from '../vignette/world';

import type { prepareEastCut } from './east-cut';
import { GHOST, GHOST_SCALE, platformLevel, pushCarEnds, trackLevel, tunnelLevel, type CityGhosts, type GhostChunk } from './ghosts';
import { ghostProfile, type GhostProfile, type PlacedStation, type StationLevel } from './ghost-stations';
import { nearestOnLine } from './line-distance';
import { POOL, type PoolSink } from './headlight-pools';
import { keptCar, type CarPoint } from './vehicle-follow';

type Segment = { al: Alignment; i: number };

/**
 * A platform a scheduled stop berths at, in path metres: the GTFS stop distance and the usable
 * platform ends. Built only from sourced platform geometry; paths without one are unaffected.
 */
export interface Berth { stopS: number; p0: number; p1: number }
/** Distance before and after a stop over which a berthing shift eases in and out. */
export const BERTH_REACH = 200;

/**
 * How far (path metres, + = forward in travel) to draw a scheduled consist so it berths inside
 * the platform. The timetable position is unchanged. The shift is 0 beyond its reach and full at
 * the stop, so a moving train never jumps or stops early. It moves the consist only far enough to
 * fit; a consist longer than the platform is centred on it. The reach is BERTH_REACH, or twice the
 * shift where the platform lies far from the stop (Peachtree Center's ghost platform), so
 * the drawn train never moves backward while the timetable advances (slope at most 0.75).
 */
export function berthShift(s: number, lengthM: number, berths: readonly Berth[] | undefined): number {
  if (!berths?.length) return 0;
  const half = lengthM / 2;
  let best: { d: number; shift: number; reach: number } | undefined;
  for (const b of berths) {
    const target = lengthM > b.p1 - b.p0 ? (b.p0 + b.p1) / 2 : Math.min(Math.max(b.stopS, b.p0 + half), b.p1 - half);
    const shift = target - b.stopS, reach = Math.max(BERTH_REACH, 2 * Math.abs(shift));
    const d = Math.abs(s - b.stopS);
    if (d < reach && (!best || d < best.d)) best = { d, shift, reach };
  }
  if (!best) return 0;
  const t = 1 - best.d / best.reach;
  const w = t * t * (3 - 2 * t); // smoothstep: no kink where the shift begins
  return w * best.shift;
}
const SNAP = 18;

/** Match a GTFS position to the same smoothed centreline used to build the physical rails.
 * Direction matters at Five Points, where the two corridors cross at different depths. */
export class CityTracks {
  private segments = new PlacementIndex<Segment>(32);
  constructor(alignments: Alignment[]) {
    for (const al of alignments) {
      const pts = al.line.pts;
      for (let i = 0; i + 1 < pts.length; i++) this.segments.add({ al, i }, [pts[i], pts[i + 1]], SNAP);
    }
  }

  locate(x: number, z: number, heading: number) {
    const angle = heading * Math.PI / 180;
    const hx = Math.sin(angle), hz = -Math.cos(angle);
    let closest = SNAP * SNAP;
    let found: { al: Alignment; s: number; dir: 1 | -1 } | undefined;
    for (const { al, i } of this.segments.at(x, z)) {
      const [ax, az] = al.line.pts[i];
      const [bx, bz] = al.line.pts[i + 1];
      const dx = bx - ax, dz = bz - az;
      const len = al.line.cum[i + 1] - al.line.cum[i];
      const along = hx * dx + hz * dz;
      if (!len || Math.abs(along) < 0.65 * len) continue;
      const f = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (len * len)));
      const d2 = (x - ax - f * dx) ** 2 + (z - az - f * dz) ** 2;
      if (d2 >= closest) continue;
      closest = d2;
      found = { al, s: al.line.cum[i] + f * len, dir: along > 0 ? 1 : -1 };
    }
    return found;
  }
}

/** Keep a straddling car until its last end clears the mouth. The cut walls, roof and
 * board edge occlude/clip the covered part of the car throughout the transition. */
export function carInDaylight(al: Alignment, s: number) {
  return [s, s - CAR_LENGTH / 2, s + CAR_LENGTH / 2].some(t =>
    t >= 0 && t <= al.line.length && trackVisible(al, t));
}

/** The share of a car's length open to the sky. Follow reads it to give way to the next car
 * gradually: the mesh itself stays whole until carInDaylight drops it. */
export function daylightShare(al: Alignment, s: number) {
  const open = (t: number) => t >= 0 && t <= al.line.length && trackVisible(al, t);
  if (open(s - CAR_LENGTH / 2) && open(s) && open(s + CAR_LENGTH / 2)) return 1;
  const steps = 24;
  let n = 0;
  for (let k = 0; k <= steps; k++) if (open(s + (k / steps - .5) * CAR_LENGTH)) n++;
  return n / (steps + 1);
}

/**
 * Where a ghost may show along an alignment: inside its line and hidden from the sky (tunnel,
 * or track under a deck or roof that City doesn't draw it through).
 */
export function ghostHidden(al: Alignment, s: number) {
  return s >= 0 && s <= al.line.length && !trackVisible(al, s);
}

/** How a car centred at `s` sits against the cover: all open, all hidden, or straddling a mouth.
 * A straddling car's mouth is where the track goes from open to hidden, and `ahead` says the
 * hidden part lies toward +s. Cars whose ends are both open (a gap under a short roof) or both
 * hidden with an open middle count as open: City draws them whole and they get no ghost. */
export type CarCover = { kind: 'open' } | { kind: 'hidden' } | { kind: 'straddle'; mouth: number; ahead: boolean };
export function carCover(al: Alignment, s: number, hidden: (t: number) => boolean = t => ghostHidden(al, t)): CarCover {
  const h = CAR_LENGTH / 2;
  const a = hidden(s - h), m = hidden(s), b = hidden(s + h);
  if (a && m && b) return { kind: 'hidden' };
  if (a === b) return { kind: 'open' };
  // Bisect between the open end and the hidden end.
  let open = a ? s + h : s - h, shut = a ? s - h : s + h;
  for (let k = 0; k < 20; k++) {
    const mid = (open + shut) / 2;
    if (hidden(mid)) shut = mid; else open = mid;
  }
  return { kind: 'straddle', mouth: (open + shut) / 2, ahead: b };
}


/** Ghost track window each side of a ghost train, as a share of its length, and its limits (m). */
/** A route's ghost dashes: spacing and length along the track (m). */
export const ROUTE_DASH = { pitch: 10, dash: 5.5 } as const;
/** A route's ghost track recomputes its fade when the eye moves this far (m). */
export const ROUTE_CELL = 40;
/** A route dash's code by distance from the eye: strongest near, a step fainter every 300 m past
 * 400 m; the selected train's route a step stronger than the rest. */
export function routeLevel(d: number, strong: boolean) {
  return Math.min(GHOST.trackFaintest, GHOST.track + (strong ? 0 : 1) + Math.max(0, Math.floor((d - 400) / 300)));
}
/** Half the longest platform (183 m): how far one can stand beyond the window that shows it. */
export const PLATFORM_REACH = 92;
export const TRACK_WINDOW = { share: 1.5, min: 120, max: 320, pitch: 7, dash: 4.6 } as const;

export class CityTrains {
  eastTrack?: ReturnType<typeof import('./east-train-paths').eastPassengerTracks>;
  eastClip?: (x: number, z: number) => THREE.Plane | null | undefined;
  readonly group = new THREE.Group();
  /** Headlight pools at night on High (city/headlight-pools.ts); unset on Low. Lead cab only. */
  lights: PoolSink | null = null;
  private readonly poolNear = new THREE.Vector3();
  private readonly poolFar = new THREE.Vector3();
  private tracks: CityTracks;
  private terminalAlignments = new WeakMap<TerminalRail['points'], { al: Alignment; source: Line } | null>();
  private project: ReturnType<typeof makeProjector>;
  private night = { value: 0 };
  private geometries = new Map<string, THREE.BufferGeometry>();
  private pools = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[]; count: number }>();
  private direction = new THREE.Vector3();
  private orientation = new THREE.Matrix4();
  surfaceCars = 0;
  /** Ghosts for cars in tunnel and the x-rayed train (city/ghosts.ts); unset: none. */
  ghosts: CityGhosts | null = null;
  /** The selected or followed train: all its cars are x-rayed wherever they are hidden. */
  xrayId: string | null = null;
  /** The x-rayed train's centreline in world space, lead first (cars this source places). */
  readonly xrayPoints: THREE.Vector3[] = [];
  /** Cars ghosted this frame, for tests and readouts. */
  ghostCars = 0;
  private ghostMatrix = new THREE.Matrix4();
  private ghostQuat = new THREE.Quaternion();
  private ghostPos = new THREE.Vector3();
  private ghostClip = new THREE.Vector4();
  private static readonly ONE = new THREE.Vector3(1, 1, 1);
  private static readonly TURN = new THREE.Quaternion(0, 1, 0, 0);
  /** Below-grade stations (city/ghost-stations.ts) and each alignment's ghost profile, made lazily. */
  private stations: readonly StationLevel[] = [];
  private profiles = new WeakMap<Alignment, GhostProfile>();
  /** The camera's view: a train out of it draws no ghost (the selected one keeps its x-ray). */
  view: THREE.Frustum | null = null;
  private viewSphere = new THREE.Sphere();
  /** Each consist's drawn centre this frame (world x, z), berth included: follow frames it. */
  private centres = new Map<string, { x: number; z: number }>();
  drawnCentre(id: string) { return this.centres.get(id); }
  /** The followed train, whose every car's place is kept for `followCars`, hidden or not. */
  followId: string | null = null;
  private followPoses: { i: number; rear: THREE.Vector3; front: THREE.Vector3 }[] = [];
  /** The followed train's cars where they run this frame, in tunnel or out, cut only by `board`. */
  followCars(id: string, board: readonly THREE.Plane[]) {
    const cars = new Map<number, CarPoint | null>();
    if (id === this.followId) for (const p of this.followPoses) cars.set(p.i, keptCar(p.rear, p.front, board));
    return cars;
  }
  /** (x, z) and heading (dx, dz) are in this group's space. */
  private keepPose(i: number, x: number, z: number, dx: number, dz: number) {
    const n = Math.hypot(dx, dz) || 1, hx = dx / n * CAR_LENGTH / 2, hz = dz / n * CAR_LENGTH / 2;
    this.followPoses.push({ i,
      rear: new THREE.Vector3(x - hx, 0, z - hz).applyMatrix4(this.group.matrixWorld),
      front: new THREE.Vector3(x + hx, 0, z + hz).applyMatrix4(this.group.matrixWorld) });
  }
  /** Bumped when the group moves: chunk keys carry it, so moved chunks upload again. */
  private chunkEpoch = 0;
  /** Platform segments drawn this frame, for tests and readouts. */
  platformSegments = 0;
  private platformsShown = new Set<StationLevel>();
  /** Window and platform instances by position (GhostChunk), and this frame's picks. */
  private chunks = new Map<string, GhostChunk>();
  private chunkWorld = new THREE.Matrix4();
  private alignmentIds = new Map<Alignment, number>();
  private nextAlignmentId = 0;
  private frameTrack: GhostChunk[] = [];
  private frameTrackKey: string[] = [];
  private framePlatforms: GhostChunk[] = [];
  private framePlatformKey: string[] = [];
  /** The eye (world): a route's ghost track fades with distance from it. City sets it each frame. */
  readonly eye = new THREE.Vector3(0, 1000, 0);
  /** Alignments each route runs on (its paths, and wherever its trains are located), and each one's dash matrices. */
  private routeAlignments = new Map<string, Set<Alignment>>();
  private routeBases = new Map<Alignment, { m: Float32Array; p: Float32Array; n: number }>();
  /** Routes with a ghosted train this frame, and the selected train's (stronger). */
  readonly ghostedRoutes = new Set<string>();
  private strongRoutes = new Set<string>();
  private lateral = new THREE.Vector3();
  private along = new THREE.Vector3();

  /** Drawn track, and ghost-only tunnel (north-ghost.ts): ghosts there, never cars. */
  private drawnAlignments: Alignment[] = [];
  private ghostAlignments: Alignment[] = [];
  private ghostReach: VData['bounds'] | null = null;
  private ghostPlanes: THREE.Plane[] | null = null;
  /**
   * Add ghost-only tunnel (the North Line under Midtown): trains on it draw only as ghosts, out to
   * `reach` beyond the drawn board, clipped by `clip` (four planes, the bus program's count).
   */
  addGhostAlignments(alignments: Alignment[], reach: VData['bounds'], clip: THREE.Plane[]) {
    this.ghostAlignments = alignments;
    this.ghostReach = reach;
    this.ghostPlanes = clip;
    this.tracks = new CityTracks([...this.drawnAlignments, ...alignments]);
    this.profiles = new WeakMap();
    this.chunks.clear();
    this.routeBases.clear(); this.dups.clear();
    this.learnRoutes();
  }
  /**
   * Each route's shapes (GTFS paths): the alignments they run on make its whole route, so a
   * ghosted train shows all of its line's tunnel, even where none of its trains is yet.
   */
  setRoutePaths(paths: readonly { routeId: string; coords: readonly number[] }[]) {
    this.routePaths = paths.filter(p => this.colors.has(p.routeId));
    this.learnRoutes();
  }
  private routePaths: readonly { routeId: string; coords: readonly number[] }[] = [];
  private learnRoutes() {
    this.routeAlignments.clear();
    // Every 40 m, once per route per 40 m cell: a route's patterns mostly share one shape.
    const b = this.reach, step = 40, seen = new Map<string, Set<number>>();
    for (const { routeId, coords } of this.routePaths) {
      let set = this.routeAlignments.get(routeId);
      let cells = seen.get(routeId);
      if (!cells) seen.set(routeId, cells = new Set());
      let [px, pz] = this.project(coords[0], coords[1]);
      for (let i = 1; i < coords.length / 2; i++) {
        const [x, z] = this.project(coords[2 * i], coords[2 * i + 1]);
        const dx = x - px, dz = z - pz, len = Math.hypot(dx, dz);
        if (len > 0 && Math.max(px, x) >= b.minX && Math.min(px, x) <= b.maxX && Math.max(pz, z) >= b.minZ && Math.min(pz, z) <= b.maxZ) {
          const heading = Math.atan2(dx, -dz) * 180 / Math.PI;
          for (let d = 0; d < len; d += step) {
            const sx = px + dx * d / len, sz = pz + dz * d / len;
            const cell = Math.round(sx / step) * 100003 + Math.round(sz / step);
            if (cells.has(cell)) continue;
            cells.add(cell);
            const hit = this.tracks.locate(sx, sz, heading);
            if (!hit) continue;
            if (!set) this.routeAlignments.set(routeId, set = new Set());
            set.add(hit.al);
          }
        }
        px = x; pz = z;
      }
    }
  }
  /** Where trains are placed: the drawn board, and the ghost-only tunnel's reach. */
  private get reach(): VData['bounds'] {
    const b = this.bounds, g = this.ghostReach;
    return g ? { minX: Math.min(b.minX, g.minX), maxX: Math.max(b.maxX, g.maxX), minZ: Math.min(b.minZ, g.minZ), maxZ: Math.max(b.maxZ, g.maxZ) } : b;
  }
  /** The ghosts' clipping planes: board-wide once ghost-only tunnel joins. */
  private get ghostClipPlanes() { return this.ghostPlanes ?? this.clip; }

  /** The stations ghost platforms come from (fixtures/underground-stations.json). */
  setStations(stations: readonly StationLevel[]) {
    this.stations = stations;
    this.profiles = new WeakMap();
    this.chunks.clear();
    this.routeBases.clear(); this.dups.clear();
  }

  /** An alignment's ghost profile: estimated depth, the spread at island stations, its stations. */
  private profile(al: Alignment) {
    let p = this.profiles.get(al);
    if (!p) {
      p = ghostProfile(al, this.stations, this.project, t => ghostHidden(al, t));
      this.profiles.set(al, p);
    }
    return p;
  }

  private berths = new Map<string, Berth[]>();
  private eastBerths = new Map<string, Berth[]>();
  private stationBerths = new Map<string, Berth[]>();
  /** Platform berths per path; scheduled consists are drawn inside them (see berthShift). */
  setBerths(berths: Map<string, Berth[]>) { this.eastBerths = berths; this.mergeBerths(); }
  /** Berths at ghost platforms (ghost-stations.ts stationBerths), kept beside the drawn stations'. */
  setStationBerths(berths: Map<string, Berth[]>) { this.stationBerths = berths; this.mergeBerths(); }
  private mergeBerths() {
    this.berths = new Map(this.eastBerths);
    for (const [k, v] of this.stationBerths) this.berths.set(k, [...(this.berths.get(k) ?? []), ...v]);
  }

  constructor(alignments: Alignment[], private manifest: SceneManifest, private bounds: VData['bounds'],
    private colors: Map<string, string>, private clip: THREE.Plane[],
    private cut?: ReturnType<typeof prepareEastCut>) {
    this.drawnAlignments = alignments;
    this.tracks = new CityTracks(alignments);
    this.project = makeProjector(manifest.origin);
    // A hidden template so City's boot prewarm compiles the CQ400 program before any train enters
    // after ready. cq400Material pads every clip set to one plane count, so one program serves all;
    // colour and role are uniforms.
    const template = new THREE.Mesh(cq400Geometry({ cab: false, u0: 0, u1: 1 }, '#888888'), cq400Material('#888888', { value: 0 }, this.night, this.clip));
    template.name = 'cq400 prewarm template';
    template.visible = false;
    this.group.add(template);
  }

  /** Replace the drawn track and the area trains may appear in, e.g. when an adjacent board joins. */
  setTracks(alignments: Alignment[], bounds: VData['bounds']) {
    this.drawnAlignments = alignments;
    this.tracks = new CityTracks([...alignments, ...this.ghostAlignments]);
    this.terminalAlignments = new WeakMap();
    this.bounds = bounds;
    this.profiles = new WeakMap();
    this.chunks.clear();
    this.routeBases.clear(); this.dups.clear();
    this.alignmentIds.clear();
    this.learnRoutes();
  }

  private terminalTrack(motion: TerminalRail) {
    let cached = this.terminalAlignments.get(motion.points);
    if (cached === undefined) {
      const pts = motion.points.map(([lon, lat]): [number, number] => this.project(lon, lat));
      const source = new Line(pts);
      const heading = motion.direction === 1 ? 70 : 250;
      const fit = pts.map(([x, z]) => this.eastTrack?.(x, z, heading) ?? this.tracks.locate(x, z, heading));
      cached = null;
      if (fit.every((p): p is NonNullable<typeof p> => !!p)) {
        const berth = source.length * motion.berthFraction;
        // At the berth use the same fitted rail as the scheduled train. Leave its axis gradually
        // before the switch, while keeping the OSM crossover and far reversal untouched.
        const line = new Line(pts.map(([x, z], i) => {
          const f = Math.max(0, Math.min(1, (berth + 115 - source.cum[i]) / 35));
          const weight = f * f * (3 - 2 * f);
          const p = fit[i], q = p.al.line.at(p.s);
          const offset = p.dir * (p.al.trackOffset ?? MARTA_TRACK_OFFSET);
          return [x + (q.x - q.nx * offset - x) * weight, z + (q.z - q.nz * offset - z) * weight];
        }));
        const al: Alignment = {
          line, trackOffset: 0,
          elev: s => {
            const v = line.vertexAt(s), i = Math.floor(v);
            const a = fit[i], b = fit[i + 1];
            const y = a.al.elev(a.s);
            return b ? y + (b.al.elev(b.s) - y) * (v - i) : y;
          },
          openToSky: () => true,
          visibleInStation: () => true,
          coverAt: () => 'open',
          formAt: s => {
            const p = fit[Math.floor(line.vertexAt(s))];
            return p.al.formAt?.(p.s);
          },
        };
        cached = { al, source };
      }
      this.terminalAlignments.set(motion.points, cached);
    }
    if (!cached) return;
    const { al, source } = cached;
    const vertex = source.vertexAt(source.length * motion.fraction);
    const i = Math.min(al.line.cum.length - 2, Math.floor(vertex));
    const s = al.line.cum[i] + (vertex - i) * (al.line.cum[i + 1] - al.line.cum[i]);
    return { al, s, dir: motion.direction };
  }

  private car(trainId: string, color: string, role: number, placement?: { name: string; clipped?: string; plane?: THREE.Plane }) {
    const key = color + role + (placement?.clipped ? placement.name + placement.clipped : '');
    let pool = this.pools.get(key);
    if (!pool) {
      pool = { material: cq400Material(color, { value: role }, this.night, placement?.plane ? [...this.clip, placement.plane] : this.clip), meshes: [], count: 0 };
      this.pools.set(key, pool);
    }
    const slot = pool.count++;
    let mesh = pool.meshes[slot];
    if (!mesh) {
      const cab = role !== 0;
      const geometryKey = color + cab;
      mesh = new THREE.Mesh(this.geometry(color, cab), pool.material);
      mesh.receiveShadow = true; // moving stock receives the City's cached static shadows
      mesh.userData.cityTrains = true; // ghosts: this source x-rays its own cars
      pool.meshes.push(mesh);
      this.group.add(mesh);
    }
    mesh.userData.trainId = trainId;
    mesh.visible = true;
    return mesh;
  }

  private geometry(color: string, cab: boolean) {
    const geometryKey = color + cab;
    let geometry = this.geometries.get(geometryKey);
    if (!geometry) {
      geometry = cq400Geometry({ cab, u0: 0, u1: 1 }, color);
      this.geometries.set(geometryKey, geometry);
    }
    return geometry;
  }

  /** Any built car of this kind (positions match across line colours), else this train's own. */
  private anyGeometry(color: string, cab: boolean) {
    for (const [k, g] of this.geometries) if (k.endsWith(String(cab))) return g;
    return this.geometry(color, cab);
  }

  /** One ghost car: `local` is the car's pose in this group's space; `clip` a world plane or null. */
  private ghostCar(color: string, cab: boolean, local: THREE.Matrix4, level: number, clip: THREE.Vector4 | null) {
    const g = this.ghosts;
    if (!g) return;
    const batch = g.batch(cab ? 'cq400 cab' : 'cq400 middle', () => this.anyGeometry(color, cab), this.ghostClipPlanes, cab ? 64 : 192);
    if (batch.add(this.ghostMatrix.multiplyMatrices(this.group.matrixWorld, local), level, clip)) this.ghostCars++;
  }

  /** The x-rayed train's centreline: each car's ends at mid-height, in world space. */
  /** Whether `a`'s hidden track runs (80% of it, within 8 m) along `b`'s line: the same tunnel. */
  private dups = new Map<Alignment, Map<Alignment, boolean>>();
  private duplicates(a: Alignment, b: Alignment) {
    let row = this.dups.get(a);
    if (!row) this.dups.set(a, row = new Map());
    let dup = row.get(b);
    if (dup === undefined) {
      let total = 0, near = 0;
      for (let s = 0; s <= a.line.length; s += 25) {
        if (!ghostHidden(a, s)) continue;
        const p = a.line.at(s);
        total++;
        // Near a hidden stretch of b: an open stretch beside it draws no dashes to stand in for a's.
        const n = nearestOnLine(b.line, p.x, p.z);
        if (n.d < 8 && ghostHidden(b, n.s)) near++;
      }
      row.set(b, dup = total > 0 && near / total >= 0.8);
    }
    return dup;
  }

  /**
   * The track continuing `al` past its end at `sc` (beyond 0 or its length): the one located there,
   * else the nearest track of the other kind within 20 m, running with the car (a join beside the end,
   * not on it: Civic Center, either way: drawn to ghost-only, or ghost-only back to drawn).
   */
  private continuation(al: Alignment, sc: number, heading: number): { al: Alignment; s: number; dir: 1 | -1 } | undefined {
    const len = al.line.length, end = al.line.at(sc < 0 ? 0 : len), over = sc < 0 ? sc : sc - len;
    const x = end.x + end.dx * over, z = end.z + end.dz * over;
    const alt = this.tracks.locate(x, z, heading);
    if (alt && alt.al !== al) return alt;
    const a = heading * Math.PI / 180, hx = Math.sin(a), hz = -Math.cos(a);
    let best: { al: Alignment; s: number; dir: 1 | -1 } | undefined, bd = 20;
    const ghostOnly = !!(al as { ghostOnly?: boolean }).ghostOnly;
    for (const g of ghostOnly ? this.drawnAlignments : this.ghostAlignments) {
      if (g === al) continue;
      const n = nearestOnLine(g.line, x, z);
      if (n.d >= bd) continue;
      const p = g.line.at(n.s), along = hx * p.dx + hz * p.dz;
      // Only a track running with the car, as locate requires: not a tunnel crossing it.
      if (Math.abs(along) < 0.65) continue;
      bd = n.d;
      best = { al: g, s: n.s, dir: along >= 0 ? 1 : -1 };
    }
    return best;
  }

  /** A car's ghost pose on its alignment's profile (track-local), a fresh matrix. */
  private profilePose(al: Alignment, sc: number, dir: number, rear: boolean) {
    const prof = this.profile(al), p = al.line.at(sc), q = al.line.at(sc + dir * 4);
    const goff = dir * (al.trackOffset ?? prof.half(sc));
    const goff2 = dir * (al.trackOffset ?? prof.half(sc + dir * 4));
    this.ghostPos.set(p.x - p.nx * goff, prof.elev(sc) + 0.55, p.z - p.nz * goff);
    this.direction.set(q.x - q.nx * goff2, prof.elev(sc + dir * 4) + 0.55, q.z - q.nz * goff2);
    this.ghostQuat.setFromRotationMatrix(this.orientation.lookAt(this.direction, this.ghostPos, THREE.Object3D.DEFAULT_UP));
    if (rear) this.ghostQuat.multiply(CityTrains.TURN);
    return this.orientation.compose(this.ghostPos, this.ghostQuat, CityTrains.ONE).clone();
  }
  /** Dev only: when set, each frame's ghost-only car poses (world) by train. */
  devPoses: Map<string, { i: number; m: THREE.Matrix4; cover: string | null }[]> | null = null;

  private xrayPoint(local: THREE.Matrix4) {
    pushCarEnds(this.xrayPoints, this.ghostMatrix.multiplyMatrices(this.group.matrixWorld, local), CAR_LENGTH / 2, 1.9);
  }

  /**
   * The whole underground route of an alignment as ghost track (Sam, 2026-11-28): both tracks along
   * every hidden span, portal to portal. Dash matrices are built once per alignment; their codes fade
   * with distance from the eye and are recomputed only when the eye moves to another 40 m cell. The
   * selected train's route draws a step stronger. Its stations' platforms come with it.
   */
  private ghostRoute(al: Alignment, strong: boolean) {
    let base = this.routeBases.get(al);
    if (!base) {
      const prof = this.profile(al);
      const { pitch, dash } = ROUTE_DASH;
      const ms: number[] = [], ps: number[] = [];
      const b = this.reach;
      for (let t = 0; t <= al.line.length; t += pitch) {
        if (!ghostHidden(al, t)) continue;
        const p = al.line.at(t);
        for (const side of [1, -1]) {
          const off = side * prof.half(t);
          const x = p.x - p.nx * off, z = p.z - p.nz * off;
          if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
          this.ghostPos.set(x, prof.elev(t), z);
          this.ghostQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(p.dx, p.dz));
          this.orientation.compose(this.ghostPos, this.ghostQuat, this.direction.set(1, 1, dash));
          const e = this.ghostMatrix.multiplyMatrices(this.group.matrixWorld, this.orientation).elements;
          ms.push(...e);
          ps.push(e[12], e[13], e[14]);
        }
      }
      base = { m: new Float32Array(ms), p: new Float32Array(ps), n: ps.length / 3 };
      this.routeBases.set(al, base);
    }
    const cell = `${Math.round(this.eye.x / ROUTE_CELL)}:${Math.round(this.eye.y / ROUTE_CELL)}:${Math.round(this.eye.z / ROUTE_CELL)}`;
    const key = `r${this.chunkEpoch}:${this.alignmentId(al)}:${cell}:${strong ? 1 : 0}`;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const ls = new Float32Array(base.n);
      for (let k = 0; k < base.n; k++) {
        const d = Math.hypot(base.p[3 * k] - this.eye.x, base.p[3 * k + 1] - this.eye.y, base.p[3 * k + 2] - this.eye.z);
        ls[k] = routeLevel(d, strong) / GHOST_SCALE;
      }
      chunk = { m: base.m, l: ls, n: base.n };
      if (this.chunks.size > 256) this.chunks.clear();
      this.chunks.set(key, chunk);
    }
    this.frameTrack.push(chunk);
    this.frameTrackKey.push(key);
    for (const st of this.profile(al).stations) {
      // By station level: two routes' alignments through one tunnel share its platforms.
      if (this.platformsShown.has(st.station)) continue;
      this.platformsShown.add(st.station);
      this.ghostPlatforms(al, st);
    }
  }

  /** One station level's platforms as ghost segments: the island between the tracks, the side
   * platforms outside them, each following the (parted) track. Code one above a train at that depth.
   * Static: built once, then reused. */
  private ghostPlatforms(al: Alignment, st: PlacedStation) {
    if (!this.ghosts) return;
    const key = `p${this.chunkEpoch}:${this.alignmentId(al)}:${st.s.toFixed(1)}:${st.station.level}`;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      const prof = this.profile(al);
      // Segments overlap a little: a seam between two of the same code draws no line.
      const seg = 6, gap = -0.1;
      // One code for the whole platform, from its depth at the centre: a profile that slopes along it
      // (no sourced depth) must not draw a line across it wherever the depth class steps.
      const level = platformLevel(prof.elev(st.s) - (al.referenceY?.(st.s) ?? 0)) / GHOST_SCALE;
      const ms: number[] = [], ls: number[] = [];
      for (let t = st.s - st.half + seg / 2; t <= st.s + st.half - seg / 2 + 1e-6; t += seg) {
        if (!ghostHidden(al, t)) continue;
        const p = al.line.at(t);
        const half = prof.half(t), rail = prof.elev(t);
        const pieces: [number, number][] = [];
        if (st.island > 0) pieces.push([0, Math.max(1, 2 * half - 3.4)]);
        if (st.side > 0) pieces.push([half + 1.7 + st.side / 2, st.side], [-(half + 1.7 + st.side / 2), st.side]);
        for (const [o, width] of pieces) {
          this.lateral.set(p.nx, 0, p.nz).multiplyScalar(width);
          this.along.set(p.dx, 0, p.dz).multiplyScalar(seg - gap);
          // A deck from just over the rail to the car's floor (1.1 m).
          this.orientation.makeBasis(this.lateral, THREE.Object3D.DEFAULT_UP, this.along).setPosition(p.x - p.nx * o, rail + 0.6, p.z - p.nz * o);
          ms.push(...this.ghostMatrix.multiplyMatrices(this.group.matrixWorld, this.orientation).elements);
          ls.push(level);
        }
      }
      chunk = this.keep(key, ms, ls);
    }
    this.platformSegments += chunk.n;
    this.framePlatforms.push(chunk);
    this.framePlatformKey.push(key);
  }

  /** Cache a built chunk (cleared when it grows large, or when the track or the group moves). */
  private keep(key: string, ms: number[], ls: number[]): GhostChunk {
    if (this.chunks.size > 256) this.chunks.clear();
    const chunk = { m: new Float32Array(ms), l: new Float32Array(ls), n: ls.length };
    this.chunks.set(key, chunk);
    return chunk;
  }

  private alignmentId(al: Alignment) {
    let id = this.alignmentIds.get(al);
    // Never reused: a replaced alignment's chunks must not match its successor's keys.
    if (id === undefined) this.alignmentIds.set(al, id = this.nextAlignmentId++);
    return id;
  }

  /** A pool ahead of the lead cab on its own track, only where that track shows (not in tunnels). */
  private light(al: Alignment, sc: number, dir: number, off: number) {
    const lights = this.lights;
    if (!lights?.active) return;
    const s0 = sc + dir * CAR_LENGTH / 2, s1 = s0 + dir * POOL.rail.length;
    // Exact track cover at both ends (carInDaylight judges a whole car, which is too lenient here).
    if (!trackVisible(al, s0) || !trackVisible(al, s1)) return;
    const a = al.line.at(s0), b = al.line.at(s1), box = this.bounds;
    const ax = a.x - a.nx * off, az = a.z - a.nz * off, bx = b.x - b.nx * off, bz = b.z - b.nz * off;
    if (bx < box.minX || bx > box.maxX || bz < box.minZ || bz > box.maxZ) return;
    // The car stands 0.55 m above the alignment, on the rail heads; the pool lies just over them.
    // Track coordinates are the group's; the pool batch is in world space.
    this.group.updateWorldMatrix(true, false);
    const near = this.poolNear.set(ax, al.elev(s0) + 0.57, az).applyMatrix4(this.group.matrixWorld);
    if (!lights.inRange(near.x, near.y, near.z)) return;
    const far = this.poolFar.set(bx, al.elev(s1) + 0.57, bz).applyMatrix4(this.group.matrixWorld);
    lights.add(near.x, near.y, near.z, far.x, far.y, far.z, POOL.rail.width, POOL.rail.power);
  }

  update(states: TrainState[], darkness: number) {
    this.night.value = darkness;
    this.surfaceCars = 0;
    this.ghostCars = 0;
    this.platformSegments = 0;
    this.platformsShown.clear();
    this.frameTrack.length = this.frameTrackKey.length = 0;
    this.ghostedRoutes.clear();
    this.strongRoutes.clear();
    this.devPoses?.clear();
    this.framePlatforms.length = this.framePlatformKey.length = 0;
    if (this.ghosts) {
      this.group.updateWorldMatrix(true, false);
      // Chunks hold world matrices: a group that moved invalidates them.
      if (!this.chunkWorld.equals(this.group.matrixWorld)) { this.chunks.clear(); this.routeBases.clear(); this.dups.clear(); this.chunkWorld.copy(this.group.matrixWorld); this.chunkEpoch++; }
    }
    this.xrayPoints.length = 0;
    this.centres.clear();
    this.followPoses.length = 0;
    if (this.followId) this.group.updateWorldMatrix(true, false);
    for (const p of this.pools.values()) p.count = 0;
    // Trains are placed out to the ghost-only tunnel's reach; only drawn track carries cars.
    const b = this.reach;
    if (this.ghosts) this.group.updateWorldMatrix(true, false);
    for (const t of states) {
      const color = this.colors.get(t.routeId);
      if (!color || !this.manifest.profiles[t.pathId]) continue;
      const [x, z] = this.project(t.lon, t.lat);
      const units = Math.max(1, Math.round(t.lengthM.value / CAR_LENGTH));
      const pitch = CAR_LENGTH + CAR_GAP;
      const pad = units * pitch / 2;
      if (x < b.minX - pad || x > b.maxX + pad || z < b.minZ - pad || z > b.maxZ + pad) continue;
      const track = t.terminalRail ? this.terminalTrack(t.terminalRail) : this.eastTrack?.(x, z, t.heading) ?? this.tracks.locate(x, z, t.heading);
      // Live positions are drawn as reported; only timetable positions (scheduled, or inferred
      // from an expired timetable) berth at a platform.
      const berth = t.s.tier !== 'live'
        ? berthShift(t.s.value, units * pitch - CAR_GAP, this.berths.get(t.pathId)) * (t.terminalRail?.berthWeight ?? 1) : 0;
      if (track) {
        const c = track.al.line.at(track.s + track.dir * berth), o = track.dir * (track.al.trackOffset ?? MARTA_TRACK_OFFSET);
        this.viewSphere.center.set(c.x - c.nx * o, 0, c.z - c.nz * o).applyMatrix4(this.group.matrixWorld);
        this.centres.set(t.id, { x: this.viewSphere.center.x, z: this.viewSphere.center.z });
      }
      const mapped = this.cut?.paths.get(t.pathId);
      const xray = this.ghosts !== null && t.id === this.xrayId;
      // A train out of view draws no ghost, window or platforms (its draws would show nothing).
      this.viewSphere.center.set(x, -10, z).applyMatrix4(this.group.matrixWorld);
      // The train and its track window's farthest reach, so a window in view keeps its train's ghosts.
      // A platform its window reaches can stand half a platform beyond the window's end.
      this.viewSphere.radius = pad + TRACK_WINDOW.max + 30 + PLATFORM_REACH;
      const inView = xray || !this.view || this.view.intersectsSphere(this.viewSphere);
      const ghostsBefore = this.ghostCars;
      // The consist's extent along its track (no longer drawn as a window; kept for berth readouts).
      let ghostFrom = Infinity, ghostTo = -Infinity;
      for (let i = 0; i < units; i++) {
        // The Map symbol is centred on the source position. Both ends can straddle a portal.
        const offset = ((units - 1) / 2 - i) * pitch;
        const role = i === 0 ? 1 : i === units - 1 ? -1 : 0;
        const placement = mapped?.routeId === t.routeId ? mapped.car(t.s.value, offset) : undefined;
        if (placement) {
          if (t.id === this.followId) this.keepPose(i, placement.x, placement.z, placement.dx, placement.dz);
          const car = this.car(t.id, color, role, placement);
          car.userData.consistIndex = i;
          car.userData.daylight = 1; // its mouth's clipping plane says how much shows
          car.position.set(placement.x, this.cut!.treadY, placement.z);
          this.direction.set(placement.x + placement.dx, this.cut!.treadY, placement.z + placement.dz);
          car.quaternion.setFromRotationMatrix(this.orientation.lookAt(this.direction, car.position, car.up));
          if (i >= units / 2) car.rotateY(Math.PI);
          this.surfaceCars++;
          // Only the selected train draws as a ghost (Sam, 2026-11-29: no ambient ghosts).
          if (this.ghosts && xray && inView) {
            car.updateMatrix();
            // Past its mouth's clipping plane a car is in tunnel: ghost that part (the plane, flipped).
            const pl = placement.plane;
            const clip = !xray && pl ? this.ghostClip.set(-pl.normal.x, -pl.normal.y, -pl.normal.z, -pl.constant) : null;
            this.ghostCar(color, role !== 0, car.matrix, xray ? GHOST.xrayTrain : GHOST.tunnel, clip);
            if (xray) this.xrayPoint(car.matrix);
            if (pl && track) {
              // Its track window runs on the located track, like the cars still in tunnel.
              const sc = track.s + track.dir * (offset + berth);
              ghostFrom = Math.min(ghostFrom, sc - CAR_LENGTH / 2);
              ghostTo = Math.max(ghostTo, sc + CAR_LENGTH / 2);
            }
          }
          if (i === 0 && this.lights?.active && this.lights.inRange(placement.x, this.cut!.treadY, placement.z)) {
            // The cut's tread is level; aim along the car's own heading, which leads in the travel direction.
            const n = Math.hypot(placement.dx, placement.dz) || 1, fx = placement.dx / n, fz = placement.dz / n;
            const y = this.cut!.treadY + 0.1, nx = placement.x + fx * CAR_LENGTH / 2, nz = placement.z + fz * CAR_LENGTH / 2;
            this.group.updateWorldMatrix(true, false);
            const near = this.poolNear.set(nx, y, nz).applyMatrix4(this.group.matrixWorld);
            const far = this.poolFar.set(nx + fx * POOL.rail.length, y, nz + fz * POOL.rail.length).applyMatrix4(this.group.matrixWorld);
            this.lights.add(near.x, near.y, near.z, far.x, far.y, far.z, POOL.rail.width, POOL.rail.power);
          }
          continue;
        }
        if (!track) {
          // No track to place it on (past the drawn lines' ends): follow keeps the consist along
          // the source heading, so its aim doesn't step back to the train's middle.
          if (t.id === this.followId) {
            const a = t.heading * Math.PI / 180, hx = Math.sin(a), hz = -Math.cos(a);
            this.keepPose(i, x + hx * (offset + berth), z + hz * (offset + berth), hx, hz);
          }
          continue;
        }
        const { al: al0, s, dir: dir0 } = track;
        let al = al0, dir = dir0, sc = s + dir0 * (offset + berth);
        // A car past its own alignment's end, where two tunnels meet (downtown's and the North Line's
        // under Civic Center), is placed on whichever alignment runs where it is.
        if (this.ghostAlignments.length && (sc < 0 || sc > al0.line.length)) {
          const alt = this.continuation(al0, sc, t.heading);
          if (alt) { al = alt.al; dir = alt.dir; sc = alt.s; }
        }
        if (t.id === this.followId) {
          // Past an alignment's end, carry on along its tangent rather than stick there.
          const p = al.line.at(sc), over = sc - Math.min(al.line.length, Math.max(0, sc)), off = dir * (al.trackOffset ?? MARTA_TRACK_OFFSET);
          this.keepPose(i, p.x - p.nx * off + p.dx * over, p.z - p.nz * off + p.dz * over, p.dx * dir, p.dz * dir);
        }
        // Every car counts toward the window, so a train nearing a portal brings its faint far end
        // into the tunnel first: the dashes fade in ahead of it rather than appear at the mouth.
        if (al === al0) {
          ghostFrom = Math.min(ghostFrom, sc - CAR_LENGTH / 2);
          ghostTo = Math.max(ghostTo, sc + CAR_LENGTH / 2);
        }
        const drawn = !(al as { ghostOnly?: boolean }).ghostOnly && carInDaylight(al, sc);
        // Past this alignment's end, where ghost-only tunnel continues it (Civic Center), the end
        // reads hidden as the tunnel there does, so a car straddling the join isn't clipped.
        const len = al.line.length;
        const cover = !this.ghosts ? null : this.ghostAlignments.length && (sc - CAR_LENGTH / 2 < 0 || sc + CAR_LENGTH / 2 > len)
          ? carCover(al, sc, u => {
            if (u >= 0 && u <= len) return ghostHidden(al, u);
            const alt = this.continuation(al, u, t.heading);
            return !!alt && ghostHidden(alt.al, alt.s);
          })
          : carCover(al, sc);
        // Dev: every ghost-only car's profile pose, hidden or not (the portal seam check).
        if (this.devPoses && (al as { ghostOnly?: boolean }).ghostOnly) {
          let list = this.devPoses.get(t.id);
          if (!list) this.devPoses.set(t.id, list = []);
          list.push({ i, m: this.profilePose(al, sc, dir, i >= units / 2).premultiply(this.group.matrixWorld), cover: cover?.kind ?? null });
        }
        if (!drawn && !(cover && cover.kind !== 'open')) continue;
        const p = al.line.at(sc);
        const off = dir * (al.trackOffset ?? MARTA_TRACK_OFFSET);
        const cx = p.x - p.nx * off, cz = p.z - p.nz * off;
        const edge = al.trackOffset === 0 ? this.eastClip?.(cx, cz) : undefined;
        if (edge === null) continue;
        if (cx < b.minX - CAR_LENGTH / 2 || cx > b.maxX + CAR_LENGTH / 2 ||
            cz < b.minZ - CAR_LENGTH / 2 || cz > b.maxZ + CAR_LENGTH / 2) continue;
        const q = al.line.at(sc + dir * 4);
        this.ghostPos.set(cx, al.elev(sc) + 0.55, cz);
        this.direction.set(q.x - q.nx * off, al.elev(sc + dir * 4) + 0.55, q.z - q.nz * off);
        // Both points are in track-local coordinates, including in terrain-anchored groups.
        this.ghostQuat.setFromRotationMatrix(this.orientation.lookAt(this.direction, this.ghostPos, THREE.Object3D.DEFAULT_UP));
        if (i >= units / 2) this.ghostQuat.multiply(CityTrains.TURN); // the rear half faces back, as rotateY(π)
        if (cover && xray && inView) {
          // The ghost rides its alignment's estimated profile: deeper toward a station, parted at an
          // island. Both are held for a car length inside every mouth, so a straddling car's ghost
          // half keeps the drawn car's pose.
          const gy = this.profile(al).elev(sc);
          const local = this.profilePose(al, sc, dir, i >= units / 2);
          // Back to the drawn car's pose for the car itself, below.
          this.ghostPos.set(cx, al.elev(sc) + 0.55, cz);
          this.direction.set(q.x - q.nx * off, al.elev(sc + dir * 4) + 0.55, q.z - q.nz * off);
          this.ghostQuat.setFromRotationMatrix(this.orientation.lookAt(this.direction, this.ghostPos, THREE.Object3D.DEFAULT_UP));
          if (i >= units / 2) this.ghostQuat.multiply(CityTrains.TURN);
          let clip: THREE.Vector4 | null = null;
          if (cover.kind === 'straddle' && !xray) {
            // Keep the hidden side of the mouth: the open part is the drawn car.
            const m = al.line.at(cover.mouth);
            const nx = cover.ahead ? m.dx : -m.dx, nz = cover.ahead ? m.dz : -m.dz;
            const w = this.direction.set(m.x - m.nx * off, 0, m.z - m.nz * off).applyMatrix4(this.group.matrixWorld);
            const n = this.ghostPos.set(nx, 0, nz).transformDirection(this.group.matrixWorld);
            clip = this.ghostClip.set(n.x, n.y, n.z, -n.dot(w));
            this.ghostPos.set(cx, al.elev(sc) + 0.55, cz);
          }
          this.ghostCar(color, role !== 0, local, xray ? GHOST.xrayTrain : tunnelLevel(gy - (al.referenceY?.(sc) ?? 0)), clip);
          if (xray) this.xrayPoint(local);
        }
        if (!drawn) continue;
        const car = this.car(t.id, color, role, edge ? { name: 'east', clipped: String(edge.constant), plane: edge } : undefined);
        car.userData.consistIndex = i;
        car.userData.daylight = daylightShare(al, sc);
        car.position.copy(this.ghostPos);
        car.quaternion.copy(this.ghostQuat);
        this.surfaceCars++;
        if (i === 0) this.light(al, sc, dir, off);
      }
      if (track) {
        let set = this.routeAlignments.get(t.routeId);
        if (!set) this.routeAlignments.set(t.routeId, set = new Set());
        set.add(track.al);
      }
      // The selected train always brings its route (even from open track past a portal), a step stronger.
      // Its route shows with it, from wherever it is; no route shows for an unselected train.
      if (xray) { this.ghostedRoutes.add(t.routeId); this.strongRoutes.add(t.routeId); }
    }
    for (const p of this.pools.values()) {
      for (let i = p.count; i < p.meshes.length; i++) p.meshes[i].visible = false;
    }
    // Each ghosted route's whole underground track, with its platforms (the selected train's stronger).
    if (this.ghosts) {
      const drawn = new Map<Alignment, boolean>();
      for (const route of this.ghostedRoutes) for (const al of this.routeAlignments.get(route) ?? [])
        drawn.set(al, (drawn.get(al) ?? false) || this.strongRoutes.has(route));
      // One copy of each tunnel: where two routes' alignments run along one another (within 8 m for
      // 80% of the hidden track), only the first draws. Red's and Gold's downtown shapes run 10-13 m
      // apart, so each keeps its own dashes under its own trains.
      const kept: { al: Alignment; strong: boolean }[] = [];
      for (const [al, strong] of [...drawn].sort((a, b) => Number(b[1]) - Number(a[1]))) {
        const twin = kept.find(k => this.duplicates(al, k.al));
        if (twin) twin.strong ||= strong; else kept.push({ al, strong });
      }
      for (const { al, strong } of kept) this.ghostRoute(al, strong);
    }
    // The routes and platforms in one copy each; an unchanged set uploads nothing.
    if (this.ghosts && this.frameTrack.length) this.ghosts.track(this.ghostClipPlanes).setChunks(this.frameTrackKey.join(','), this.frameTrack);
    if (this.ghosts && this.framePlatforms.length) this.ghosts.platforms(this.ghostClipPlanes).setChunks(this.framePlatformKey.join(','), this.framePlatforms);
  }
}
