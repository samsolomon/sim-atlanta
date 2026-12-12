/**
 * City's streaming driver (?stream=1, docs/streaming-plan.md). Increment 1b: white-floor boards
 * (R16; new rows in increment 4) unmount to their white placeholder when unwanted and over budget.
 * Today's 12 areas are pinned until increment 1a frees their detail. Loads still go through
 * SquareMosaic.approach(), which already slices builds.
 *
 * Runs a few times a second, not every frame; it reads the camera and the mounted set only.
 */
import { geometryBytes } from '../../core/geometry-bytes';
import type * as THREE from 'three';
import { eastRowSeen, eastView, type Seen } from './east-view';
import { decide, defaultConfig, eastRowUnder, eastSeamPair, fogEdge, Residency, type AreaSpec, type AreaView, type Budget, type Cost, type Tier } from './residency';

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

/**
 * The session trigger reads geometry only: each tier's ceiling less its reserve (perf-budget.json).
 * Heap has no reliable in-session reading (Safari has no performance.memory), and it doesn't scale
 * with geometry as one constant: R16's unmount freed 29.4 MB of geometry and 15.7 MB of heap on
 * Low, 37.1 and 15.2 on High (M, headless dev, 2026-11-30), while whole-scene heap runs 0.9–1.25×
 * geometry. Heap stays gated by test:perf until boards carry measured heap costs (increment 4).
 */
export const streamBudget = (low: boolean): Budget => ({ geometryMB: low ? 190 - 25 : 300 - 25, heapMB: Infinity });
/**
 * East rows Low keeps built with the strip on (Sam, 2026-12-12): the two either side of the nearest
 * row edge (seamPair), so the seam you stand at is never a built row beside a far one.
 */
export const lowEastRows = 2;

export { geometryBytes };

/**
 * East rows High keeps built, the current one included, least recently viewed out first (Sam,
 * 2026-12-08; a stopgap until the tile tree). Two, not the three asked for: walking S1 to S7 with three
 * peaked at 483 MB of heap and 324 MB of geometry, over 460 and 300. Low keeps one: its east walk has
 * no heap to spare.
 */
export const highEastRows = 2;
/**
 * A built row with more geometry than this goes before another builds, even within the cap: the heap
 * peaks while the new row builds beside it, 468 MB with S4 (30 MB) and 462 with S2 (23 MB) against a
 * 460 ceiling. So S2 to S5 and S10 (22 to 30 MB) go; S1, S6 with Ponce City Market (15 MB) and S7 to
 * S9 (19 MB at most) can stay.
 */
export const heavyRowMB = 20;

export interface StreamHost {
  /** Board ids and boxes City can mount, and whether each is white-floor or pinned (1b). */
  boards: readonly { id: string; bounds: Rect; floor: 'far' | 'white'; pinned?: boolean }[];
  /** Mounted areas now (mosaic.areas). */
  mounted(): ReadonlyMap<string, { group: THREE.Object3D }>;
  camera: THREE.PerspectiveCamera;
  fogFar(): number;
  /** Whether a board's box meets the shadow camera's box. */
  inShadow(r: Rect): boolean;
  needed(id: string): boolean;
  wanted(id: string): boolean;
  /** All geometry City holds now (MB), each array once. */
  sceneGeometryMB(): number;
  /** Run the undo paths and unmount; `inView` dissolves the white in first (D5). */
  unmount(id: string, inView: boolean): void;
  /**
   * East rows (?east=1): the boards that go to white before an east row builds, however near
   * (R16, row 1 and the other east rows; east plan §2), and which of those are east rows.
   */
  eastEvicts?: readonly string[];
  eastRows?: readonly string[];
  /** An east row's parent board (its west neighbour): it must be mounted for the row to build, so it is never evicted for it. */
  eastParent?(id: string): string | undefined;
  /** Whether the orbit target (or `at`, where the camera is headed) stands on a board. R16 and row 1 are never evicted from under it. */
  standsOn?(id: string, at?: { x: number; z: number }): boolean;
  /** Whether an east row's white is in, so the orbit target can leave R16 or row 1 for it. Without it the row doesn't wait. */
  whiteIn?(id: string): boolean;
  /** Whether City can unmount a board now (its white is in, and streamhold is off). A board it can't unmount never blocks a build. */
  canUnmount?(id: string): boolean;
  /** What the camera sees, when `target` is its own orbit target and no destination is still loading. */
  eastSeen?(target: { x: number; z: number }): Seen | null;
  /** An east row is wanted: Show full board's hold on R16 ends, so R16 may be sent back to white. */
  releaseFullNorth?(): void;
  /** East rows to keep built (1 without it). Above 1, `target` says where the camera looks now. */
  eastCap?: number;
  /**
   * Measurement only (?perf&eastfree=1): the cap is the one rule that sends an east row away, and R16
   * and row 1 stay built beside the strip. Off: the heavy-row line, the R16 hold, their eviction for
   * an east row, the one-row rule zoomed out or beside them, and the budget taking them back.
   */
  eastFree?: boolean;
  target?(): { x: number; z: number };
  low: boolean;
}

