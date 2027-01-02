import * as THREE from 'three';
import { nextFrame } from '../core/slice';
import { addSection, bounds, midtownRows, southRows, eastRows, isWhiteRow, isEastRow, standsFree, neighbors, connect, disconnect, joins, type Area, type Board, type BrookwoodGrid, type Direction, type PrepareRow, type ReadyRows, type Section, type TrafficArea } from '../square-board/sections';
import type { TerrainQuality } from '../terrain/surface';
import { ahead, BuildTurns, zoomAhead, type Rank } from './stream/scheduler';
import { PAL } from '../vignette/world';

export const northStudyBounds = bounds.r16;
/** Every board's rectangle, for the streaming driver (city/stream/stream-city.ts). */
export { createEastFar, rowsOnScreen, type EastFar } from './east-far';
export { highEastRows } from './stream/stream-city';
export { bounds as boardBounds, isSouthRow, isEastRow, standsFree, eastRows, neighbors as boardNeighbors };
export { eastView, screenShares } from './stream/east-view';
import { isSouthRow } from '../square-board/sections';
/**
 * The longest orbit at which having R16 in view counts as looking north. Both full-board frames
 * stand farther back, so an ordinary visit leaves R16 unloaded until the camera comes in
 * northward, a destination lies inside it, or Show full board asks for it.
 */
export const northLookM = 5000;
export const looksNorth = (orbitM: number, inView: () => boolean) => orbitM <= northLookM && inView();
/** The camera as the north-row gate reads it. */
export interface NorthView { orbitM: number; inView: () => boolean }
/** A vehicle this close to an unmounted row loads it, so a follow has ground to run onto. */
const seekMarginM = 600;
/** The orbit target this close to a south or east row loads it. */
const rowReachM = 300;
/** A speculative build the camera stopped heading for before its turn: dropped, not failed. */
const dropped = new Error('prefetch no longer wanted');
/** A prefetched board is held this long after the camera was last heading for it. */
const prefetchHoldMs = 3000;
/** A section whose prefetch failed isn't prefetched again this soon (arriving still loads it). */
const prefetchRetryMs = 30000;
/** A seek older than this no longer holds a board for streaming (the follow ended). */
const seekFreshMs = 5000;

/**
 * The full-board view: a 15° bearing and 35° tilt, far enough back to hold the board from
 * `north` to its south edge with margins, or its width in a tall window. Framed to the loaded
 * edge, R16's far tip can show as bare table until the row loads (Sam, 25 November).
 */
export function fullBoardFrame(south: number, north: number, midtown: boolean, aspect: number) {
  const a = Math.max(.25, aspect);
  return {
    azimuth: -15, tilt: 35,
    distance: midtown ? Math.max((south - north) * 2.95, 11700 / a) : Math.max(9200, 9600 / a),
    targetZ: (south + north) / 2,
  };
}

const boardIds = Object.keys(bounds) as Board[];
type Rect = Area['bounds'];
type Point = { x: number; z: number };
// Lowest 5 m ground node is 239.9 m NAVD88 on the station row. Keep the tabletop below it.
export const midtownBaseNavd88M = 234;
export const summitDowntown = '30306c74-51c3-4ae2-9a93-11f9341f87ee';
export const summitNorth = 'osm:way:39449002';

function inside(b: Rect, x: number, z: number, pad = 0) {
  return x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad;
}

/** Cold links and searches use the same dependencies as approach(). Band and
 * corner build together. S1 and S11 stand one board back from their parent. */
export function cameraChain(x: number, z: number): Board[] {
  const id = boardIds.find(id => inside(bounds[id], x, z));
  if (!id || id === 'downtown') return [];
  const path: Board[] = [];
  let row: Board = id;
  while (row !== 'downtown') {
    if (row === 'king' || row === 'auburn') return row === 'king' ? ['king', ...path] : ['king', 'auburn', ...path];
    for (const side of ['north', 'south'] as const) {
      if (row === `${side}-band` || row === `${side}-corner`) return [`${side}-band`, `${side}-corner`, ...path];
    }
    path.unshift(row);
    row = isEastRow(row) ? eastStem(row) : neighbors[row][0];
  }
  return path;
}

function eastStem(id: Board) {
  return standsFree(id) ? neighbors[neighbors[id][0]][0] : neighbors[id][neighbors[id].length - 1];
}

/** Let the browser start the existing fetches. No decoded payload, extra
 * cache or ticket in City. ReadWatch still owns each read and its timeout. */
export function preloadChain(root: string, chain: readonly Board[], signal: AbortSignal) {
  if (signal.aborted || !chain.length) return;
  const links = chain.flatMap(id => {
    const path = id === 'king' ? 'king-memorial' : id === 'auburn' ? 'sweet-auburn' : 'square-board/' + id;
    // The far form can consume R16 context before the detailed row asks.
    const files = id === 'r16' ? ['ground.json', 'ground.i16'] : ['ground.json', 'ground.i16', 'context.json'];
    return files.map(name => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'fetch';
      link.crossOrigin = 'anonymous';
      link.fetchPriority = 'low';
      link.href = root + '/scene/' + path + '/' + name;
      document.head.append(link);
      return link;
    });
  });
  signal.addEventListener('abort', () => links.forEach(link => link.remove()), { once: true });
}

