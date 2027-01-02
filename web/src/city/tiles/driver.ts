import type { Mesh, Object3D, Texture } from 'three';
import { geometryBytes } from '../../core/geometry-bytes';
import { eastRowSeen } from '../stream/east-view';
import { eastRowUnder, eastSeamPair } from '../stream/residency';
import { StreamCity, type StreamHost } from '../stream/stream-city';
import { cost, type Selection } from './selection';
import { streetCost } from './street';
import { trace } from './trace';
import { RailOpeningBusy } from './opening';

type Point = { x: number; z: number };
type Built = ReadonlyMap<string, { group: Object3D }>;
export interface Crossing {
  pending(): Point | undefined;
  following?(): boolean;
  failed?(id: string): boolean;
  requestable?(id: string): boolean;
  waitingForRail?(): boolean;
  ready(id: string): boolean;
  unavailable(id: string): boolean;
  retry(): void;
  yieldNorth(): boolean;
  southbound?(): boolean;
  reclaim(): void;
  resumeDetail(): void;
}

declare const __R16_VERIFIED__: boolean;
declare const __S1_BOUND__: number;

export function measure(group: Object3D) {
  let bytes = 2 * geometryBytes(group, true), triangles = 0, draws = 0;
  const maps = new Set<Texture>();
  group.traverseVisible(node => {
    const m = node as Mesh & { count?: number };
    if (!m.isMesh) return;
    const g = m.geometry, passes = m.castShadow ? 2 : 1;
    const n = Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position?.count ?? 0);
    triangles += passes * Math.floor(n/3) * (m.count ?? 1);
    draws += passes * (Array.isArray(m.material) ? g.groups.length : 1);
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if ('map' in mat && mat.map && typeof mat.map === 'object' && 'isCanvasTexture' in mat.map)
        maps.add(mat.map as unknown as Texture);
    }
  });
  for (const map of maps) bytes += Math.max(map.userData?.fullGroundBytes ?? 0, Math.ceil(map.image.width * map.image.height * 16/3));
  return cost(bytes, triangles, draws);
}

