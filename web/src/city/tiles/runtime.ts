// #region lab-models
import { placeLabModels, replaceLabShells } from './lab-models';
declare const __CITY_LAB_MODELS__: boolean;
// #endregion lab-models
import { Box3, Frustum, Matrix4, BufferAttribute, Group, type Mesh, type Material, type Object3D } from 'three';
import { ExpiredRelease, Reader, json, verify, type Backing, type Look, type Ref, type Binary, type MeshPacket, type Packet, type Pin, type Row } from './packets';
import { Selection, cost, sum, together, type Tier } from './selection';
import { geometry, place, shared, unpack } from './upload';
import { paintTrial } from './lane-paint';
import { releasedBytes, restoreBytes, restorePeak, roadCost, StripRoad } from './strip-road';
import { railCut } from './north-track';
import { yieldArmourCoarse } from './armour-ground';
import { NearTrees, readGrove, treeCap, treeCost, type Grove } from './near-trees';
import { decodeStyles } from './paint';
import { StreetLamps, streetLampCost, type TrafficHeads } from './street-lamps';
import { RailArea } from './rail-area';
import { farCrownDay } from '../../landscape/far-crown';
import { circleRecords, replayBytes, type CrownReplay, type Reload } from './crowns';
import { Atlas, layout, type Packing } from './atlas';
import type { Decoded } from './decode';

export type { Pin, Row } from './packets';
export interface Paint {
  // The owner supplies a private slot in an existing material pool. It must
  // copy the bitmap synchronously without touching the outgoing slot.
  (row: Row, image: ImageBitmap, slot: number, overview: boolean): { material: Material; release(): void; redraw?(bitmap: ImageBitmap, crowns?: CrownReplay): void };
}
export interface Host {
  root: Object3D;
  masses: Material;
  /** How dark it is, for the lamp pools in the ground sheets. */
  night?: { value: number };
  paint: Paint;
  packing?: Packing;
  // Warm the detached batch, including any asynchronous renderer preparation.
  upload(group: Group, signal: AbortSignal): Promise<void>;
}

export function nearest(rows: Row[], x: number, z: number) {
  const distance = ({ coverage: [u,v,a,b] }: Row) => Math.hypot(Math.max(u-x,0,x-a), Math.max(v-z,0,z-b));
  return rows.filter(r => distance(r) < 400)
    .sort((a,b) => distance(a)-distance(b) || a.key.localeCompare(b.key)).slice(0,4);
}

// At 2828 the grid point can be outside the frame while the road on
// its near side is still visible. Test a 100 m margin around the join.
export function cornerRows(rows: Row[], camera?: import('three').PerspectiveCamera) {
  const extras = rows.slice(2).filter(r=>r.cornerPaint);
  if (!extras.length || !camera) return extras;
  const x = Math.max(...rows.map(r=>r.coverage[0]));
  const z = Math.max(...rows.map(r=>r.coverage[1]));
  const heights = rows.map(r=>r.y ?? 0);
  const box = new Box3();
  box.min.set(x-100,Math.min(...heights)-40,z-100);
  box.max.set(x+100,Math.max(...heights)+40,z+100);
  camera.updateMatrixWorld();
  const clip = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  return new Frustum().setFromProjectionMatrix(clip).intersectsBox(box) ? extras : [];
}

function transient(ref: Packet) {
  // Response, JSON text and decoded base64 string. Geometry and upload are
  // charged separately. PNG packets go straight to the image decoder.
  return ref.base64 ? 5 * ref.base64.bytes : ref.bytes;
}
function bytes(ref: MeshPacket) { return 2 * ref.bytes; }

// Its three attributes and the plain index the page makes for it.
function bankBytes(ref: MeshPacket) { return ref.bytes + 2 * ref.layout.p[2] / 3; }