export function nearSection(direction: Direction, x: number, z: number) {
  return inside(bounds[`${direction}-band`], x, z, 100) ||
    inside(bounds[`${direction}-corner`], x, z, 100);
}

export function nearestPoint(rects: Iterable<Rect>, x: number, z: number): Point {
  let best = { x, z }, distance = Infinity;
  for (const b of rects) {
    if (inside(b, x, z)) return { x, z };
    const px = THREE.MathUtils.clamp(x, b.minX, b.maxX), pz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
    const d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < distance) { distance = d; best = { x: px, z: pz }; }
  }
  return best;
}

// Outer edges of the mounted rows. Canopy clips here so crowns never hang over the bare table.
export function mountedBounds(rects: Rect[]): Rect {
  return {
    minX: Math.min(...rects.map(r => r.minX)), maxX: Math.max(...rects.map(r => r.maxX)),
    minZ: Math.min(...rects.map(r => r.minZ)), maxZ: Math.max(...rects.map(r => r.maxZ)),
  };
}

/** One area's clip behind ?east=1, where the footprint is no rectangle: the mounted extent east and
 * west within the area's own north-south span, and north and south within its own east-west span.
 * So an east row opens its parent's edge without opening the edges of the rows above and below. */
export function spanClip(own: Rect, rects: Rect[]): Rect {
  const across = mountedBounds([own, ...rects.filter(r => r.minZ < own.maxZ && r.maxZ > own.minZ)]);
  const along = mountedBounds([own, ...rects.filter(r => r.minX < own.maxX && r.maxX > own.minX)]);
  return { minX: across.minX, maxX: across.maxX, minZ: along.minZ, maxZ: along.maxZ };
}

// Every horizontal slice of the mounted footprint touches the west side of downtown.
// Trace the right edge where its width changes; the lip follows the actual mounted tiles.
export function mosaicPlinth(rects: Rect[], bottom: number) {
  const lip = 8;
  const west = Math.min(...rects.map(b => b.minX)) - lip;
  const levels = [...new Set(rects.flatMap(b => [b.minZ - lip, b.maxZ + lip]))].sort((a, b) => a - b);
  const shape = new THREE.Shape();
  shape.moveTo(west, -levels[0]);
  let lastEast = west;
  for (let i = 1; i < levels.length; i++) {
    const mid = (levels[i - 1] + levels[i]) / 2;
    // Bridge a gap under a standalone Midtown row only as far as its own lip.
    const span = rects.filter(b => mid >= b.minZ - lip && mid <= b.maxZ + lip);
    const east = span.length ? Math.max(...span.map(b => b.maxX)) + lip : lastEast;
    if (east !== lastEast) shape.lineTo(east, -levels[i - 1]);
    shape.lineTo(east, -levels[i]);
    lastEast = east;
  }
  shape.lineTo(west, -levels[levels.length - 1]); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 6, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  const base = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: PAL.walnut }));
  base.position.y = bottom - 6; base.receiveShadow = true;
  return base;
}