export class StreamCity {
  readonly residency: Residency;
  private readonly specs: AreaSpec[];
  private last = -Infinity;
  /** White-floor boards' geometry and everything else's, measured fresh (at most every `measureMs`). */
  private measured: { at: number; base: number; boards: Map<string, number> } | null = null;
  /** Ids unmounting now (a dissolve under way) and since when; dropped once gone, or retried after `leaveMs`. */
  private readonly leaving = new Map<string, number>();
  /** The east row the mosaic last asked to build, and when (the gate below), and the row the target belongs to. */
  private incoming: { id: string; at: number; target: { x: number; z: number } } | null = null;
  private eastCurrent: string | null = null;
  /** When each mounted east row was last on screen or under the target, and how much of it showed. */
  private readonly viewed = new Map<string, { at: number; share: number }>();
  /** The camera is far enough out that a kept row may go like any other white-floor board (D5). */
  private zoomedOut = false;
  /** The newest request has not met a tick yet: it counts however long the frame loop paused. */
  private incomingUnseen = false;
  /** A gate request stays live this long, ms: the mosaic asks again on every approach. */
  static incomingMs = 1500;
  /** Over budget with nothing permitted to free: logged once per episode. */
  private overLogged = false;
  readonly config: ReturnType<typeof defaultConfig>;
  private readonly eager: boolean;
  /** A dissolve takes 1 s; past this, a fade that never called back (a far-form swap took it) is retried. */
  static leaveMs = 3000;
  static measureMs = 1000;

  constructor(private readonly host: StreamHost, eager = false) {
    this.config = defaultConfig(host.low);
    this.eager = eager;
    this.specs = host.boards.map(b => ({ id: b.id, floor: b.floor, pinned: b.pinned }));
    this.residency = new Residency(this.specs, this.config, s => (host.mounted().has(s.id) ? 'full' : 'white'));
  }

  /** The east rules in force, for a measurement run to echo (core/perf.ts). */
  get eastRules() {
    const cap = this.host.eastCap ?? 1;
    return { cap: cap === Infinity ? 'all' as const : cap, free: !!this.host.eastFree };
  }

  /**
   * Whether the rules still permit unmounting a board, from the camera now: City checks this when a
   * dissolve finishes, since the camera may have come closer or the board become needed meanwhile.
   */
  permits(id: string) {
    const b = this.host.boards.find(x => x.id === id), spec = this.specs.find(s => s.id === id);
    if (!b || !spec) return false;
    const c = this.host.camera;
    const fresh = this.incoming && (this.last - this.incoming.at < StreamCity.incomingMs || this.evictions(this.incoming.id).length > 0) ? this.incoming.id : this.resident();
    const evict = this.leaves(id) || (!!fresh && this.evictions(fresh).includes(id));
    const view = { eye: this.eye(b.bounds), shadow: this.host.inShadow(b.bounds), needed: this.host.needed(id), wanted: this.host.wanted(id) || this.keeps(id), evict };
    return decide(spec, view, 'full', fogEdge(this.host.fogFar(), c.fov, c.aspect), this.config).min === 'white';
  }

