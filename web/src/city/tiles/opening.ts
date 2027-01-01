import type { FollowHold } from '../follow-hold';
import type { Fix } from '../vehicle-follow';
import type { Box } from './packets';

export const stripApproachM = 3000;
export class RailOpeningBusy extends Error {
  constructor() { super('Strip opening busy'); }
}
type Point = { x:number; z:number };

type TrainHoldState = {
  active: boolean;
  ready: boolean;
  unavailable: boolean;
  far?: boolean;
  bounds?: { minX:number; maxX:number; minZ:number; maxZ:number };
  ensure?: () => Promise<void>;
};

// A new Follow can start downtown while the cab is already clipped.
// Consume its explicit framing request on the first supported car once.
// Later changes in the number of visible cars must not move the target.
export function brookwoodPreset(fix: Fix, station: TrainHoldState['bounds']): Fix | undefined {
  if (!station) return;
  const car = fix.cars.find(p => p.z >= station.minZ && p.z <= station.maxZ &&
    p.x >= station.minX && p.x <= station.maxX);
  if (car) return { ...fix, aim:[car] };
}

// Brookwood owns the shared boundary at z −5700.
export function insideR16(p: Point, r: TrainHoldState['bounds']) {
  return !!r && p.z >= r.minZ && p.z < r.maxZ && p.x >= r.minX && p.x <= r.maxX;
}