declare const __CITY_STRIP__: boolean;
export class SquareMosaic {
  declare bridge?: import('./tiles/bridge').Bridge;
  /** `south`: load the south band's rows when wanted (streaming: on unless ?stream=0).
   * `east`: load the east strip's rows too (?east=1, with streaming). */
  constructor(private readonly dataRoot: string, readonly midtown = false, private readonly brookwood?: BrookwoodGrid,
    private readonly beginRow?: (direction: Section) => { prepare: PrepareRow; validate?: () => void; groundTrial?: import('./half-far-ground').HalfFarGround }, readonly south = false, readonly east = false) {
    // The scheduler is part of streaming (which is what loads south rows): without it
    // every section builds as soon as its files are in, as before.
    this.turns = south ? new BuildTurns() : undefined;
  }
  private readonly turns?: BuildTurns;
  /** Share the west preload with the far S1 deck before publishing near S1. */
  ensureWest?: () => Promise<void>;
  /** Asked before an east row is requested; false holds the build (StreamCity.mayBuildEast). */
  eastGate?: (id: Board | null, target: Point, record?: boolean) => boolean;
  /** City's last word before a built section joins (it compiles the section's shaders). */
  beforeMount?: ReadyRows;
  /** True while a second east row has still to leave; R16 and row 1 hold their build turn for it (StreamCity.rowToLeave). */
  rowLeaving?: () => boolean;
  /** The east row the camera's view calls for (StreamCity.seenEastRow): it loads like one the target reaches. */
  eastSeen?: (target: Point) => string | null;
  private seenRow: string | null = null;
  /** East rows the gate is holding back: a follow into one is still arriving (pending()). */
  private readonly deferredEast = new Set<Board>();
  /** Ask again from the newest request, e.g. once an eviction that held an east build is done. */
  rerun() { this.latest?.(); }
  /** City sets this while the opening holds other areas back: nothing is prefetched then. */
  prefetchPaused = false;
  /** Boards the camera is heading for, and when it last was. */
  private readonly heading = new Map<Board, number>();
  private moved?: { x: number; z: number; at: number; orbit: number };
  private lastTarget: Point = { x: 0, z: 0 };
  /** Sections the newest request asked for only because the camera is heading there. */
  private speculative = new Set<Section>();
  private readonly prefetchFailedAt = new Map<Section, number>();
  /** The full board's areas. South rows are white-floor and stay white on the full board, so they don't count. */
  get areaCount() { return 7 + (this.midtown ? midtownRows.length : 0); }
  /** Mounted areas that count toward the full board (areaCount). */
  get countedAreas() { return [...this.areas.keys()].filter(id => !isWhiteRow(id)).length; }
  /** Whether this mosaic ever loads an area (the square alone never loads the Midtown rows). */
  loads(id: string) {
    return id in bounds && id !== 'downtown' && (this.midtown || !(midtownRows as string[]).includes(id)) && (this.south || !isSouthRow(id)) && (this.east || !isEastRow(id));
  }
  get northEdge() { return this.midtown ? bounds[midtownRows.at(-1)!].minZ : bounds['north-band'].minZ; }
  get southEdge() { return bounds[this.south ? southRows.at(-1)! : 'south-band'].maxZ; }
  /** A rectangle around everywhere this mosaic can mount ground, south and east rows included when
   * it loads them. */
  get bounds(): Rect {
    const maxX = this.east ? Math.max(...eastRows.map(id => bounds[id].maxX)) : bounds['south-band'].maxX;
    return { ...bounds['south-band'], maxX, minZ: this.northEdge, maxZ: this.southEdge };
  }
  /** Whether (x, z) is ground this mosaic can mount: `bounds` has corners nothing ever fills. */
  covers(x: number, z: number) {
    return inside({ ...bounds['south-band'], minZ: this.northEdge, maxZ: this.southEdge }, x, z) ||
      (this.east && eastRows.some(id => inside(bounds[id], x, z)));
  }
  /** Manual motion follows the enabled footprint even if a load fails.
   * point() below still requires support for vehicles and destinations. */
  manualPoint(x: number, z: number) {
    if (this.covers(x, z)) return { x, z };
    const west = { ...bounds['south-band'], minZ: this.northEdge, maxZ: this.southEdge };
    return nearestPoint(this.east ? [west, ...eastRows.map(id => bounds[id])] : [west], x, z);
  }
  /** Prefer a mounted neighbour exactly on a shared seam. */
  unmountedAt(x: number, z: number) {
    for (const id of this.areas.keys()) if (inside(bounds[id], x, z)) return;
    return boardIds.find(id => inside(bounds[id], x, z) && this.loads(id));
  }
  /** The north edge a full-board view frames: R16 counts only when asked for or already mounted. */
  framedNorthEdge(includeNorth = false) {
    return !this.midtown || includeNorth || this.areas.has('r16') ? this.northEdge : bounds['brookwood-station'].minZ;
  }
  /** Only delay background work. The camera, Retry and Follow stay live. */
  priority?: ReadonlySet<Board>;
  // With placeholder coverage, a requested row can be an island until its
  // neighbours arrive. R16 still needs the published Station rail alignment.
  declare direct?: Board;
  declare awaitingCover?: boolean;
  declare touched?: boolean;
  // Take one snapshot after the requested target has landed. Use the current camera
  // rather than the previous pose or the clamped position on the placeholder.
  extendVisible(shares: ReadonlyMap<string, number>, eye: Point) {
    const focus = this.direct;
    if (!focus || focus === 'r16' || this.touched || this.seeking || this.priority?.size !== 1 || !this.priority.has(focus)) return false;
    const score = (id: Board) => {
      const b = bounds[id];
      const d = Math.hypot(Math.max(b.minX-eye.x,0,eye.x-b.maxX),Math.max(b.minZ-eye.z,0,eye.z-b.maxZ));
      const share = (shares.get(id) ?? 0) + (id === 'north-band' ? shares.get('north-corner') ?? 0 : 0);
      return share / (100 + d);
    };
    const rows: Board[] = ['north-band', ...midtownRows.slice(0,-1)];
    const visible = rows.filter(id => !this.patches.has(id) && score(id)>0 &&
      !this.failed.has(id === 'north-band' ? 'north' : id as Section)).sort((a,b) => score(b)-score(a));
    if (!visible.length) return false;
    this.priority = new Set([focus, ...visible]);
    this.rerun();
    return true;
  }
  declare openingStrip?: import('./tiles/opening').StripOpening;
  waitForDirectCover() {
    return this.direct === 'r16' && this.priority?.has('r16') &&
      (this.openingStrip?.holdDirectR16() || this.bridge?.stagingCover);
  }
  // Consecutive sections can keep building true across a mount. Offer the
  // next far poll one turn, never a backlog of turns saved during a drag.
  private farTurn = false;
  wideOpening(target: Point, opening: Point | undefined | null, covered: boolean, following: boolean, dragging: boolean, stillMs: number) {
    const turn = this.farTurn;
    this.farTurn = false;
    return (turn && !following && !dragging && stillMs >= 1000) ||
      (!!opening && this.atDirectOpening(target, opening, covered, following));
  }
  atDirectOpening(target: Point, opening: Point, covered: boolean, following: boolean) {
    return covered && !following && !this.touched && !!this.direct && this.direct !== 'r16' &&
      this.areas.has(this.direct) && Math.hypot(target.x - opening.x, target.z - opening.z) < 1;
  }
  directChain(row: Board): Board[] | undefined {
    if (!midtownRows.some(id => id === row)) { this.direct = undefined; return; }
    this.direct = row;
    return row === 'r16' ? ['brookwood-station', row] : [row];
  }
  /** A deferred or refused dependency will not send a failure notice. */
  onPriorityReleased?: () => void;
  finishPriority() {
    if (!this.priority) return;
    this.priority = undefined;
    this.onPriorityReleased?.();
  }
  dependsOn(section: string) {
    if (!this.priority) return false;
    if (section === 'strip') return this.priority.size === 0;
    return this.priority.has(section === 'north' || section === 'south' ? `${section}-band` : section as Board);
  }
  private fullBoard = false;
  private fullNorth = false;
  readonly areas = new Map<Board, Area>();
  readonly patches = new Map<Board, TrafficArea>();
  /** An east row's join to its parent exists only where City loads east rows; the parents' other joins keep their indices. */
  readonly joins = (id: Board) => this.east ? joins(id) : joins(id).filter((_, i) => !isEastRow(neighbors[id][i]));
  private loading = new Set<Section>();
  private async rowGone(signal: AbortSignal) {
    for (let waited = 0; waited < 8000 && !signal.aborted && this.rowLeaving?.(); waited += 100) await new Promise(r => setTimeout(r, 100));
  }
  /** A section is building: other east work waits for it. */
  get building() { return this.loading.size > 0; }
  /** Section loads still running, including follow-ups they start. */
  private inflight = new Set<Promise<void>>();
  private failed = new Set<Section>();
  hasFailed(id: string) { return this.failed.has(id as Section); }
  canRequestRow(id: string) {
    return !isEastRow(id) || (this.areas.has(this.stem(id)) &&
      (standsFree(id) || this.areas.has(neighbors[id][0])));
  }
  /** Called when a failed section is no longer requested (the camera moved off it): its failure
   * notice no longer applies, and coming back loads it again. */
  onForget?: (d: Section) => void;
  private wanted?: Point;
  /** The sections the latest request asked for. */
  private requested: Section[] = [];
  private seeking?: Point;
  /** The newest request, which follow-up loads continue from. */
  private latest?: () => void;