  private mountedRows() { const mounted = this.host.mounted(); return this.host.eastRows?.filter(id => mounted.has(id)) ?? []; }

  /** The mounted east row the view is on, if one is mounted: the current one, else the latest viewed. */
  private resident() {
    const rows = this.mountedRows();
    if (this.eastCurrent && rows.includes(this.eastCurrent)) return this.eastCurrent;
    return rows.sort((a, b) => this.recency(b, a))[0] ?? null;
  }

  /** Below zero when `a` was viewed before `b` (or as lately, but less of it). */
  private recency(a: string, b: string) {
    const x = this.viewed.get(a), y = this.viewed.get(b);
    return (x?.at ?? -1) - (y?.at ?? -1) || (x?.share ?? 0) - (y?.share ?? 0);
  }

  /**
   * How many east rows may stay built: the tier's cap, but one while the target stands on R16 or row 1
   * or something needs one of them (with more rows than one they are over the heap ceiling), and one
   * zoomed right out, where the coloured far form can't be told from a built row and each built row
   * costs draws the night board hasn't got.
   */
  private cap() {
    // Low: with row 1 in reach it stays built, so one east row beside it, not the pair (three boards).
    if (this.host.low && !this.host.eastFree && this.host.eastEvicts?.some(b => b !== 'r16' && !this.host.eastRows?.includes(b) && this.host.wanted(b))) return 1;
    if (this.host.eastFree) return this.host.eastCap ?? 1;
    const east = this.host.eastRows ?? [];
    const crowded = (this.host.eastEvicts ?? []).some(b => !east.includes(b) && (this.host.needed(b) || !!this.host.standsOn?.(b)));
    return crowded || this.zoomedOut ? 1 : this.host.eastCap ?? 1;
  }

  /** A row kept built because it was viewed lately: neither the budget nor D5 sends it back, only the cap. */
  private keeps(id: string) {
    if (this.host.eastFree) return this.host.mounted().has(id) && !!(this.host.eastRows?.includes(id) || this.host.eastEvicts?.includes(id));
    return (this.host.eastCap ?? 1) > 1 && !this.zoomedOut && !!this.host.eastRows?.includes(id) && this.host.mounted().has(id);
  }

  /**
   * High, zoomed right out and away from the strip (the full board): even the last row goes to its far
   * form. With one left the night board is over its draws. A row the target is still within reach of
   * stays, or the mosaic would build it again at once.
   */
  private leaves(id: string) {
    const rows = this.host.eastRows;
    return !this.host.eastFree && (this.host.eastCap ?? 1) > 1 && this.zoomedOut && !!rows?.includes(id) && !this.host.needed(id) && (this.host.canUnmount?.(id) ?? true)
      && !this.host.wanted(id) && !rows.some(r => this.host.standsOn?.(r));
  }

  /** Note which kept rows are on screen, and which one the view is on (the hysteresis in east-view.ts). */
  private look(now: number) {
    if ((this.host.eastCap ?? 1) <= 1 || !this.host.target) return;
    const target = this.host.target(), seen = this.host.eastSeen?.(target);
    this.zoomedOut = !!seen && seen.orbitM > eastView.lookM;
    const rows = this.mountedRows();
    for (const id of this.viewed.keys()) if (!rows.includes(id)) this.viewed.delete(id);
    for (const id of rows) {
      const share = seen?.shares.get(id) ?? 0, under = !!this.host.standsOn?.(id, target);
      if (under || share >= eastView.keepShare || !this.viewed.has(id)) this.viewed.set(id, { at: now, share: under ? 1 + share : share });
    }
    // Only a row that is up can become the current one here; one still to build is mayBuildEast's.
    const chosen = this.seenEastRow(target) ?? rows.find(id => this.host.standsOn?.(id, target));
    if (chosen && rows.includes(chosen)) this.eastCurrent = chosen;
  }