// The host retains City's turn queue, deadlines, and section undo paths.
// Only white-floor rows can yield. Station and the old core remain pinned.
export class Driver {
  private opening = false;
  get stagingCover() { return this.opening; }
  private yielding = new Set<string>();
  // An approach can start with several already mounted rows. Stop admitting
  // new ones while staging, then yield only as many as the checked peak needs.
  get waitingForRail() {
    return this.host.mounted().has('r16') && this.ledger.charged('near/r16') && !!this.crossing.waitingForRail?.();
  }
  async makeRoom(extra: ReturnType<typeof cost>, signal: AbortSignal) {
    this.opening = true;
    const deadline = performance.now()+15000;
    let wasWaitingForRail = false;
    while (!this.ledger.fits(extra)) {
      signal.throwIfAborted();
      const waitingForRail = this.waitingForRail;
      if (performance.now() >= deadline) {
        if (waitingForRail || wasWaitingForRail) throw new RailOpeningBusy();
        throw Error('Strip opening busy');
      }
      wasWaitingForRail = waitingForRail;
      if (!this.yielding.size) {
        const id = [...this.host.mounted().keys()].filter(id =>
          this.ledger.charged('near/'+id) && !this.active.has(id) && this.host.canUnmount!(id))
          .sort((a,b)=>Number(this.host.standsOn!(a))-Number(this.host.standsOn!(b)))[0];
        if (id) {
          this.yielding.add(id);
          this.host.unmount(id,true);
          continue;
        }
        if (!this.active.size && !waitingForRail) throw Error('Strip opening budget');
      }
      await new Promise(resolve=>setTimeout(resolve,50));
    }
  }
  finishOpening(disposed = false) {
    if (!this.opening) return;
    this.opening = false;
    this.yielding.clear();
    if (!disposed) this.crossing.retry();
  }
  private current: string | null = null;
  private last = -Infinity;
  private deadline?: number;
  private leaving = new Set<string>();
  private lastYielded?: string;
  private claimEviction?: string;
  private lastClaim?: string;
  private refusedClaimAt?: number;
  private deferredClaim?: string;
  private refused = new Map<string, string>();
  private measuredPeak = new Map<string, ReturnType<typeof cost>>();
  private active = new Map<string, { peak: ReturnType<typeof cost>; actual: ReturnType<typeof cost> }>();
  private rows;
  private highEast?: StreamCity;
  get eastRules() { return this.highEast?.eastRules ?? { cap: 2, free: false }; }
  constructor(private host: StreamHost, private crossing: Crossing, private ledger: Selection,
      private readonly freeS1 = typeof __S1_BOUND__ === 'undefined' ? undefined : __S1_BOUND__,
      private readonly packedR16 = typeof __R16_VERIFIED__ !== 'undefined' && __R16_VERIFIED__) {
    this.rows = host.boards.filter(b => host.eastRows?.includes(b.id));
    // Reuse City's heavy-row test, recency and turn recheck on High.
    // Only east boards belong to this policy. The crossing still owns
    // R16, its explicit return and the S1 backing deadline.
    if (!host.low) this.highEast = new StreamCity({
      ...host, boards: this.rows, eastEvicts: host.eastRows,
      canUnmount: id => host.canUnmount!(id),
    });
  }
  private onEast(target = this.crossing.pending() ?? this.host.target!()) {
    return this.highEast && this.rows.some(row => this.host.standsOn!(row.id,target)) ? this.highEast : undefined;
  }
  seenEastRow(target: Point): string | null {
    const east = this.onEast(target);
    if (east) return east.seenEastRow(target);
    const seen = this.host.eastSeen?.(target);
    return seen ? eastRowSeen(seen, this.rows.map(b=>b.id), [], this.current,
      eastRowUnder(this.rows,target.x,target.z,this.current),null) : null;
  }
  private wanted(target: Point) {
    const held = this.rows.filter(b => this.host.mounted().has(b.id)).map(b => b.id);
    const pair = eastSeamPair(this.rows,target.x,target.z,this.current,held);
    const west = this.host.boards.find(b => !b.pinned && !this.host.eastRows?.includes(b.id) &&
      target.z >= b.bounds.minZ && target.z <= b.bounds.maxZ && target.x <= b.bounds.maxX+250 &&
      (this.host.standsOn!(b.id,target) || this.host.wanted(b.id)));
    if (west) {
      const row = eastRowUnder(this.rows,target.x,target.z,this.current);
      if (row && this.host.standsOn!(row,target)) return [row];
      if (this.host.standsOn!(west.id,target)) return held.filter(id=>pair.includes(id)).slice(0,1);
    }
    if (pair.length) return pair;
    const row = this.rows.find(b=>this.host.standsOn!(b.id,target))?.id ?? this.seenEastRow(target);
    return row ? [row] : [];
  }
  private returning() {
    const p = this.crossing.pending();
    return p && this.host.standsOn!('r16',p) && !this.host.standsOn!('east-s1',p);
  }
  // The train's 600 m seek can ask for S1/S2 alongside R16. On Low
  // either ticket can block R16. Leave actual east visits alone.
  private deferEast(id: string, target: Point) {
    return this.host.low && (id === 'east-s1' || id === 'east-s2') && this.crossing.southbound?.() &&
      !this.crossing.pending() && !this.host.standsOn!(id) && !this.host.standsOn!(id,target);
  }
  // Inside the seam margin the retained partner can still rank first. Give a
  // refused manual target priority by where it stands, even on a short drag.
  private refusedNeighbor(id: string, wanted: string[]) {
    if (!this.host.low || !this.refused.size || this.crossing.pending() || this.crossing.following?.() ||
        !wanted.includes(id) || this.host.standsOn!(id)) return;
    const row = wanted.find(row => row !== this.deferredClaim && this.refused.has(row) && this.host.standsOn!(row));
    // Only a reversal needs a margin. A first short fling still gets detail.
    if (row && row === this.lastYielded && this.host.mounted().has(id)) {
      const {x,z} = this.host.target!();
      if (eastRowUnder(this.rows,x,z,id,40) === id) return;
    }
    return row;
  }
  private intoS1(destination: Point) {
    return this.host.standsOn!('east-s1',destination) && !this.host.standsOn!('r16',destination);
  }
  private keep(id: string): boolean {
    if (this.returning()) {
      if (id === 'r16') return true;
      if (id === 'east-s1') return !this.crossing.ready(id) && !this.crossing.unavailable(id)
        && this.last < (this.deadline ?? Infinity);
    }
    const destination = this.crossing.pending() ?? this.host.target!();
    if (this.deferEast(id,destination)) return false;
    if (id === 'r16' && this.intoS1(destination))
      return this.host.low && this.host.standsOn!(id);
    if (id === 'r16' && this.crossing.yieldNorth() && !this.host.standsOn!(id))
      return false; // City.prepareR16 waits for the backing before unmount.
    if (this.host.needed(id)) return true;
    if (this.host.eastRows?.includes(id)) {
      const wanted = this.wanted(this.host.target!());
      const row = this.refusedNeighbor(id,wanted);
      if (row && this.crossing.ready(id) && this.blocked(row) && !this.ledger.fits(this.peak(row))) return false;
      return wanted.includes(id);
    }
    if (this.host.wanted(id)) return true;
    // Keep already-built detail across Brookwood. This never requests a
    // build. A refused row that still needs room takes precedence.
    if (id !== 'r16' || !this.host.mounted().has(id)) return false;
    const row = this.host.boards.find(b => b.id === id)!;
    if (destination.z > row.bounds.maxZ + 1500) return false;
    for (const waiting of this.refused.keys()) if (waiting !== id && this.keep(waiting)) return false;
    return true;
  }
  /** The Low row under the orbit target owns admission until publication or failure.
   * Pinned dependencies can still build. Backfill can use this same hook. */
  get cameraClaim() {
    const row = this.unmountedCameraRow();
    return row === this.deferredClaim ? undefined : row;
  }
  private unmountedCameraRow() {
    if (!this.host.low) return;
    const target = this.host.target!();
    const row = this.host.boards.find(board => !board.pinned && this.host.standsOn!(board.id,target));
    if (row && !this.host.mounted().has(row.id) && !this.crossing.failed?.(row.id) &&
        this.crossing.requestable?.(row.id) !== false) return row.id;
  }
  canReserve(id: string) {
    const claim = this.cameraClaim;
    return !claim || claim === id || !this.managed(id);
  }
  private canYieldFor(id: string, claim: string) {
    if (id === claim || !this.managed(id) || this.active.has(id) ||
        !this.host.canUnmount!(id) || this.host.standsOn!(id)) return false;
    if (id !== 'r16' && this.host.needed(id)) return false;
    // After a swap, keep the newly mounted partner through a short reversal.
    const {x,z} = this.host.target!();
    return claim !== this.lastYielded || eastRowUnder(this.host.boards,x,z,id,40) !== id;
  }
  mayBuildEast(id: string | null, target: Point, now = performance.now(), record = true) {
    const east = this.onEast(target);
    if (east) return east.mayBuildEast(id,target,now,record);
    if (record) this.highEast?.mayBuildEast(null,target,now);
    if (!id) return true;
    if (this.cameraClaim) return this.canReserve(id);
    if (this.deferEast(id,target) || (id === 'east-s1' && this.returning())) return false;
    const wanted = this.wanted(target);
    // leave() reruns the mosaic in board order. Don't let the partner
    // immediately take the reservation it just freed for the target.
    if ((!wanted.includes(id) || this.refusedNeighbor(id,wanted)) && !this.host.needed(id)) return false;
    this.current = wanted[0] ?? id;
    return true;
  }
  rowToLeave() { return false; }
  permits(id: string) {
    if (this.yielding.has(id)) return true;
    if (id === this.claimEviction) {
      const claim = this.cameraClaim;
      return !!claim && this.canYieldFor(id,claim) && !this.ledger.fits(this.peak(claim),true);
    }
    if (this.host.low && this.host.standsOn!(id) && !this.returning()) return false;
    const east = this.onEast();
    if (east && this.host.eastRows?.includes(id)) return east.permits(id);
    return this.leaving.has(id) && !this.keep(id);
  }
  cancel(id: string) {
    if (this.claimEviction === id) this.claimEviction = undefined;
    this.yielding.delete(id);
    this.leaving.delete(id);
    this.highEast?.cancel(id);
  }
  leave(id: string) {
    if (this.host.low && (id === 'r16' || this.host.eastRows?.includes(id)))
      this.lastYielded = this.claimEviction === id || (id === 'r16' && this.cameraClaim === 'east-s1') || this.refusedNeighbor(id,this.wanted(this.host.target!())) ? id : undefined;
    this.cancel(id);
    this.ledger.release('near/'+id);
    if (id === 'r16') this.crossing.resumeDetail();
    for (const key of this.refused.keys()) this.refused.set(key, "");
  }
  private managed(id: string) { return this.host.boards.some(b => !b.pinned && b.id === id); }
  private state() { return JSON.stringify(this.ledger.total()); }
  private peak(id: string) {
    const measured = this.measuredPeak.get(id);
    if (measured) return measured;
    const high = !this.host.low;
    if (!high && id === 'r16' && this.packedR16) {
      // Geometry studies can bypass both the ground and attribute packing.
      const query = new URLSearchParams(location.search);
      if (query.get('ground')!=='old' && query.get('pack')!=='off')
        // Use the exact byte peak signed by verifiedR16. The remaining
        // 514,032 bytes of the rounded 50 MiB ticket can fund Low cars.
        return cost(51_914_768,816169,110);
    }
    if (!high && id === 'east-s1' && this.freeS1 !== undefined &&
        !this.host.mounted().has('r16') && !this.active.has('r16') &&
        new URLSearchParams(location.search).get('ground') !== 'old')
      return cost(20*2**20,this.freeS1,52);
    return id === 'r16' ? cost((high?118:53)*2**20,high?1600000:800000,110)
      : cost((high?66:20)*2**20,high?1150000:470000,52);
  }
  private blocked(id: string) {
    const prior = this.refused.get(id);
    if (prior === undefined) return false;
    if (id === 'r16' || (id === 'east-s2' &&
        (this.host.standsOn!(id,this.crossing.pending() ?? this.host.target!()) || this.host.needed(id))))
      return !this.ledger.fitsAfterRelease('children',this.peak(id),
        {id:'street',cost:streetCost(this.ledger.tier,false)});
    return prior === this.state();
  }
  tick(t: number) {
    if (this.opening || t - this.last < 200) return;
    this.last = t;
    const mounted = this.host.mounted();
    const under = this.unmountedCameraRow();
    if (under !== this.lastClaim) {
      this.lastClaim = under;
      this.refusedClaimAt = undefined;
      this.deferredClaim = undefined;
      this.crossing.retry();
    }
    if (under && this.refused.has(under)) {
      this.refusedClaimAt ??= t;
      if (this.deferredClaim !== under && t - this.refusedClaimAt >= 15_000) {
        this.deferredClaim = under;
        this.crossing.retry();
      }
      if (this.deferredClaim === under && this.ledger.fits(this.peak(under),true) && !this.blocked(under)) {
        this.refused.delete(under);
        this.crossing.retry();
      }
    }
    const claim = this.cameraClaim;
    if (claim) {
      if (this.refused.has(claim)) {
        if (!this.blocked(claim) && this.ledger.fits(this.peak(claim),true)) {
          this.refused.delete(claim);
          this.crossing.retry();
        } else if (!this.claimEviction && !this.leaving.size && !this.ledger.fits(this.peak(claim),true)) {
          const { x, z } = this.host.target!();
          const distance = ({ bounds: b }: typeof this.host.boards[number]) =>
            Math.hypot(Math.max(b.minX-x,0,x-b.maxX),Math.max(b.minZ-z,0,z-b.maxZ));
          const far = this.host.boards.filter(board => mounted.has(board.id) && this.canYieldFor(board.id,claim))
            .sort((a,b) => distance(b)-distance(a))[0];
          if (far) {
            this.claimEviction = far.id;
            this.host.unmount(far.id,true);
          }
        }
      }
      return;
    }
    if (mounted.has('east-s1') && this.returning()) this.deadline ??= t+15000;
    else this.deadline = undefined;
    const east = this.onEast();
    east?.tick(t);
    for (const id of mounted.keys()) {
      if (east && this.host.eastRows?.includes(id)) continue;
      if (!this.managed(id) || this.leaving.has(id) || this.keep(id) || !this.host.canUnmount!(id)) continue;
      this.leaving.add(id);
      // A far form swaps immediately. A plain backing dissolves over its
      // still-mounted row, then City checks permits again before removal.
      this.host.unmount(id,true);
    }
    for (const id of this.refused.keys()) {
      if (this.blocked(id) || mounted.has(id) || !this.keep(id)) continue;
      this.refused.delete(id);
      this.crossing.retry();
      break;
    }
  }