  mount(id: 'king' | 'auburn', area: TrafficArea) {
    try { connect(this.areas, new Map([[id, area]])); }
    catch (error) { area.dispose(); throw error; }
  }

  /**
   * Unmount an area (streaming, docs/streaming-plan.md §4): its neighbours close their joins, and
   * it leaves both maps, so approach() loads it again when it's wanted. The caller runs the
   * City-wide undo paths first and shows the placeholder; this disposes the area.
   */
  unmount(id: Board) {
    const area = this.patches.get(id) ?? this.areas.get(id);
    if (!area || id === 'downtown') return false;
    disconnect(this.areas, id);
    this.patches.delete(id);
    area.dispose();
    return true;
  }

  /** Whether the orbit target stands near enough a south or east row to load it. The streaming driver
   * asks the same, so a row it just loaded is never one it wants to unload from the same view. */
  reaches(id: Board, x: number, z: number) { return isWhiteRow(id) && this.loads(id) && inside(bounds[id], x, z, rowReachM); }
  /** Whether a request under way holds a board loaded: Show full board, a destination, or a followed vehicle near it. */
  holds(id: Board) { return this.needs(id) || this.headingFor(id); }

  /** Whether the camera was heading for a board a moment ago (streaming prefetch). */
  private headingFor(id: Board) { return performance.now() - (this.heading.get(id) ?? -Infinity) < prefetchHoldMs; }

  /** A request that must have the board, as opposed to the camera heading for it. */
  private needs(id: Board) {
    const b = bounds[id];
    // South and east rows are not part of the full board (they stay white on it), so asking for it
    // doesn't hold them.
    if (this.fullBoard && !isWhiteRow(id) && (id !== 'r16' || (this.fullNorth && !this.northBarred()))) return true;
    const w = this.wanted;
    if (w && inside(b, w.x, w.z, 100)) return true;
    // The point the camera was asked to look at may lie past the orbit target, which stops at the edge of what is built:
    // R16 or row 1 (built, or being built: the East rows must leave first) is needed, or streaming sends it back at once and it is built again (the R16 thrash).
    if (this.east && (id === 'r16' || id === 'summerhill-north') && inside(b, this.lastTarget.x, this.lastTarget.z)) return true;
    const s = this.seeking;
    return !!s && performance.now() - this.soughtAt < seekFreshMs && inside(b, s.x, s.z, seekMarginM);
  }