  /** Each built row's geometry, measured the first time a build asks about it. */
  private weights = new WeakMap<object, number>();
  private heavy(id: string) {
    const group = this.host.mounted().get(id)?.group;
    if (!group) return false;
    let mb = this.weights.get(group);
    if (mb === undefined) this.weights.set(group, mb = geometryBytes(group) / 1048576);
    return mb > heavyRowMB;
  }

  /** High: R16 or row 1 is called for and a second east row is still up, on its way out. */
  rowToLeave() {
    if (this.host.eastFree || (this.host.eastCap ?? 1) <= 1 || this.cap() > 1) return false;
    const rows = this.mountedRows();
    return rows.length > 1 && rows.some(id => (this.host.canUnmount?.(id) ?? true) && !this.host.needed(id));
  }

  /**
   * Low's pair at the seam nearest `target` (eastSeamPair), empty when the rule is off: High, one row
   * allowed (R16 or row 1 in the way, or zoomed out), or a built row outside the pair that can't go,
   * which would make three.
   */
  private seamPair(target: { x: number; z: number } | undefined) {
    if (!this.host.low || this.host.eastFree || !target || this.cap() < 2) return [];
    const rows = this.host.boards.filter(b => this.host.eastRows?.includes(b.id)), mounted = this.mountedRows();
    const pair = eastSeamPair(rows, target.x, target.z, this.resident() ?? this.eastCurrent, mounted);
    return mounted.some(id => !pair.includes(id) && this.host.needed(id)) ? [] : pair;
  }

  /** Boards that must go before an east row builds: mounted, unmounting possible, and nothing needs or wants them. */
  private evictions(incoming: string) {
    const mounted = this.host.mounted();
    // Another east row is held by nothing but the target's seam choice (mayBuildEast): City's 300 m
    // reach would keep both neighbours "wanted" and defeat the margin. Row 1 stays protected while wanted; R16's wanted is a look north, which an east build outranks (the mosaic then keeps it out).
    const east = this.host.eastRows ?? [];
    const parent = this.host.eastParent?.(incoming);
    const goes = (id: string) => (this.host.canUnmount?.(id) ?? true) && !this.host.needed(id);
    // East rows go past the cap, the least recently viewed first, and a heavy one goes before any build
    // beside it. A row that is already up asks for no build, so looking back at one drops nothing.
    const others = this.mountedRows().filter(id => id !== incoming);
    // Low's seam pair: neither half goes for the other, however heavy, and while one is building the
    // other's place is kept, so a third row leaves before either build rather than after one.
    const pair = this.seamPair(this.incoming?.id === incoming ? this.incoming.target : this.host.target?.());
    const partner = pair.includes(incoming) ? pair.find(id => id !== incoming) : undefined;
    const old = others.filter(id => goes(id) && !pair.includes(id)).sort((a, b) => this.recency(a, b));
    const building = !mounted.has(incoming), kept = building && partner && !others.includes(partner) ? 1 : 0;
    const past = Math.max(0, others.length + kept + 1 - this.cap());
    const heavy = building && !this.host.eastFree ? old.filter(id => this.heavy(id)) : [];
    // A heavy row that goes counts toward the cap, so a light one is not lost with it.
    const rows = [...heavy, ...old.filter(id => !heavy.includes(id)).slice(0, Math.max(0, past - heavy.length))];
    const beside = this.host.eastFree ? [] : this.host.eastEvicts ?? [];
    return [...beside.filter(id => !east.includes(id) && id !== incoming && id !== parent && mounted.has(id) && goes(id)
      && !this.host.standsOn?.(id) && (id === 'r16' || !this.host.wanted(id))), ...rows];
  }