export function child(row: Row, slot: number, far: boolean, tier: Tier) {
  const width = row.coverage[2] - row.coverage[0];
  const key = far ? row.far ?? 'far' + width : '' + width;
  const detail = row[slot < 2 ? tier : 'low'];
  const outer = !far && slot > 1 && tier === 'high' ? row.outer : undefined;    // with I-85, which Low does not draw
  const terrain = far ? row.coarse : row.terrain;
  const mesh = far ? row.skyline : outer?.mesh ?? detail.mesh;
  const bank = far ? undefined : row.bank;
  const size = far ? 192 : slot < 2 ? detail.width : 512;
  const paint = outer?.paint ?? row.paint[size];
  const image = 4 * size * size;
  const resident = cost(bytes(terrain) + (mesh ? bytes(mesh) : 0) + (bank ? 2*bankBytes(bank) : 0) + image + Math.ceil(image*4/3),
    (mesh?.layout.idx[2] ?? 0)/3 + (bank ? bank.layout.p[2]/9 : 0), (mesh ? 2 : 1) + (bank ? 1 : 0));
  const extra = image + paint.bytes + (far ? 0 : transient(terrain) + (mesh ? transient(mesh) : 0) + (bank ? transient(bank) : 0));
  return { row, key, terrain, mesh, bank, paint, size, resident, extra };
}

type Pair = Awaited<ReturnType<Reader['open']>>;

// Allocate one instance per scene. The pin is copied before the first await.
// Neither a refresh of the deployment nor a new scene can change this pair.
export class StripRuntime {
  readonly selection: Selection;
  private reader: Reader;
  private readonly pin: Pin;
  private pair?: Promise<Pair>;
  private parents?: Group;
  get packed() { return !!this.host.packing; }
  atlas?: Atlas;
  private day = farCrownDay(180);
  private nearDay = 180;
  private trees?: NearTrees;
  treeView?: { camera: import('three').PerspectiveCamera; changed(): void };
  // Call before publishing full landmark and car models on this selection.
  // Reclaim on each new selection. False leaves their lighter forms in place.
  shareTreeBudget(visibleTriangles: () => number, now = performance.now()) {
    if (!this.trees) return false;
    const before = this.trees.detailCount;
    const accepted = this.trees.share(visibleTriangles,now);
    if (this.trees.detailCount !== before) this.treeView?.changed();
    return accepted;
  }

