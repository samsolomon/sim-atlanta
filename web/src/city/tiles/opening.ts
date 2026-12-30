import type { FollowHold } from '../follow-hold';
import type { Box } from './packets';

export const stripApproachM = 3000;
type Point = { x:number; z:number };

// Camera destinations are replaceable. A drag never supplies a continuation.
export class StripOpening {
  private attempt?: Promise<boolean>;
  private failed = false;
  private disposed = false;
  private revealed = false;
  private intent?: { land():void; point?:Point; fallback?():void };
  constructor(private host: { readonly ready:boolean; mask:Box; prepare():Promise<void> },
      private note:(text:string|null)=>void, private publish:()=>void, private owner?:AbortSignal) {}
  get pending() { return this.intent?.point; }
  contains(x:number,z:number) {
    const [left,top,right,bottom] = this.host.mask;
    return x>=left && x<=right && z>=top && z<bottom;
  }
  reveal() { this.revealed = true; }
  approach(z:number) {
    if (this.revealed && z <= this.host.mask[3]+stripApproachM && !this.host.ready && !this.attempt && !this.failed)
      void this.start();
  }
  cancel() { this.intent = undefined; }
  dispose() { this.disposed = true; this.cancel(); }
  holdFollow(point:Point) {
    if (!this.contains(point.x,point.z) || this.host.ready || this.disposed) return false;
    this.cancel();
    if (this.failed) return false;
    void this.start();
    return true;
  }
  private returning?: Promise<void>;
  private retryAfter = 0;
  // The camera can still be in Buckhead, where the strip owns the detail
  // ticket. Request the backing directly rather than waiting for a pan to
  // release that ticket. Keep seeking the train even across a whole row.
  holdTrain(point: Point & { aim?: readonly Point[] }, camera: Point, westReady: boolean, ensureWest: (() => Promise<void>) | undefined,
      hold: FollowHold, now: number, sim: number) {
    const seam = this.host.mask[3];
    // A six-car train's lead enters R16 about 60 m before its centre.
    const lead = point.aim?.[0] ?? point;
    const south = this.host.ready && !this.disposed && camera.z < seam && lead.z >= seam && !westReady;
    if (westReady) this.retryAfter = 0;
    if (!this.holdFollow(point) && !south) return false;
    if (south && ensureWest && !this.returning && now >= this.retryAfter) {
      // A failed backing has its own retry policy. Avoid a promise per
      // frame while it is unavailable, but recover if a loaded row drops.
      this.retryAfter = now + 1000;
      this.returning = ensureWest().finally(() => { this.returning = undefined; });
    }
    hold.hold(now, sim);
    return true;
  }
  private showFailure() {
    this.note('Buckhead couldn’t load. You can still explore the rest of City.');
  }
  wait(land:()=>void, point?:Point, fallback?:()=>void) {
    this.cancel();
    if (this.host.ready || (point && !this.contains(point.x,point.z))) return false;
    this.intent = { land,point,fallback };
    if (this.failed) {
      this.showFailure();
      return false;
    }
    void this.start();
    return true;
  }
  retry() { this.failed = false; return this.start(); }
  start():Promise<boolean> {
    if (this.disposed || this.owner?.aborted || this.failed) return Promise.resolve(false);
    if (this.attempt) return this.attempt;
    if (this.host.ready) return Promise.resolve(true);
    this.attempt = this.host.prepare().then(() => {
      if (this.disposed || this.owner?.aborted) return false;
      this.publish();
      const next = this.intent;
      this.cancel();
      next?.land();
      return true;
    }, () => {
      if (!this.disposed && !this.owner?.aborted) {
        this.failed = true;
        this.showFailure();
        this.intent?.fallback?.();
      }
      return false;
    }).finally(()=>{ this.attempt = undefined; });
    return this.attempt;
  }
}