  /**
   * The east row the view calls for (east-view.ts), or null to leave it to the orbit target: that is
   * also the answer while the target stands on R16 or row 1, which an east row waits behind.
   */
  seenEastRow(target: { x: number; z: number }): string | null {
    const seen = this.host.eastSeen?.(target);
    if (!seen) return null;
    const east = this.host.eastRows ?? [], rivals = (this.host.eastEvicts ?? []).filter(b => !east.includes(b));
    if (rivals.some(b => this.host.standsOn?.(b, target))) return null;
    const under = east.find(id => this.host.standsOn?.(id, target)) ?? null, resident = this.resident();
    // A needed row can't be evicted, so the view must not add one past the cap beside it: the target decides.
    if (resident && this.host.needed(resident) && this.mountedRows().length >= this.cap()) return null;
    // With no row up, a look alone never takes R16 or row 1 off the screen or from Show full board:
    // only the target going to the row does.
    if (!resident && rivals.some(b => (seen.shares.get(b) ?? 0) >= eastView.keepShare || this.host.needed(b))) return null;
    return eastRowSeen(seen, east, rivals, resident, under, this.eastCurrent);
  }

  /**
   * The mosaic asks before building an east row (one east row resident on Low, `eastCap` on High). True once
   * this is the row the view calls for (or, failing that, the one the target belongs to) and every other evictable board is
   * back to white; until then the build waits and `tick` sends them back. Evict, then build: the peak
   * never holds one row too many.
   */
  mayBuildEast(id: string | null, target: { x: number; z: number }, now = performance.now(), record = true) {
    // No east row is requested any more (the camera went elsewhere): drop the request that justified evictions.
    if (id === null) { this.incoming = null; this.incomingUnseen = false; return true; }
    const rows = this.host.boards.filter(b => this.host.eastRows?.includes(b.id));
    // A mounted row is the current one until the target leaves its margin.
    const resident = this.resident() ?? this.eastCurrent;
    const chosen = this.seenEastRow(target) ?? eastRowUnder(rows, target.x, target.z, resident ?? null);
    // At a seam on Low, both rows of the pair may build, and no third one the view picks.
    const pair = this.seamPair(target), allowed = (row: string) => (pair.length ? pair.includes(row) : row === chosen);
    // A swap the camera has since given up stops evicting for it, though its row is still in reach.
    if (record && this.incoming && !allowed(this.incoming.id)) { this.incoming = null; this.incomingUnseen = false; }
    if (!allowed(id)) return false;
    // The target's row stays the current one, not its partner.
    this.eastCurrent = pair[0] ?? id;
    if (record) this.host.releaseFullNorth?.();
    // A recheck from a queued build (record false) never revives a request the camera has dropped.
    if (record) { this.incoming = { id, at: now, target: { x: target.x, z: target.z } }; this.incomingUnseen = true; }
    // A board mid-dissolve is still mounted, so it still counts here until City has unmounted it.
    // While the camera is headed for a point on R16 or row 1, the row waits, whether or not that board is
    // in yet (a link near the seam can ask for the row first): the two together are what the one-row rule
    // is for. The camera moving off it asks again. Judged on `target`, not the live orbit target: a link
    // into the row is held at the board's edge, still on it, until the row's white or the row arrives.
    const east = this.host.eastRows ?? [], parent = this.host.eastParent?.(id);
    // Without the row's white the target is held at the board's edge, still on it, so waiting would never end.
    const under = !this.host.eastFree && (this.host.whiteIn?.(id) ?? true)
      && (this.host.eastEvicts ?? []).some(b => !east.includes(b) && b !== parent && !!this.host.standsOn?.(b, target));
    return !under && this.evictions(id).length === 0;
  }

  /** City calls this when an unmount it was asked for is called off (the board became needed). */
  cancel(id: string) { this.leaving.delete(id); }

  /**
   * Only white-floor boards can go (1b), so pinned boards count in the base. Measured fresh, so a
   * ground LOD swap or anything City adds later is in the sum: one scene traverse, only while an
   * unwanted white-floor board is mounted, at most once a second.
   */
  private measure(now: number) {
    if (this.measured && now - this.measured.at < StreamCity.measureMs) return this.measured;
    const boards = new Map<string, number>();
    let sum = 0;
    for (const s of this.specs) {
      const area = s.floor === 'white' ? this.host.mounted().get(s.id) : undefined;
      if (!area) continue;
      const mb = geometryBytes(area.group) / 1048576;
      boards.set(s.id, mb);
      sum += mb;
    }
    this.measured = { at: now, base: Math.max(0, this.host.sceneGeometryMB() - sum), boards };
    return this.measured;
  }

