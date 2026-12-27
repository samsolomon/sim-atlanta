import { DoubleSide, Group, Mesh, MeshLambertMaterial, Plane, Vector3 } from 'three';
import { patchFacades } from '../../materials/facade';
import type { StripHost } from '../strip-camera';
import type { StreamHost } from '../stream/stream-city';
import { Driver, type Crossing } from './driver';
import { nearest, StripRuntime, type Pin, type Row } from './runtime';
import { cost, sum, type Tier } from './selection';
import type { Box, Look } from './packets';
import { paintCover } from './paint';
import { decodePlaceholder, eastPlaceholderFile, southPlaceholderFile } from '../placeholder-data';
import { packing, paintChild } from './atlas';
import { trace } from './trace';

// Retain at most four east forms plus R16. The old board, agents, shadows
// and post allowances use the same units as the study's shared reservation.
export function sharedCost(look: Look, tier: Tier) {
  const c = look.coverage, parents = Object.values(look.parents);
  const largest = (key: 'decoded' | 'triangles') =>
    parents.map(p => p[key]).sort((a,b) => b-a).slice(0,4).reduce((a,b)=>a+b,0);
  const map = tier === 'low' ? 425*2000 : 850*4000;
  return cost(c.separateBytes! + largest('decoded')*3 + Math.ceil(map*16/3) + 10*2**20,
    c.triangles! + largest('triangles') + 150024, c.separateDraws! + 2 + 32);
}

// Host upload sees all three kinds before publication: shared masses, the
// atlas sheet and private child slots. Slot release disposes its material.
export class WetMaterials {
  private live = new Set<MeshLambertMaterial>();
  private shade = 1;
  register(group: Group) {
    for (const mesh of group.children) {
      if (!(mesh instanceof Mesh)) continue;
      const m = mesh.material;
      if (!(m instanceof MeshLambertMaterial) || this.live.has(m)) continue;
      this.live.add(m);
      m.color.setScalar(this.shade);
      const drop = () => { this.live.delete(m); m.removeEventListener('dispose', drop); };
      m.addEventListener('dispose', drop);
    }
  }
  setWet(factor: number) {
    const shade = 1 - .3 * factor;
    if (shade === this.shade) return;
    this.shade = shade;
    for (const m of this.live) m.color.setScalar(shade);
  }
}