  async section<T>(id: string, run: () => Promise<T>, dropped: unknown) {
    if (!this.managed(id)) return run();
    const key = 'near/'+id;
    if (this.opening || !this.canReserve(id) || this.blocked(id)) throw dropped;
    if (id === 'r16') this.crossing.reclaim();
    const peak = this.peak(id);
    // Speculative S2 may wait on a live northern cell. Never evict that
    // cell on its behalf. A committed destination can use the cover now.
    if (this.cameraClaim === id && !this.ledger.fits(peak,true)) this.crossing.reclaim();
    else if (id === 'east-s2' && !this.ledger.fits(peak,true)) {
      if (!this.host.standsOn!(id,this.crossing.pending() ?? this.host.target!()) && !this.host.needed(id)) {
        this.refused.set(id,this.state());
        throw dropped;
      }
      this.crossing.reclaim();
    }
    if (!this.ledger.charge(key,peak)) {
      this.refused.set(id,this.state());
      if (id === 'r16') this.crossing.resumeDetail();
      else this.crossing.reclaim();
      throw dropped;
    }
    this.refused.delete(id);
    this.active.set(id,{peak,actual:peak});
    try {
      const value = await run();
      this.ledger.charge(key,this.active.get(id)!.actual);
      this.measuredPeak.delete(id);
      trace?.('ticket',key);
      return value;
    } catch (error) {
      this.ledger.release(key);
      if (this.measuredPeak.has(id)) this.refused.set(id,this.state());
      if (id === 'r16') this.crossing.resumeDetail();
      throw error;
    } finally { this.active.delete(id); }
  }
  validate(built: Built, dropped: unknown) {
    for (const [id,area] of built) {
      const ticket = this.active.get(id);
      if (!ticket) continue;
      const { peak } = ticket;
      const actual = measure(area.group);
      if (actual.bytes > peak.bytes || actual.draws > peak.draws || actual.triangles > peak.triangles) {
        const enlarged = cost(Math.max(actual.bytes,peak.bytes), Math.max(actual.triangles,peak.triangles),
          Math.max(actual.draws,peak.draws));
        if (!this.canReserve(id)) throw dropped;
        if (!this.ledger.charge('near/'+id,enlarged)) {
          if (this.host.low) this.measuredPeak.set(id,enlarged);
          throw dropped;
        }
        ticket.peak = enlarged;
      }
      ticket.actual = actual;
    }
  }
}