  /** East rows whose white is in: the orbit target may stand there before the row loads (east plan §2). */
  readonly whiteStands = new Set<Board>();
  point(x: number, z: number) {
    const rects = Array.from(this.areas.values(), a => a.bounds);
    if (this.east) for (const id of this.whiteStands) if (!this.areas.has(id)) rects.push(bounds[id]);
    return nearestPoint(rects, x, z);
  }

  remember(x: number, z: number) {
    this.wanted = undefined;
    if (this.midtown && midtownRows.some(id => !this.patches.has(id) && inside(bounds[id], x, z))) {
      this.wanted = { x, z };
      return;
    }
    const rows = [...(this.south ? southRows : []), ...(this.east ? eastRows : [])];
    if (rows.some(id => !this.patches.has(id) && inside(bounds[id], x, z))) { this.wanted = { x, z }; return; }
    for (const d of ['north', 'south'] as const) {
      if (!this.patches.has(`${d}-band`) && (inside(bounds[`${d}-band`], x, z) || inside(bounds[`${d}-corner`], x, z))) {
        this.wanted = { x, z }; break;
      }
    }
  }
  /**
   * With an east row resident, R16 stays out: Show full board's hold on it and a look north no longer
   * request it (east plan §2: the two together are over the heap ceiling). Walking into R16 itself
   * or following a vehicle there still loads it.
   */
  private northBarred() { return !(__CITY_STRIP__ && this.bridge) && this.east && (this.eastWanted || eastRows.some(id => this.patches.has(id))); }
  /** An east row is being asked for (gate open or held): R16 stays out meanwhile, so it can't rebuild before the row. */
  private eastWanted = false;
  /** An east row is wanted: Show full board's hold on R16 ends. */
  releaseFullNorth() { this.fullNorth = false; this.eastWanted = true; }
  requestFullBoard(includeNorth = true) { this.fullBoard = true; this.fullNorth ||= includeNorth; this.failed.clear(); }
  /** Load the failed sections again from the latest request, if any failed. */
  retryFailed() {
    if (!this.failed.size) return;
    this.failed.clear();
    this.latest?.();
  }
  cancelTarget() { this.wanted = undefined; }
  /** The remembered destination a load under way will move the camera to, if any. */
  get pendingTarget(): Point | undefined { return this.wanted; }
  /** A vehicle's position: its rows load although the camera is not asking, and the camera stays. */
  seek(point: Point) { this.seeking = point; this.soughtAt = performance.now(); }
  /** When `seek` last ran: a follow calls it as it goes, so a stale seek is a follow that ended. */
  private soughtAt = -Infinity;
  /** True while a sought vehicle stands in a row that a load under way can still deliver. */
  pending(p: Point, framingR16 = false) {
    const s = this.seeking;
    if (!s) return false;
    const coming = (id: Board) => !this.areas.has(id) && inside(bounds[id], p.x, p.z) && inside(bounds[id], s.x, s.z, seekMarginM);
    const row = this.midtown ? midtownRows.findIndex(coming) : -1, southRow = this.south ? southRows.findIndex(coming) : -1;
    const eastRow = this.east ? eastRows.find(coming) : undefined;
    // A row arrives only by way of its band and every row before it; an east row, by way of its parent.
    const path: Section[] | undefined = row >= 0 ? ['north', ...midtownRows.slice(0, row + 1)] :
      southRow >= 0 ? ['south', ...southRows.slice(0, southRow + 1)] :
      eastRow ? [this.stem(eastRow) === 'south-band' ? 'south' : 'north', ...midtownRows.slice(0, this.parentRow(eastRow) + 1), eastRow] : undefined;
    // An explicit preset can arrive before the first row request is dispatched.
    // It still needs a reachable chain, including all of R16's parents.
    return !!path && !path.some(d => this.failed.has(d)) &&
      ((framingR16 && midtownRows[row] === 'r16') || path.some(d => this.loading.has(d) || this.deferredEast.has(d as Board)));
  }