// Camera destinations are replaceable. A drag never supplies a continuation.
export class StripOpening {
  private attempt?: Promise<boolean>;
  private failed = false;
  private railRetry = false;
  private disposed = false;
  private revealed = false;
  private paperSince?: number;
  private announced = false;
  private boardFrame?: () => void;
  constructor(private host: { readonly ready:boolean; mask:Box; prepare():Promise<void> },
      private note:(text:string|null)=>void, private publish:()=>void, private owner?:AbortSignal,
      private railOccupied?:()=>boolean) {}
  get loading() { return this.announced; }
  // Prefetch and Follow can start the same job well before a visitor sees paper.
  paperFrame(now:number, target:Point, following:boolean) {
    if (!this.attempt || following || !this.contains(target.x,target.z) || this.failed ||
        this.host.ready || this.disposed || this.owner?.aborted) {
      this.leavePaper();
      return;
    }
    this.paperSince ??= now;
    if (!this.announced && now - this.paperSince >= 1000) {
      this.announced = true;
      this.note('Loading Buckhead...');
    }
  }
  leavePaper() {
    this.paperSince = undefined;
    if (this.announced) {
      this.announced = false;
      this.note(null);
    }
  }
  contains(x:number,z:number) {
    const [left,top,right,bottom] = this.host.mask;
    return x>=left && x<=right && z>=top && z<bottom;
  }
  reveal() { this.revealed = true; }
  // Station can publish before reveal, while the camera is still south of
  // the approach. Start the same opening after reveal, never retry a failure.
  holdDirectR16() {
    if (this.host.ready || this.failed || this.disposed || this.owner?.aborted) return false;
    if (this.revealed && !this.attempt) void this.start();
    return true;
  }
  approach(z:number) {
    if (z > this.host.mask[3]+stripApproachM) {
      this.railRetry = false;
      return;
    }
    if (!this.revealed || this.host.ready || this.attempt || this.disposed || this.owner?.aborted) return;
    if (!this.failed) void this.start();
    else if (this.railRetry && this.railOccupied && !this.railOccupied()) {
      this.note(null);
      void this.retry();
    }
  }
  // Manual destinations can stand on the loading ground. They supersede
  // a pending full-board frame without taking ownership of its download.
  visit(x:number,z:number) {
    this.cancel();
    if (this.contains(x,z) && !this.host.ready) {
      if (this.failed) this.showFailure();
      else void this.start();
    }
  }
  cancel() { this.boardFrame = undefined; }
  dispose() { this.disposed = true; this.leavePaper(); this.cancel(); }
  // Re-evaluate both directions every frame. Only an active Follow still
  // inside a missing, loadable row may suppress ordinary framing.
  private canHold(active:boolean, inside:boolean, ready:boolean, failed:boolean) {
    return active && inside && !ready && !failed && !this.disposed && !this.owner?.aborted;
  }
  holdFollow(point:Point, active = true) {
    return this.waitForCover(active, this.contains(point.x,point.z));
  }
  private waitForCover(active:boolean, inside:boolean) {
    if (!this.canHold(active, inside, this.host.ready, this.failed)) return false;
    this.cancel();
    void this.start();
    return true;
  }
  private returning?: Promise<void>;
  private retryAfter = 0;
  private sample?: { id:string; z:number; sim:number };
  // Timetable fixes need not carry speed. Measure progress toward the row
  // in simulated metres per second, ignoring seeks and trip changes.
  private approaching(p:Point & {id?:string; heading?:number}, r:NonNullable<TrainHoldState['bounds']>, sim:number) {
    if (!p.id || p.heading === undefined) return false;
    const last = this.sample;
    const dt = last ? (sim-last.sim)/1000 : 0;
    const north = Math.cos(p.heading*Math.PI/180) > 0;
    const distance = north ? p.z-r.maxZ : r.minZ-p.z;
    const speed = last && last.id===p.id && dt>0 && dt<=2
      ? (north ? last.z-p.z : p.z-last.z)/dt : 0;
    if (!last || last.id!==p.id || dt<0 || dt>=.25) this.sample={id:p.id,z:p.z,sim};
    // Allow for the shared atlas as well as the far backing. A stationary
    // train close to the seam can depart before the next live fix.
    return distance>=0 && distance<=Math.max(800,Math.min(3000,90*speed));
  }
  // The camera can still be in Buckhead, where the strip owns the detail
  // ticket. Request the backing directly rather than waiting for a pan to
  // release that ticket. Keep seeking the train even across a whole row.
  holdTrain(point: Point & { id?:string; heading?:number; aim?: readonly Point[]; cabBeyondStation?: boolean }, camera: Point, west: TrainHoldState,
      hold: FollowHold, now: number, sim: number) {
    const seam = this.host.mask[3];
    // A six-car train's lead enters R16 about 60 m before its centre.
    const lead = point.aim?.[0] ?? point;
    // The shared south edge belongs to Brookwood. A new Follow downtown
    // must never wait for an unrelated row just because the camera is north.
    const r = west.bounds;
    const inside = insideR16(lead, r);
    const early = this.revealed && west.active && r && this.approaching(point,r,sim);
    if (early && !this.failed && !this.host.ready && !this.attempt) void this.start();
    const requestWest = this.host.ready && camera.z < seam &&
      this.canHold(west.active, inside, west.ready, west.unavailable) && west.ensure;
    if (west.ready || west.unavailable) this.retryAfter = 0;
    // Bare far terrain is not a railway. Either the detailed R16 row
    // or the published through line can provide the missing track.
    const needsTrack = !!point.cabBeyondStation && !west.ready && !!r &&
      point.z >= r.minZ && point.x >= r.minX && point.x <= r.maxX;
    const prepareWest = requestWest || (early && !west.ready && !west.far && !west.unavailable && west.ensure);
    if (prepareWest && !this.returning && now >= this.retryAfter) {
      // A failed backing has its own retry policy. Avoid a promise per
      // frame while it is unavailable, but recover if a loaded row drops.
      this.retryAfter = now + 1000;
      this.returning = prepareWest().finally(() => { this.returning = undefined; });
    }
    if (!this.waitForCover(west.active, needsTrack || this.contains(point.x,point.z)) && !requestWest) return false;
    hold.hold(now, sim);
    return true;
  }
  private showFailure() {
    this.note('Buckhead couldn’t load. You can still explore the rest of City.');
  }
  waitForBoard(frame:()=>void) {
    this.cancel();
    if (this.host.ready) return false;
    this.boardFrame = frame;
    if (this.failed) {
      this.showFailure();
      return false;
    }
    void this.start();
    return true;
  }
  retry() { this.failed = this.railRetry = false; return this.start(); }
  start():Promise<boolean> {
    if (this.disposed || this.owner?.aborted || this.failed) return Promise.resolve(false);
    if (this.attempt) return this.attempt;
    if (this.host.ready) return Promise.resolve(true);
    this.attempt = this.host.prepare().then(() => {
      if (this.disposed || this.owner?.aborted) return false;
      this.leavePaper();
      this.publish();
      const next = this.boardFrame;
      this.cancel();
      next?.();
      return true;
    }, error => {
      if (!this.disposed && !this.owner?.aborted) {
        // Replace the loading text in one update, without flashing the feed notice.
        this.paperSince = undefined;
        this.announced = false;
        this.failed = true;
        this.railRetry = error instanceof RailOpeningBusy;
        this.showFailure();
        this.boardFrame?.();
      }
      return false;
    }).finally(()=>{ this.attempt = undefined; });
    return this.attempt;
  }
}