  /** Eye distance to a board's box (the far switch's metric, with the ground at y 0). */
  private eye(r: Rect) {
    const p = this.host.camera.position;
    const dx = Math.max(r.minX - p.x, 0, p.x - r.maxX), dz = Math.max(r.minZ - p.z, 0, p.z - r.maxZ);
    return Math.hypot(dx, dz, Math.max(0, p.y));
  }

  /** Call every frame; it works at most every `everyMs`. */
  tick(now: number, everyMs = 250) {
    if (now - this.last < everyMs) return;
    this.last = now;
    const mounted = this.host.mounted();
    this.look(now);
    // An eviction a held east build waits on keeps its dissolve (slow frames must not restart it every leaveMs); a stuck one still lapses after ten times as long.
    const evicting = this.incoming ? new Set(this.evictions(this.incoming.id)) : new Set<string>();
    for (const [id, since] of this.leaving) if (!mounted.has(id) || now - since > StreamCity.leaveMs * (evicting.has(id) ? 10 : 1)) this.leaving.delete(id);
    // Mounts happen outside this driver (approach): sync the tiers.
    for (const s of this.specs) {
      const tier = this.residency.tier(s.id);
      if (mounted.has(s.id) && tier === 'white') this.residency.set(s.id, 'full');
      if (!mounted.has(s.id) && tier !== 'white') this.residency.set(s.id, 'white');
    }
    const c = this.host.camera;
    const edge = fogEdge(this.host.fogFar(), c.fov, c.aspect);
    const views = new Map<string, AreaView>();
    // An eviction still unfinished keeps its request alive: a dissolve that outlasts the window (slow frames) must not be called off, or the held build waits forever.
    const pending = !!this.incoming && this.evictions(this.incoming.id).length > 0;
    if (pending && this.incoming) this.incoming.at = now;
    // A resident east row keeps the one-row rule with no build asking: R16 or row 1, spared while the target stood on it, goes once it leaves.
    const fresh = this.incoming && (this.incomingUnseen || pending || now - this.incoming.at < StreamCity.incomingMs) ? this.incoming.id : this.resident();
    this.incomingUnseen = false;
    const evict = new Set(fresh ? this.evictions(fresh) : []);
    let candidate = false;
    for (const b of this.host.boards) {
      if (this.leaving.has(b.id)) continue;
      const v: AreaView = { eye: this.eye(b.bounds), shadow: this.host.inShadow(b.bounds), needed: this.host.needed(b.id), wanted: this.host.wanted(b.id) || this.keeps(b.id), evict: evict.has(b.id) || this.leaves(b.id) };
      views.set(b.id, v);
      if (b.floor === 'white' && mounted.has(b.id) && !v.needed && !v.wanted) candidate = true;
    }
    // With nothing that could go, the dwell timers still run, against a budget that can't bind.
    const m = candidate ? this.measure(now) : null;
    const budget = m ? { geometryMB: this.budget.geometryMB - m.base, heapMB: Infinity } : { geometryMB: Infinity, heapMB: Infinity };
    const cost = (id: string, t: Tier): Cost => ({ geometryMB: t === 'white' ? 0 : m?.boards.get(id) ?? 0, heapMB: 0 });
    const { demote, over } = this.residency.update(now, views, edge, budget, cost, this.eager);
    for (const d of demote) {
      if (d.to !== 'white') continue; // 1a: full → far
      const v = views.get(d.id)!;
      const inView = v.shadow || v.eye < edge;
      // Rule 3 permits an in-view unmount only past 5 km (D5); recheck against the same view.
      if (inView && decide(this.specs.find(s => s.id === d.id)!, v, 'full', edge, this.config).min !== 'white') continue;
      this.leaving.set(d.id, now);
      this.measured = null;
      this.host.unmount(d.id, inView);
    }
    if (over && !this.overLogged && import.meta.env.DEV) console.warn('City streaming: over budget with nothing permitted to free');
    this.overLogged = over;
  }

  private get budget() { return streamBudget(this.host.low); }
}