  approach(x: number, z: number, quality: TerrainQuality, signal: AbortSignal,
    mounted: (areas: Map<Board, TrafficArea>, target?: Point) => void, failure: (d: Section) => void, northView?: () => NorthView) {
    this.latest = () => this.approach(x, z, quality, signal, mounted, failure, northView);
    // A follow that ended leaves its last position behind; it no longer asks for rows.
    if (this.seeking && performance.now() - this.soughtAt >= seekFreshMs) this.seeking = undefined;
    const target = this.wanted ?? { x, z };
    this.lastTarget = target;
    // Where the camera will be in a second (streaming only): a white-floor board it is heading for
    // loads early. A south row by pan; R16 by pan, or by zooming in while looking north.
    let next: Point | null = null, nextOrbit: number | undefined;
    if (this.turns) {
      const now = performance.now(), orbit = northView?.().orbitM ?? 0, last = this.moved;
      if (!last || last.x !== x || last.z !== z || last.orbit !== orbit) {
        this.moved = { x, z, at: now, orbit };
        if (last && !this.prefetchPaused && !this.wanted) {
          next = ahead(last, last.at, { x, z }, now);
          nextOrbit = zoomAhead(last.orbit, last.at, orbit, now) ?? undefined;
        }
      }
    }
    const head = (id: Board) => { this.heading.set(id, performance.now()); return true; };
    const looking = () => { const v = northView?.(); return !!v && looksNorth(v.orbitM, v.inView); };
    // connect() populates areas before the mount callback publishes the Station's North Line.
    // Both demand and prefetch must wait to capture that line in beginRow.
    const stationReady = this.patches.has('brookwood-station');
    const showNorth = !this.northBarred() && (this.fullNorth || (stationReady && !this.areas.has('r16') && looking()));
    const sought = (id: Board) => !!this.seeking && inside(bounds[id], this.seeking.x, this.seeking.z, seekMarginM);
    let lastRow = this.midtown ? (this.fullBoard || showNorth ? midtownRows.length - 1 :
      midtownRows.reduce((last, id, i) => inside(bounds[id], target.x, target.z, 100) || sought(id) ? i : last, -1)) : -1;
    // A destination outranks the view: the camera isn't there yet.
    this.seenRow = this.midtown && this.east && !this.wanted ? this.eastSeen?.(target) ?? null : null;
    const calls = (id: Board) => this.reaches(id, target.x, target.z) || sought(id) || id === this.seenRow;
    // A wanted east row asks for its parent and every row before it, from wherever the camera is.
    if (this.midtown && this.east) for (const id of eastRows) {
      if (!this.patches.has(id) && calls(id)) lastRow = Math.max(lastRow, this.parentRow(id));
    }
    const requested: Section[] = [];
    const speculative = new Set<Section>();
    if (lastRow >= 0 || this.fullBoard || nearSection('north', x, z) ||
      (this.midtown && this.east && inside(bounds['east-s8'], target.x, target.z))) requested.push('north');
    if (this.fullBoard || nearSection('south', x, z)) requested.push('south');
    if (lastRow >= 0 && this.areas.has('north-band')) {
      const row = midtownRows.slice(0, lastRow + 1).find(id => !this.areas.has(id));
      // With the east in play R16 is asked for only from on it: a 100 m margin would reload it just after streaming sent it back.
      if (row && (row !== 'r16' || (stationReady &&
        (showNorth || inside(bounds.r16, target.x, target.z, this.northBarred() ? 0 : 100) || sought('r16'))))) requested.push(row);
    }
    // R16 ahead of the camera, once the row it stands on is in.
    if (this.turns && this.midtown && stationReady && !this.areas.has('r16') && !requested.includes('r16') && !this.northBarred()) {
      const view = nextOrbit === undefined ? undefined : northView?.();
      if ((next && inside(bounds.r16, next.x, next.z, 100)) || (!!view && looksNorth(nextOrbit!, view.inView))) head('r16');
      // Still heading, so a follow-up request (its parent just arrived) keeps it.
      if (this.headingFor('r16')) { requested.push('r16'); speculative.add('r16'); }
    }
    // A south row loads when the target (or a destination, or a followed vehicle) is on it or close,
    // once the row north of it is in: the south band for the first.
    if (this.south) for (const id of southRows) {
      if (this.patches.has(id)) continue;
      const parentIn = this.areas.has(southRows[southRows.indexOf(id) - 1] ?? 'south-band');
      if (next && this.reaches(id, next.x, next.z)) head(id);
      const now = this.reaches(id, target.x, target.z) || sought(id);
      if (parentIn && (now || this.headingFor(id))) { requested.push(id); if (!now) speculative.add(id); }
      break;
    }
    // A wanted south row asks for the south band too, from wherever the camera is.
    if (this.south && !requested.includes('south')) {
      const waiting = southRows.filter(id => !this.patches.has(id));
      // S11 stands on the south band too, past row 1.
      const eastOfSouth = this.east ? eastRows.filter(id => !this.patches.has(id) && this.stem(id) === 'south-band') : [];
      const now = waiting.some(id => this.reaches(id, target.x, target.z) || sought(id)) || eastOfSouth.some(calls);
      if (now || waiting.some(id => this.headingFor(id))) { requested.push('south'); if (!now) speculative.add('south'); }
    }
    // An east row loads under the south rows' rule, once its parent is in.
    let askedEast = false;
    if (this.midtown && this.east) for (const id of eastRows) {
      if (this.patches.has(id)) continue;
      if (next && this.reaches(id, next.x, next.z)) head(id);
      const now = calls(id);
      if (this.canRequestRow(id) && (now || this.headingFor(id))) {
        // One east row resident (streaming): the build waits until the streaming driver has sent the others back to white.
        askedEast = true;
        if (this.eastGate && !this.eastGate(id, target)) {
          this.deferredEast.add(id);
          if (this.dependsOn(id)) this.finishPriority();
          continue;
        }
        this.deferredEast.delete(id);
        requested.push(id); if (!now) speculative.add(id);
      }
    }
    if (this.east && !askedEast) { this.eastGate?.(null, target); this.deferredEast.clear(); this.eastWanted = false; }
    if (__CITY_STRIP__ && this.direct && !this.seeking && (!this.priority || this.priority.has(this.direct))) {
      // Fill one gap at a time. Re-rank from the latest camera on each mount.
      // Keep failed requests in the list so their Retry notices survive.
      const focus = this.direct;
      const active = this.priority?.has(focus);
      const point = active ? bounds[focus] : undefined;
      const z = point ? (point.minZ + point.maxZ) / 2 : target.z;
      const gaps: Board[] = ['north-band', ...midtownRows.slice(0,-1)];
      const missing = gaps.filter(id => !this.patches.has(id));
      if (!missing.length && !active) this.direct = undefined;
      const next = (active && this.priority && [...this.priority].find(id => missing.includes(id))) || missing.filter(id => !this.failed.has(id === 'north-band' ? 'north' : id as Section))
        .sort((a,b) => distance(a) - distance(b))[0];
      function distance(id: Board) {
        const r = bounds[id];
        return Math.max(0, r.minZ-z, z-r.maxZ);
      }
      for (let i=requested.length-1; i>=0; i--) {
        const id = requested[i];
        if ((id === 'north' || gaps.includes(id as Board)) && !this.failed.has(id)) requested.splice(i,1);
      }
      for (const id of this.failed) {
        if ((id === 'north' || gaps.includes(id as Board)) && !requested.includes(id)) requested.push(id);
      }
      if (next) requested.push(next === 'north-band' ? 'north' : next as Section);
      if (stationReady && (active && focus === 'r16' || showNorth || inside(bounds.r16,target.x,target.z)) &&
          !requested.includes('r16')) requested.push('r16');
    }
    if (this.priority && !this.seeking) {
      for (let i = requested.length - 1; i >= 0; i--) {
        const d = requested[i];
        if (!this.dependsOn(d)) requested.splice(i, 1);
      }
    }
    // A prefetch that just failed waits before it is tried again.
    for (const s of speculative) if (performance.now() - (this.prefetchFailedAt.get(s) ?? -Infinity) < prefetchRetryMs) {
      speculative.delete(s);
      requested.splice(requested.indexOf(s), 1);
    }
    this.speculative = speculative;
    this.requested = requested;
    for (const id of this.failed) if (!requested.includes(id)) { this.failed.delete(id); this.onForget?.(id); }
    for (const direction of requested) {
      if (__CITY_STRIP__ && direction === 'r16' && this.waitForDirectCover()) {
        this.awaitingCover = true;
        continue;
      }
      // lookAt runs before the observer sees the new camera. Its explicit
      // request wins even when the last displayed pose was in Buckhead.
      if (__CITY_STRIP__ && this.bridge && direction === 'r16' &&
          !(this.wanted && inside(bounds.r16,this.wanted.x,this.wanted.z)) &&
          (this.bridge.yielding || (inside(bounds['east-s1'],target.x,target.z) &&
            !inside(bounds.r16,target.x,target.z)))) {
        if (this.dependsOn(direction)) this.finishPriority();
        continue;
      }
      if (__CITY_STRIP__ && this.bridge?.driver?.canReserve(direction) === false) continue;
      const id = direction === 'north' || direction === 'south' ? `${direction}-band` as const : direction;
      if (this.patches.has(id) || this.loading.has(direction) || this.failed.has(direction) || signal.aborted) continue;
      this.loading.add(direction);
      let release: (() => void) | undefined;
      const turns = this.turns;
      const prefetched = speculative.has(direction);
      let taken: Promise<void> | undefined;
      const turn = turns && (() => taken ??= turns.take(() => this.rank(direction)).then(r => {
        release = r;
        // Asked for only as a prefetch, and the camera no longer heads there: don't build it.
        if (prefetched && (!this.requested.includes(direction) || (this.speculative.has(direction) && !this.headingAnywhere()))) throw dropped;
        if (__CITY_STRIP__ && this.bridge?.driver?.canReserve(direction) === false) throw dropped;
        // R16 queued before an east row mounted: barred now, unless the camera or a followed vehicle is in it.
        if (direction === 'r16' && this.northBarred()) {
          const t = this.wanted ?? this.lastTarget, k = this.seeking;
          if (!inside(bounds.r16, t.x, t.z) && !(k && inside(bounds.r16, k.x, k.z, seekMarginM))) throw dropped;
        }
        // An east row that queued behind another build asks again: the evictions it needs may not be done.
        if (isEastRow(direction as Board) && this.eastGate && !this.eastGate(direction as Board, this.wanted ?? this.lastTarget, false)) throw dropped;
        // R16 and row 1 build beside one east row at most: High's second row leaves first, or the two
        // and the build together are over the heap ceiling. Bounded, so a row that can't go holds nothing.
        if ((direction === 'r16' || direction === 'summerhill-north') && this.rowLeaving?.()) return this.rowGone(signal);
      }));
      // Capture synchronously at request time, but route a capture error through the same cleanup.
      const start = async () => {
        const west = direction === 'east-s1' ? this.ensureWest?.() : undefined;
        // Keep standalone joins and the failed gap reachable for Retry. A gap
        // waiting for Retry must not change the pacing of unrelated builds.
        const pacing = __CITY_STRIP__ && this.direct && !this.seeking &&
          !this.failed.has('north') && !midtownRows.some(id => this.failed.has(id));
        return addSection(direction, this.areas, quality, signal, {
          northBuilding: summitNorth, brookwood: this.brookwood, dataRoot: this.dataRoot,
          ...this.beginRow?.(direction), ready: west || (__CITY_STRIP__ && this.bridge) ? async built => {
            if (__CITY_STRIP__) this.bridge?.driver?.validate(built,dropped);
            await Promise.all([this.beforeMount?.(built), west]);
            if (__CITY_STRIP__) this.bridge?.driver?.validate(built,dropped);
          } : built => this.beforeMount?.(built),
          ...(__CITY_STRIP__ && this.direct ? {
            standalone: true,
            openingIdle: pacing && this.direct !== 'r16' ? () => !this.touched && !this.seeking : undefined,
            backfill: !!pacing && !this.priority,
          } : {}),
          southRows: this.south, eastRows: this.east, turn,
        });
      };
      const load: Promise<void> = (__CITY_STRIP__ && this.bridge?.driver
        ? this.bridge.driver.section(direction,start,dropped) : start()).then(added => {
        if (signal.aborted) { for (const area of added.values()) area.dispose(); return; }
        for (const [id, area] of added) this.patches.set(id, area);
        const p = this.wanted;
        const reached = p && [...added.values()].some(a => inside(a.bounds, p.x, p.z));
        if (reached) this.wanted = undefined;
        mounted(added, reached ? p : undefined);
        if (__CITY_STRIP__ && added.size) this.farTurn = true;
        // A fling may stop several rows past this parent. Continue from the
        // newest position without queuing any move back to an earlier one.
        const t = this.lastTarget;
        if (this.fullBoard || this.wanted || this.seeking || this.headingAnywhere() ||
          this.awaitingEast() || this.unmountedAt(t.x, t.z)) this.latest?.();
        // A drag releases the opening priority and queues South. Keep North's
        // build turn through the paint so South cannot start in its mount frame.
        if (__CITY_STRIP__ && direction === 'north' && this.direct && this.touched && !this.seeking && release) {
          return nextFrame();
        }
      }).catch(error => {
        if (error === dropped && !signal.aborted && this.dependsOn(direction)) this.finishPriority();
        // A section the camera has since given up fails quietly: no notice, and coming back loads it.
        // A failed prefetch is nobody's request yet: no notice and not marked failed, so arriving there loads it.
        if (error !== dropped && !signal.aborted && prefetched && this.speculative.has(direction)) {
          this.prefetchFailedAt.set(direction, performance.now());
          console.warn(direction + ' City terrain prefetch failed', error);
        } else if (!signal.aborted && error !== dropped && this.requested.includes(direction)) {
          this.failed.add(direction);
          failure(direction);
          console.warn(direction + ' City terrain unavailable', error);
        }
      }).finally(() => { release?.(); this.loading.delete(direction); this.inflight.delete(load); });
      this.inflight.add(load);
    }
  }
  private awaitingEast() {
    const t = this.lastTarget;
    return this.east && eastRows.some(id => !this.patches.has(id) && (this.reaches(id, t.x, t.z) || id === this.seenRow));
  }
  /** Where an east row's parent stands among the Midtown rows. */
  private parentRow(id: Board) { return (midtownRows as Board[]).indexOf(this.stem(id)); }
  /** The board an east row waits for: its parent, or for a row standing free of it, the board that parent stands on,
   * so the mounted board stays in one piece (the plinth has no gap) and the parent itself stays white. */
  private stem(id: Board) {
    // The last board an east row joins is the furthest along the load chain: S7 waits for Midtown south,
    // which comes after the north band, so a building across x 1800 finds its other half to match.
    return eastStem(id);
  }
  private headingAnywhere() { return [...this.heading.keys()].some(id => this.headingFor(id)); }

  /** How soon a section's build should start, from the newest request. */
  private rank(section: Section): Rank {
    const ids: Board[] = section === 'north' || section === 'south' ? [`${section}-band`, `${section}-corner`] : [section];
    const t = this.wanted ?? this.lastTarget;
    const distance = Math.min(...ids.map(id => {
      const b = bounds[id];
      return Math.hypot(Math.max(b.minX - t.x, 0, t.x - b.maxX), Math.max(b.minZ - t.z, 0, t.z - b.maxZ));
    }));
    return { priority: ids.some(id => this.needs(id)) ? 0 : this.speculative.has(section) ? 2 : 1, distance };
  }

  /** Resolves once no section load (or follow-up load it started) is still running. */
  async idle() {
    while (this.inflight.size) await Promise.allSettled([...this.inflight]);
  }
  dispose() {
    for (const a of this.patches.values()) a.dispose();
    this.patches.clear(); this.areas.clear();
  }
}

export { eastPassengerTracks, eastCarClip, fittedHead } from './east-train-paths';