export class Bridge implements StripHost {
  get ready() { return this.rows.length > 0; }
  private life = new AbortController();
  driver?: Driver;
  private controller?: AbortController;
  private retry?: ReturnType<typeof setTimeout>;
  private north = false;
  private desired?: { x: number; z: number };
  private opening = true;
  private styles = new Map<string,{ ground?: string; paint?: string }>();
  private files = new Map<import('./packets').Backing, ArrayBuffer>();
  private repaint = new Map<string, () => void>();
  decode(file: string, bytes: ArrayBuffer) {
    const group = file === eastPlaceholderFile ? 'east' : file === southPlaceholderFile ? 'south' : 'board';
    this.files.set(group,bytes);
    if (this.ready) void this.style(group,bytes);
    return decodePlaceholder(bytes);
  }
  private async style(group: import('./packets').Backing, bytes: ArrayBuffer) {
    this.files.delete(group);
    try {
      const styles = await this.runtime.styles(group,bytes);
      for (const [id,s] of Object.entries(styles)) {
        this.styles.set(id,s);
        this.repaint.get(id)?.();
        this.repaint.delete(id);
      }
    } catch { /* Leave the base colours in place if optional paint is unavailable. */ }
  }
  paint(geometry: import('three').BufferGeometry, area: import('../placeholder-data').PlaceholderAreaData,
      normals: boolean) {
    const id = area.area.id;
    const apply = () => paintCover(geometry,area,normals,this.styles.get(id));
    apply();
    if (!this.styles.has(id)) this.repaint.set(id,apply);
  }
  async prepare() {
    const runtime = this.runtime;
    try {
      runtime.start();
      const look = await runtime.coverage();
      const rows = await runtime.rows();
      if (rows.some(row => !Number.isFinite(row.y)) || JSON.stringify(this.mask) !== JSON.stringify(await runtime.bounds()))
        throw Error('Mismatched camera index');
      const shared = sharedCost(look,runtime.selection.tier);
      await runtime.base(undefined,async peak=>{
        await this.driver?.makeRoom(sum([peak,shared]),this.life.signal);
        this.life.signal.throwIfAborted();
        if (!runtime.selection.charge('shared',shared)) throw Error('Shared strip budget');
      });
      this.rows.push(...rows);
      trace?.('cover-ready',rows.length);
      for (const [group,bytes] of this.files) void this.style(group,bytes);
    } catch (e) {
      runtime.resetOpening();
      throw e;
    } finally { this.driver?.finishOpening(this.life.signal.aborted); }
  }
  constructor(readonly runtime: StripRuntime, readonly root: Group, readonly rows: Row[],
      readonly mask: Box, readonly night: { value: number }, private release: () => void,
      private wet = new WetMaterials()) {}
  setWet(factor: number) { this.wet.setWet(factor); }
  driverClass(crossing: Omit<Crossing,'yieldNorth'|'reclaim'|'resumeDetail'>) {
    const scene = this;
    return class extends Driver {
      constructor(host: StreamHost) {
        super(host, { ...crossing, yieldNorth: () => scene.north,
          reclaim: () => scene.reclaim(),
          resumeDetail: () => {
            // Reclaim cancelled the reader. A stationary observer will never
            // resend this selection. A newer reader already waits on the ledger.
            if (scene.desired && !scene.controller) scene.move(scene.desired.x,scene.desired.z,false);
          } }, scene.runtime.selection);
        scene.driver = this;
      }
    };
  }
  takeOpening(row: string) {
    if (!this.opening || row !== 'east-s1') return false;
    this.opening = false;
    return true;
  }
  get yielding() { return this.north; }
  point(x: number, z: number) {
    const [left,top,right,bottom] = this.mask;
    if (z < bottom) return { x: Math.max(left,Math.min(right,x)), z: Math.max(top,z) };
  }
  height(x: number, z: number) {
    const p = this.point(x,z);
    if (p) return nearest(this.rows,p.x,p.z)[0]?.y;
  }
  selection(x: number, z: number, overview: boolean) {
    return overview ? 'overview' : nearest(this.rows,x,z).slice(0,this.runtime.selection.tier==='low'?2:4).map(r=>r.key).join(',');
  }
  refresh() {}
  private cancel() {
    clearTimeout(this.retry);
    this.controller?.abort();
    this.controller = undefined;
  }
  reclaim() {
    this.cancel();
    this.runtime.selection.release('children');
  }
  move(x: number, z: number, overview: boolean) {
    this.north = z <= this.mask[3]-20 || (this.north && z < this.mask[3]);
    this.desired = this.north && !overview ? { x,z } : undefined;
    if (!this.desired) { this.reclaim(); return; }
    this.cancel();
    const { signal } = this.controller = new AbortController();
    const run = async (attempt: number) => {
      if (signal.aborted) return;
      if (this.runtime.selection.charged('near/r16')) {
        this.retry = setTimeout(() => void run(attempt), 150);
        return;
      }
      try { await this.runtime.select(x,z,false,signal); }
      catch (e) {
        if (signal.aborted) return;
        trace?.('detail-miss',attempt);
        if (attempt === 0) this.runtime.selection.release('children');
        if (attempt < 3) this.retry = setTimeout(() => void run(attempt+1), [250,1000,4000][attempt]);
      }
    };
    void run(0);
  }
  dispose() {
    this.desired = undefined;
    this.life.abort();
    this.cancel();
    this.runtime.dispose();
    this.root.removeFromParent();
    this.release();
  }
}

declare const __CITY_STRIP_TEST__: boolean;
export function dormant(pin: Pin, mask: Box, tier: Tier, owner?: AbortSignal) {
  const root = new Group(), night = { value: 0 };
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  patchFacades(material,night,{ darkBacks: true });
  material.clippingPlanes = [[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>new Plane(new Vector3(x,0,z),50000));
  const uniform = __CITY_STRIP_TEST__ && new URLSearchParams(location.search).get('packing') === 'uniform';
  const wet = new WetMaterials();
  const runtime = new StripRuntime(pin, { root, masses: material, paint: paintChild, packing: packing(tier,uniform),
    async upload(group, signal) {
      signal.throwIfAborted();
      wet.register(group);
      group.updateMatrixWorld();
    } }, tier, fetch, 8000, owner, true);
  return new Bridge(runtime,root,[],mask,night,()=>material.dispose(),wet);
}