  private repaintCorners?: () => void;
  setSeason(day: number) {
    this.nearDay = day;
    this.trees?.setSeason(day);
    this.day = farCrownDay(day);
    this.atlas?.crowns?.setDay(this.day);
    this.atlas?.skyline.setDay(this.day);
  }
  private street?: StreetLamps;
  private trafficHeads?: TrafficHeads;
  excludeTrafficHeads(keys: TrafficHeads) {
    this.trafficHeads = keys;
    this.street?.excludeTrafficHeads(keys);
  }
  /** Lamps and signals follow the camera target, and signal heads the scene clock. */
  updateStreet(x: number, z: number, clockMs: number, night = 0) {
    this.street?.update(x,z,(clockMs-Date.UTC(2026,0,1))/1000,night);
  }
  private current?: Group;
  armourYard = false;
  private published = new Map<string, RailArea>();
  get railAreas(): ReadonlyMap<string, Omit<RailArea, 'dispose'>> { return this.published; }
  private readonly lifetime = new AbortController();
  constructor(pin: Pin, private readonly host: Host, tier: Tier, private readonly get?: typeof fetch,
      private readonly timeoutMs = 8000, owner?: AbortSignal, deferred = false) {
    this.selection = new Selection(tier, timeoutMs);
    this.pin = structuredClone(pin);
    this.reader = new Reader(get);
    if (owner?.aborted) { this.dispose(); return; }
    else owner?.addEventListener('abort', () => this.dispose(), { once: true, signal: this.lifetime.signal });
    if (!deferred) this.start();
  }
  start() {
    this.lifetime.signal.throwIfAborted();
    if (this.pair) return;
    const copy = this.pin;
    const n = copy.look.bytes + copy.strip.bytes;
    this.pair = this.selection.replace('indices', cost(n*8), cost(n*4), async signal => {
      const value = await this.reader.open(copy, signal);
      return { value, attach() {}, dispose() {} };
    });
    // The first consumer may be delayed until the scene's materials are ready.
    void this.pair.catch(() => {});
  }
  // Retry the same deployment. Keep City row reservations on this ledger.
  resetOpening() {
    if (this.parents || this.lifetime.signal.aborted) return;
    this.selection.release('indices');
    this.selection.release('shared');
    this.reader = new Reader(this.get);
    this.pair = undefined;
  }
  private indices() {
    if (!this.pair) throw Error('Disposed strip');
    return this.pair;
  }
  async bounds() { return [...(await this.indices()).strip.mask]; }
  async coverage() { return (await this.indices()).look; }
  get backing() { return this.parents; }
  get detail() { return this.current; }
  async rows() { return structuredClone((await this.indices()).strip.rows); }
  /**
   * The far road drops its arrays once they are on the graphics card (strip-road.ts), and only then gives their bytes
   * back. After a lost context it takes its packet again, most likely from the browser's cache, and stays hidden until
   * it has it. `room` drops optional detail when the ledger is full. `done` asks for detail again, each time the road gives its room back.
   */
  watchContext(canvas: EventTarget, { room, done, retryMs = 5000 }: { room?(): void; done?(): void; retryMs?: number } = {}) {
    canvas.addEventListener('webglcontextlost', () => {
      const road = this.atlas?.road;
      // One reload at a time. A second loss before its arrays arrive changes nothing: they go to whichever context is next.
      if (road?.lost() && this.reloading !== road) void this.reloadRoad(road,room,done,retryMs);
    }, { signal: this.lifetime.signal });
  }
  private reloading?: StripRoad;
  private async reloadRoad(road: StripRoad, room: (() => void) | undefined, done: (() => void) | undefined, retryMs: number) {
    const life = this.lifetime.signal, id = 'road-restore';
    const live = () => !life.aborted && this.atlas?.road === road;
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve,ms));
    let failed = 0;
    // Detail may have been dropped for this ticket, or refused while it was held. Either way, ask again when it goes.
    const finish = () => {
      this.selection.release(id);
      if (!life.aborted) done?.();
    };
    this.reloading = road;
    try {
      // The packet it was built from. The index may hold another road for the other tier.
      const { spec } = road;
      while (live()) {
        if (!this.selection.charge(id,cost(restorePeak(spec)))) {
          // The detail's own reader may take a moment to drain.
          room?.();
          if (!this.selection.charge(id,cost(restorePeak(spec)))) { await wait(250); continue; }
        }
        const stop = new AbortController(), abort = () => stop.abort();
        const timer = setTimeout(abort,8000);
        life.addEventListener('abort',abort,{ once: true });
        try {
          // Its own reader: another file's 404 must not keep the road from a packet that may still be in the cache.
          const get = this.get ?? fetch;
          const data = await new Reader(failed ? (url,init) => get(url,{ ...init,cache:'reload' }) : this.get).packet(spec,stop.signal);
          if (!live()) return finish();
          this.selection.charge(id,cost(restoreBytes(spec)));
          road.freed = finish;
          road.restore(data);
          return;
        } catch (error) {
          finish();
          // This release is gone from the server. The road stays hidden until the page is loaded again.
          if (error instanceof ExpiredRelease) return;
        } finally {
          clearTimeout(timer);
          life.removeEventListener('abort',abort);
        }
        // The next try may drop the detail again, so a server that stays down is asked less and less often.
        await wait(Math.min(retryMs*2**failed++,60_000));
      }
    } catch { finish(); } finally { if (this.reloading === road) this.reloading = undefined; }
  }

  dispose() {
    this.pair = undefined;
    this.lifetime.abort();
    this.selection.dispose();
  }
  async styles(group: Backing, decoded: ArrayBuffer | Ref, owner?: AbortSignal, loaded?: Look) {
    // A supplied index lets the bridge charge the job before row admission resumes.
    const look = loaded ?? (await this.indices()).look;
    const ref = look.coverage.styles[group];
    return this.selection.replace('style/'+group, cost(ref.bytes*8), cost(ref.bytes), async signal => {
      const expected = look.coverage.backing[group];
      if (decoded instanceof ArrayBuffer) await verify(expected, decoded);
      else if (expected.hash !== decoded.hash || expected.bytes !== decoded.bytes) throw Error('Wrong placeholder source');
      const value = decodeStyles(json(await this.reader.packet(ref, signal)));
      return { value, attach: () => this.reader.active(signal), dispose() {} };
    }, owner);
  }

  // One Worker at a time per row. The group is unavailable to its consumer
  // until all compact cells (or the entire upper level) have decoded.
  async layer(id: string, owner?: AbortSignal) {
    const { look } = await this.indices();
    const upper = Object.hasOwn(look.upper, id);
    const cells = Object.hasOwn(look.rows, id) ? look.rows[id] : [];
    const refs: Binary[] = upper ? [look.upper[id]] : cells.map(c => c.compact);
    if (!refs.length || refs.some(ref => ref.ext !== 'bin')) throw Error('Unlisted strip layer');
    const raw = refs.reduce((n,r) => n + r.raw, 0);
    const size = cells.reduce((n,c) => n+c.decoded, 0);
    // Each triangle in the JSON index arrays needs at least six bytes.
    // Check the decoded count before publishing either of the two draws.
    const triangles = upper ? Math.ceil(raw/6) : cells.reduce((n,c) => n+c.triangles, 0);
    const scratch = upper ? 0 : look.parents[id].transient;
    const peak = cost(scratch + raw*6 + size*6 + refs.reduce((n,r) => n+r.bytes, 0), triangles, 2);
    const resident = cost(upper ? raw*2 : size*4, triangles, peak.draws);
    return this.selection.replace('layer/'+id, peak, resident, async signal => {
      const value: Decoded[] = [];
      let used = 0;
      for (const ref of refs) {
        const data = await this.reader.packet(ref, signal);
        const result = await unpack({ kind: upper ? 'upper' : 'compact', data, raw: ref.raw }, signal);
        used += Object.values(result).reduce((n,v) => n + (typeof v === 'string' ? 0 : v.byteLength), 0);
        if (result.kind === 'upper' && (result.indices.length + result.idx.length)/3 > triangles)
          throw Error('Upper layer exceeded reservation');
        if (used > resident.bytes || (!upper && result.idx.length !== cells[value.length].triangles*3))
          throw Error('Strip layer exceeded reservation');
        value.push(result);
      }
      const top = value[0];
      const measured = top.kind === 'upper'
        ? cost(resident.bytes,(top.indices.length + top.idx.length)/3,2) : resident;
      return { value, measured, attach: () => this.reader.active(signal), dispose() { value.length = 0; } };
    }, owner);
  }

  // These immutable PNGs are also staged individually. The browser can
  // satisfy a hit from HTTP cache. On failure retry the same pinned hash
  // bypassing that cache. A missing pin stops only the paint replay.
  private reloadPaint: Reload = async (row, draw, owner, retry) => {
    const ref = row.paint[192];
    const reader = new Reader(retry
      ? (url,init)=>(this.get ?? fetch)(url,{...init,cache:'reload'})
      : this.get);
    const id = 'season-paint';
    // The resident scratch covers the bitmap. Reserve both the compressed
    // response and the decoder's blob while this one reader is live.
    await this.selection.replace(id,cost(2*ref.bytes),cost(0),async signal=>{
      const png = await reader.packet(ref,signal);
      const bitmap = await createImageBitmap(new Blob([png],{type:'image/png'}));
      return {
        value: undefined,
        attach() {
          if (bitmap.width!==192 || bitmap.height!==192) throw Error('Wrong strip paint');
          draw(bitmap);
        },
        dispose() { bitmap.close(); },
      };
    },owner);
    this.selection.release(id);
  };

  async base(owner?: AbortSignal, reserve?: (peak: ReturnType<typeof cost>)=>Promise<void>, beforeUpload?: (atlas: Atlas)=>void) {
    const { strip } = await this.indices();
    if (this.parents) return;
    if (this.host.packing) return this.select(0, 0, true, owner, reserve, false, beforeUpload);
    const resident = sum(strip.rows.map(({ fallback: f }) => cost(bytes(f), f.layout.idx[2]/3, 1)));
    const peak = sum([resident, cost(strip.rows.reduce((n,r) => n + transient(r.fallback), 0))]);
    if (reserve) await reserve(peak);
    await this.selection.replace('strip-base', peak, resident, async signal => {
      const group = new Group();
      const dispose = () => {
        group.removeFromParent();
        for (const mesh of group.children) (mesh as Mesh).geometry.dispose();
        if (this.parents === group) this.parents = undefined;
      };
      try {
        for (let i = 0; i < strip.rows.length; i += 6) {
          await together(strip.rows.slice(i,i+6).map(async row => {
            const g = geometry(row.fallback, await this.reader.packet(row.fallback, signal));
            place(group, row, g, this.host.masses);
          }));
        }
        this.reader.active(signal);
        await this.host.upload(group, signal);
        return { value: undefined, dispose, attach: () => {
          this.reader.active(signal);
          this.host.root.add(group);
          this.parents = group;
        }};
      } catch (error) { dispose(); throw error; }
    }, owner);
  }

  deferredPaint?: ReturnType<typeof cost>;

  // Independent of the sharp pair. Never charge or publish a sheet after
  // its owner has gone, including while a native decoder is draining.
  private async paintExtras(rows: Row[], owner?: AbortSignal) {
    const atlas = this.atlas, group = this.current;
    if (!atlas || !group || !rows.length) return;
    const sheet = 4*256*256;
    const resident = sum(rows.map(row=>cost(2*sheet+Math.ceil(sheet*4/3)+row.coarse.layout.p[2]/3*4,0,1)));
    const peak = sum([resident,...rows.map(row=>cost(2*row.cornerPaint!.bytes))]);
    if (this.selection.draining('corner-input') || !this.selection.fits(peak)) {
      this.deferredPaint = peak;
      return;
    }
    const deadline = AbortSignal.timeout(Math.min(1500,Math.floor(this.timeoutMs/4)));
    try {
      await this.selection.replace('corner-input',peak,resident,async signal=>{
        const images: ImageBitmap[] = [];
        const slots: ReturnType<Paint>[] = [];
        const hidden = new Set(this.published.keys());
        const redraw = () => slots.forEach((slot,i)=>slot.redraw?.(images[i],atlas.crowns));
        const dispose = () => {
          if (this.repaintCorners===redraw) {
            this.repaintCorners = undefined;
            atlas.show(hidden);
          }
          for (const slot of slots) slot.release();
          for (const image of images) image?.close();
        };
        try {
          await together(rows.map(async (row,i)=>{
            const png = await new Reader(this.get).packet(row.cornerPaint!,signal);
            const image = images[i] = await createImageBitmap(new Blob([png],{type:'image/png'}));
            if (image.width!==256 || image.height!==256) throw Error('Wrong strip paint');
          }));
          signal.throwIfAborted();
          for (const [i,row] of rows.entries()) slots.push(this.host.paint(structuredClone(row),images[i],2+i,false));
          return { value:undefined, dispose, attach:()=>{
            if (this.current!==group) throw Error('Strip backing lost');
            redraw();
            this.repaintCorners = redraw;
            atlas.show(hidden,new Map(rows.map((row,i)=>[row.key,slots[i].material])));
          }};
        } catch (error) { dispose(); throw error; }
      },owner ? AbortSignal.any([owner,deadline]) : deadline);
    } catch {
      // The original overview is still valid if optional art is missing.
      owner?.throwIfAborted();
    }
  }

  async select(x: number, z: number, overview: boolean, owner?: AbortSignal, reserve?: (peak: ReturnType<typeof cost>)=>Promise<void>, compact = false, beforeUpload?: (atlas: Atlas)=>void): Promise<void> {
    const { strip } = await this.indices();
    const plan = overview && this.host.packing ? layout(this.host.packing,!!strip.corners) : undefined;
    const pin = !!plan;
    if (!pin && !this.parents) throw Error('Strip backing unavailable');
    owner?.throwIfAborted();
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw Error('Invalid strip target');
    // Supersession invalidates the old publication immediately. A still
    // draining ticket refuses the new move until the owner retries it.
    if (!pin) {
      this.selection.release('corner-input');
      this.selection.cancel('children');
      this.deferredPaint = undefined;
    }
    // The camera owns join hysteresis. Bridge waits for R16 to release
    // before requesting detail, even on the western side of the join.
    const candidates = overview ? strip.rows : z > strip.mask[3] + 200 ? [] :
      nearest(strip.rows, x, z);
    const low = !overview && this.host.packing && this.selection.tier === 'low';
    const rows = low ? candidates.slice(0,2) : candidates;
    const corners = low && !compact ? cornerRows(candidates,this.treeView?.camera) : [];
    if (!rows.length) { this.selection.release('children'); return; }
    if (low && !compact && this.current && this.published.size===rows.length && rows.every(r=>this.published.has(r.key)))
      return this.paintExtras(corners,owner);
    const items = rows.map((row,i) => child(row,compact ? i+2 : i,overview,this.selection.tier));
    const keys = [...new Set(items.map(i => i.key))];
    const indices = keys.map(key => strip.shared[key]);
    const image = plan ? 4*plan.width*plan.height : 0;
    const road = plan && strip.road;
    const tier = this.selection.tier;
    const paint = road ? paintTrial(tier) : null;
    const patches = plan?.patches && strip.corners;
    const resident = plan ? sum([
      road ? roadCost(road,paint,tier) : cost(0),
      cost(replayBytes(plan,strip) + image + Math.ceil(image*4/3) + indices.reduce((n,ix)=>n+ix.bytes,0),0,9),
      ...items.map(({terrain,mesh,key})=>cost(bytes(terrain) + (mesh ? bytes(mesh) : 0) + bytes(strip.shared[key]),
        (strip.shared[key].layout.idx[2]+(mesh?.layout.idx[2] ?? 0))/3,mesh ? 1 : 0)),
    ]) : sum([...items.map(i => i.resident), ...indices.map(ix => cost(bytes(ix))),
      ...items.map(i => cost(0, strip.shared[i.key].layout.idx[2]/3))]);
    // Stage one Low row at a time. Keep all packet and geometry costs,
    // sharing only the native paint bitmap closed in stage()'s finally.
    const savedBitmap = low && items.length===2 ? 4*Math.min(...items.map(i=>i.size))**2 : 0;
    const extra = -savedBitmap + (patches ? transient(patches)+800*40*4 : 0) + (road ? transient(road) : 0) + image + items.reduce((n,i) => n + i.extra + (pin ? i.terrain.bytes + (i.mesh?.bytes ?? 0) : 0), 0) +
      indices.reduce((n,i) => n + transient(i), 0) +
      (overview ? strip.overview.bytes + transient(strip.overview) : 0);
    // The R16 handover releases children before charging the host. While
    // another row is resident, drop the tail of the projected-size ranking
    // until the whole ticket (including staging) fits. Keep the atlas on
    // screen if even the light form cannot be staged.
    const view = !overview && this.host.packing ? this.treeView : undefined;
    let cap = 0;
    // Taken before the trees, so they give way to it.
    const lit = !overview && !!this.host.packing;
    if (lit) Object.assign(resident,sum([resident,streetLampCost(tier)]));
    if (view) {
      const count = items.reduce((n,item,i)=>n+(tier==='high' && i<2 ? 2304 : item.row.crowns),0);
      if (rows.some(r=>r.coverage[3]===strip.mask[3]))
        cap = treeCap(this.selection,sum([resident,cost(extra)]),count);
      Object.assign(resident,sum([resident,treeCost(count,cap,tier)]));
    }
    const peak = sum([resident, cost(extra)]);
    if (low && !compact && strip.road && this.current && !this.selection.fits(peak))
      return this.select(x,z,false,owner,reserve,true);
    if (pin && reserve) await reserve(peak);
    await this.selection.replace(pin ? 'strip-base' : 'children', peak, resident, async signal => {
      const group = new Group();
      const atlas = plan && new Atlas(plan, this.host.night);
      const areas = new Map<string, RailArea>();
      const groves: Grove[] = [];
      let trees: NearTrees | undefined;
      let street: StreetLamps | undefined;
      const release: (() => void)[] = [];
      const dispose = () => {
        group.removeFromParent();
        street?.dispose();
        if (this.street === street) this.street = undefined;
        trees?.dispose();
        if (trees && this.trees===trees) {
          this.trees = undefined;
          view?.changed();
        }
        for (const area of areas.values()) area.dispose();
        areas.clear();
        for (const free of release) free();
        atlas?.dispose();
        if (this.atlas === atlas) this.atlas = undefined;
        if (this.parents === group) this.parents = undefined;
        if (this.current === group) {
          this.current = undefined;
          this.repaintCorners = undefined;
          this.atlas?.show(new Set());
          this.atlas?.road?.cover(new Set());
          this.parents?.children.forEach(parent => parent.visible = true);
        }
      };
      try {
        const sharedIndices = await together(indices.map(async ix => shared(ix, await this.reader.packet(ix, signal))));
        const bundle = overview ? await this.reader.packet(strip.overview, signal) : null;
        if (atlas && bundle) atlas.season(circleRecords(strip,bundle),this.day,
          this.selection.tier==='low' ? this.reloadPaint : undefined);
        const read = async (ref: Packet) => {
          this.reader.active(signal);
          if (!bundle) return this.reader.packet(ref, signal);
          const offset = strip.overview.offsets[ref.hash];
          if (!Number.isSafeInteger(offset) || offset < 0 || offset + ref.bytes > strip.overview.crownOffset)
            throw Error('Invalid overview range');
          return verify(ref, bundle.slice(offset, offset+ref.bytes));
        };
        const stage = async (item: ReturnType<typeof child>, slot: number) => {
          const { row, terrain, mesh, bank, paint, key, size } = item;
          const [data, png, masses] = await together([read(terrain), read(paint), ...(mesh ? [read(mesh)] : [])]);
          this.reader.active(signal);
          const g = geometry(terrain, data, sharedIndices[keys.indexOf(key)]);
          if (!atlas) release.push(() => g.dispose());
          // Validate the original grid before the retaining-wall cut.
          // RailArea borrows the live positions, including the final grade.
          if (!overview) areas.set(row.key, new RailArea(row, g));
          if (this.host.packing) {
            railCut(row.key,g);
            if (overview && this.armourYard) yieldArmourCoarse(row,g);
          }
          if (mesh) {
            const m = geometry(mesh, masses);
            if (!atlas) release.push(() => m.dispose());
// #region lab-models
            const boxes = __CITY_LAB_MODELS__ && this.host.packing ? replaceLabShells(row,m,overview,g) : [];
// #endregion lab-models
            if (view) groves[slot] = readGrove(row,m,tier==='high' && slot<2);
            place(group, row, m, this.host.masses);
            if (this.host.packing && !pin) group.children.at(-1)!.name = 'masses/'+row.key;
// #region lab-models
            if (!overview && boxes.length && this.host.night)
              placeLabModels(group,group.children.at(-1)! as Mesh,boxes,this.selection,this.host.night,release);
// #endregion lab-models
          }
          const bitmap = await createImageBitmap(new Blob([png], { type: 'image/png' }));
          try {
            this.reader.active(signal);
            if (bitmap.width !== size || bitmap.height !== size) throw Error('Wrong strip paint');
            if (atlas) {
              atlas.add(row,g,bitmap);
              return;
            }
            const paintSlot = this.host.paint(structuredClone(row), bitmap, slot, overview);
            release.push(() => paintSlot.release());
            place(group, row, g, paintSlot.material, true);
            if (bank) {
              const order = new BufferAttribute(Uint16Array.from({ length: bank.layout.p[2]/3 }, (_, i) => i), 1);
              const top = geometry(bank, await read(bank), order);
              release.push(() => top.dispose());
              this.reader.active(signal);
              place(group, row, top, paintSlot.material, true).name = 'bank/'+row.key;
            }
          } finally { bitmap.close(); }
        };
        const concurrency = atlas || low ? 1 : 4;
        for (let i = 0; i < items.length; i += concurrency)
          await together(items.slice(i,i+concurrency).map((item,j) => stage(item, i+j)));
        this.reader.active(signal);
        // Peak already includes the original packets plus a CPU and GPU
        // copy. Release only draws actually combined after validation.
        const saved = atlas?.skyline.pack(group,rows) ?? 0;
        if (atlas) for (const mesh of group.children as Mesh[]) release.push(() => mesh.geometry.dispose());
        if (atlas && patches) {
          const data = await this.reader.packet(patches,signal);
          const image = await createImageBitmap(new Blob([data],{type:'image/png'}));
          try { atlas.paintCorners(image,strip.rows); } finally { image.close(); }
        }
        atlas?.publish(group);
        if (atlas && road) {
          const data = await this.reader.packet(road,signal);
          const drawn = atlas.road = new StripRoad(road,data,strip.rows,this.host.masses,paint,tier);
          drawn.freed = () => {
            drawn.freed = undefined;
            if (this.atlas === atlas) this.selection.lower('strip-base',releasedBytes(road));
          };
          group.add(atlas.road.mesh);
        }
        if (atlas) beforeUpload?.(atlas);
        await this.host.upload(group, signal);
        const measured = { ...resident, draws: resident.draws-saved };
        return { value: undefined, measured, dispose, attach: () => {
          this.reader.active(signal);
          if (pin) {
            this.atlas = atlas;
            if (atlas?.crowns) atlas.crowns.onPublish = () => this.repaintCorners?.();
            atlas?.crowns?.setDay(this.day);
            atlas?.skyline.setDay(this.day);
            this.host.root.add(group);
            this.parents = group;
            return;
          }
          if (!this.parents) throw Error('Strip backing lost');
          if (view) {
            trees = new NearTrees(groves,group,this.host.masses,view.camera,tier,cap,areas);
            trees.setSeason(this.nearDay);
            this.trees = trees;
            view.changed();
          }
          if (lit) {
            street = new StreetLamps(tier,this.host.masses,areas);
            if (this.trafficHeads) street.excludeTrafficHeads(this.trafficHeads);
            group.add(street.mesh);
            this.street = street;
          }
          this.host.root.add(group);
          this.current = group;
          this.published = areas;
          const hidden = new Set(rows.map(r => r.key));
          this.atlas?.show(hidden);
          // High's near squares draw the sharp I-85 (`outer` marks who has it), so the plain deck goes in this same frame.
          if (tier === 'high') this.atlas?.road?.cover(new Set(rows.filter(r => r.outer).map(r => r.key)));
          for (const parent of this.parents.children) parent.visible = !hidden.has(parent.name);
        }};
      } catch (error) { dispose(); throw error; }
    }, owner);
    owner?.throwIfAborted();
    if (low) await this.paintExtras(corners,owner);
  }
}
