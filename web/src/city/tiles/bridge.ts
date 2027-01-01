import { terminalTriangles } from './atlanta-terminal';
import { stationFarAllowance, stationMount } from './station-mount';
import { sites } from './buckhead-stations';
import { DoubleSide, Group, Mesh, MeshLambertMaterial, Plane, Vector3, type Material } from 'three';
import { patchFacades } from '../../materials/facade';
import type { StripHost } from '../strip-camera';
import type { StreamHost } from '../stream/stream-city';
import { DistantMasses } from './distant-masses';
import { Driver, type Crossing } from './driver';
import { nearest, StripRuntime, type Pin, type Row } from './runtime';
import { cost, sum, type Cost, type Tier } from './selection';
import { fingerprint, type Backing, type Box, type Look, type Ref } from './packets';
import { paintCover, repaintCoverGround, validateCoverStyle, type CoverStyle } from './paint';
import { decodePlaceholder, eastPlaceholderFile, southPlaceholderFile } from '../placeholder-data';
import { packing, paintChild } from './atlas';
import { checkRailTerrain } from './north-track';
import { lowRailTriangles, railTriangles, wayTriangles } from './north-batches';
import { approachMask, farApproachTriangles } from './north-detail';
import { freightClearance, goldClearanceSteps } from './freight-clearance';
import { northWay, northWaySteps, freightTriangles, lowFreightTriangles } from './north-way';
import { armourCost, type ArmourOptions } from './armour-draw';
import { stripLandmarks } from './strip-landmarks';
import { StripLandmark } from './strip-landmark';
import { StreetHeight, streetHeight } from './street-height';
import { reserveStreet, streetCost, type StreetPlan } from './street';
import { i85RimExtra } from '../i85-rim';
import { savedWestBytes, savedWestTriangles, westDeckBytes, westDeckTriangles } from '../i85-west';
import { readRim } from './rim';
import { trace } from './trace';

// The joined Low way is packed locally after opening admission. Only the
// index prefix is drawn with R16, but its suffix can return in the same
// frame. Charge the complete buffer and leave the byte allocation alone.
export function packedLowWayCost(shared: Cost, way: ReturnType<typeof northWay>) {
  const full = (way.mesh.geometry.index?.count ?? 0) / 3;
  const reserved = terminalTriangles.low + wayTriangles + farApproachTriangles + stationFarAllowance.low + (way.ribbon ? lowFreightTriangles : 0) + armourCost({tier:'low'}).triangles;
  if (!Number.isSafeInteger(full) || full <= 0 || full > reserved)
    throw Error('Invalid joined Low rail index');
  return { ...shared, triangles:shared.triangles - reserved + full };
}

// Retain at most four east forms plus R16. The old board, agents, shadows
// and post allowances use the same units as the study's shared reservation.
export function sharedCost(look: Look, tier: Tier) {
  const c = look.coverage, parents = Object.values(look.parents);
  const largest = (key: 'decoded' | 'triangles') =>
    parents.map(p => p[key]).sort((a,b) => b-a).slice(0,4).reduce((a,b)=>a+b,0);
  const map = tier === 'low' ? 425*2000 : 850*4000;
  // R16 and S1 add 787 intermediate vertices and triangles. Allow four
  // copies (staging, held, merged and GPU), plus the 901 shared heights.
  const rim = 787 + i85RimExtra;
  // While replacing two exterior grids, include their old land buffers
  // (position, normal, UV, two triangles/cell) and copied height samples.
  const pending = (71+44)*21*(32+12+2);
  // Way and route data plus both copies of the simplified car buffers
  // and instance records. The full models already belong to the host.
  // Extra 360 KiB for the larger way with half-float colours, plus
  // staging, lamp ranges and berth anchors within a 512 KiB reservation.
  return cost(westDeckBytes - (tier === 'low' ? savedWestBytes : 0) + (792+512)*1024 + pending + 901*4 + 4*rim*(32+6) + c.separateBytes! + largest('decoded')*3 + Math.ceil(map*16/3) + 10*2**20,
    (tier === 'low' ? lowRailTriangles : railTriangles) + rim + c.triangles! + largest('triangles') + 150024 + westDeckTriangles - (tier === 'low' ? savedWestTriangles : 0),
    c.separateDraws! + 2 + 32 + 1 + 3 + 2 + 2);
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
  readonly streets: { midtown?: StreetPlan } = {};
  private get hasTraffic() { return !!this.streets.midtown?.courses.length; }
  readonly distant = new DistantMasses();
  // Only synchronous, reversible work can use this frame's margin. A job
  // that can outlive a turn must still pass Selection with every row present.
  frameCost() {
    const total = this.runtime.selection.total();
    if (this.runtime.selection.charged('shared')) total.triangles -= this.distant.omitted;
    return total;
  }
  get ready() { return this.rows.length > 0; }
  // A direct Station opening can beat the base and paint jobs to the ledger.
  get stagingCover() { return this.driver?.stagingCover || this.painting.size > 0; }
  // After the camera's first selection, wait for the close tiles only if
  // requested. A failed selection must not starve the rest of the board.
  get waitingForDetail() { return !!this.desired && !!this.controller && !this.runtime.detail && !this.missed; }
  private life = new AbortController();
  driver?: Driver;
  private controller?: AbortController;
  private retry?: ReturnType<typeof setTimeout>;
  /** The last try for these squares failed, and none is under way. */
  private missed = false;
  private north = false;
  private desired?: { x: number; z: number };
  private opening = true;
  private styles = new Map<string,CoverStyle>();
  private files = new Map<Backing, Ref>();
  private painting = new Set<Backing>();
  private look?: Look;
  paintFailed?: () => void;
  private covers = new Map<string, {
    full: () => void;
    validate: (style: CoverStyle) => void;
    ground: (weather: readonly [number, number]) => Generator<void>;
    version: number;
    stylePending: boolean;
  }>();
  private coverWeather: readonly [number, number] = [0, 0];
  private coverVersion = 0;
  private sweptCoverVersion = 0;
  private coverWork?: Generator<void>;

  private *repaintCovers(version: number) {
    for (const cover of this.covers.values()) {
      const current = this.coverVersion;
      if (cover.stylePending) {
        cover.stylePending = false;
        cover.full();
        cover.version = current;
        yield;
      } else if (cover.version !== current) {
        yield* cover.ground(this.coverWeather);
        cover.version = current;
      }
    }
    this.sweptCoverVersion = version;
  }

  setCoverWeather(dormant: number, snow: number) {
    // Dust eases every frame. Changes smaller than one 64th do not need a repaint.
    const dust = Math.round(snow * 64) / 64;
    if (dormant !== this.coverWeather[0] || dust !== this.coverWeather[1]) {
      this.coverWeather = [dormant, dust];
      this.coverVersion++;
    }
    if ((!this.coverWork && this.sweptCoverVersion === this.coverVersion) || !this.covers.size) return;
    this.coverWork ??= this.repaintCovers(this.coverVersion);
    const start = performance.now();
    do {
      if (this.coverWork.next().done) {
        this.coverWork = undefined;
        break;
      }
    } while (performance.now() - start < 1);
    trace?.('cover-weather-slice', performance.now() - start);
  }
  async decode(file: string, bytes: ArrayBuffer) {
    const group = file === eastPlaceholderFile ? 'east' : file === southPlaceholderFile ? 'south' : 'board';
    const areas = decodePlaceholder(bytes);
    // Keep the identity needed to check the later style, not the decompressed file.
    const source = await fingerprint(bytes);
    this.files.set(group,source);
    if (this.ready) void this.style(group,source);
    return areas;
  }
  retryPaint() {
    for (const [group,source] of this.files) void this.style(group,source);
  }
  private async style(group: Backing, source: Ref) {
    if (!this.look || this.painting.has(group) || this.life.signal.aborted) return;
    this.painting.add(group);
    try {
      const styles = await this.runtime.styles(group,source,this.life.signal,this.look);
      if (this.life.signal.aborted) return;
      const entries = Object.entries(styles);
      // Report malformed styles through the normally retryable async path before painting in a frame.
      for (const [id, style] of entries) this.covers.get(id)?.validate(style);
      for (const [id,s] of entries) {
        this.styles.set(id,s);
        const cover = this.covers.get(id);
        if (cover) {
          // A style can replace the inputs while the weather iterator is between chunks.
          cover.stylePending = true;
          this.coverWork = this.repaintCovers(this.coverVersion);
        }
      }
      this.files.delete(group);
    } catch {
      if (!this.life.signal.aborted) this.paintFailed?.();
    } finally { this.painting.delete(group); }
  }
  paint(geometry: import('three').BufferGeometry, area: import('../placeholder-data').PlaceholderAreaData,
      normals: boolean) {
    const id = area.area.id;
    const walls = { area: area.area, ringN: area.ringN, y: area.y };
    const cover = {
      full: () => paintCover(geometry, walls, normals, this.styles.get(id), this.coverWeather),
      validate: (style: CoverStyle) => validateCoverStyle(walls, style),
      ground: (weather: readonly [number, number]) => repaintCoverGround(geometry, walls, normals, this.styles.get(id), weather),
      version: this.coverVersion,
      stylePending: false,
    };
    cover.full();
    if (!walls.area.ground.cols || !walls.area.ground.rows) {
      // Styles also colour building masses, including covers without ground.
      if (id !== 'downtown' && !this.styles.has(id)) this.covers.set(id, cover);
      else return;
    } else this.covers.set(id, cover);
    const drop = () => {
      if (this.covers.get(id) === cover) {
        this.covers.delete(id);
        if (this.coverWork) this.coverWork = this.repaintCovers(this.coverVersion);
      }
      geometry.removeEventListener('dispose', drop);
    };
    geometry.addEventListener('dispose', drop);
  }
  way?: ReturnType<typeof northWay>;
  private landmarks: StripLandmark[] = [];
  private disposeLandmarks() {
    for (const landmark of this.landmarks.splice(0)) landmark.dispose();
  }
  async prepare() {
    const runtime = this.runtime;
    let stagedWay: ReturnType<typeof northWay> | undefined;
    try {
      runtime.start();
      const look = await runtime.coverage();
      const rows = await runtime.rows();
      if (rows.some(row => !Number.isFinite(row.y)) || JSON.stringify(this.mask) !== JSON.stringify(await runtime.bounds()))
        throw Error('Mismatched camera index');
      if (runtime.packed) checkRailTerrain(rows);
      const tier = runtime.selection.tier;
      const study = typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__
        ? new URLSearchParams(location.search).get('armour') : null;
      const armour:ArmourOptions|undefined = runtime.packed && study!=='off' ? {tier,pilot:study==='pilot'} : undefined;
      runtime.armourYard = !!armour && !armour.pilot;
      const extra=armour && armourCost(armour);
      // Far forms stay with the strip; each near form reserves its own room on approach.
      const landmarks = stripLandmarks(tier);
      if (typeof __CITY_STRIP_TEST__ !== 'undefined' && __CITY_STRIP_TEST__
        && new URLSearchParams(location.search).get('cars') === 'off') for (const spec of landmarks) delete spec.cars;
      // Low waits for the painted ribbon. High shares the indexed way draw.
      const protectedNs = runtime.packed && await runtime.hasFreightPaint();
      const ribbon = tier === 'low' && protectedNs;
      const freight = runtime.packed && tier === 'high';
      const shared = sum([sharedCost(look,tier),
        // Both copies of the indexed way and the retained Terminal survey.
        runtime.packed ? cost(96*terminalTriangles[tier]+16384,terminalTriangles[tier]) : cost(0),
        // Full quad allocations, lamp stream and retained far index copies.
        runtime.packed ? cost(96*(farApproachTriangles + stationFarAllowance[tier]) +
          (tier==='low'?3920+1260:4080+1284),
          farApproachTriangles + stationFarAllowance[tier]) : cost(0),
        ribbon ? cost(96*lowFreightTriangles,lowFreightTriangles) : cost(0),
        freight ? cost(96*freightTriangles,freightTriangles) : cost(0),
        extra ? cost(extra.bytes,extra.triangles) : cost(0),
        ...landmarks.map(l => l.farCost)]);
      const paint = cost(Object.values(look.coverage.styles).reduce((n,ref)=>n+8*ref.bytes,0));
      await runtime.base(undefined,async peak=>{
        await this.driver?.makeRoom(sum([peak,shared,paint,this.hasTraffic ? streetCost(tier,false) : cost(0)]),this.life.signal);
        this.life.signal.throwIfAborted();
        if (!runtime.selection.charge('shared',shared) || (this.hasTraffic && !reserveStreet(runtime.selection,false))) throw Error('Shared strip budget');
      }, runtime.packed ? function* (atlas) {
        // The upload releases the road positions. Seat and test supports
        // against the staged surfaces before that happens.
        const height = new StreetHeight({atlas, railAreas: runtime.railAreas}, rows);
        const mask = yield* goldClearanceSteps(atlas.road);
        stagedWay = yield* northWaySteps(armour,tier,freight ? {
          ground: (x,z) => height.at(x,z,'ground'),
          clear: freightClearance(atlas.road),
        } : undefined,runtime.selection,mask,protectedNs);
      } : undefined);
      if (runtime.atlas) {
        this.rim = readRim(runtime.atlas.tiles.values());
        this.way = stagedWay ?? northWay(armour,tier,undefined,runtime.selection);
        stagedWay = undefined;
        if (tier==='low' && armour && !armour.pilot &&
            !runtime.selection.charge('shared',packedLowWayCost(shared,this.way)))
          throw Error('Shared Low rail budget');
        if (runtime.packed) for (const {id,first,count} of this.way.stations) {
          const mount=stationMount(id,this.root,this.way.mesh.geometry.index!,first,count,runtime.selection);
          this.stations.push({id,mount});
        }
        this.root.add(this.way.mesh);
        this.wet.register(this.root);
        // Added after the wet register: City's landmarks do not darken in rain either.
        for (const spec of landmarks) {
          const landmark = new StripLandmark(spec,this.night,runtime.selection,this.clip,undefined,this.windows,() => runtime.railAreas);
          this.landmarks.push(landmark);
          this.root.add(landmark);
        }
      }
      if (tier === 'low' && this.hasTraffic) reserveStreet(runtime.selection,true);
      this.look = look;
      this.rows.push(...rows);
      trace?.('cover-ready',rows.length);
      this.retryPaint();
    } catch (e) {
      // The pinned group may already have attached when rim validation
      // rejects it. Retry must reload it, leaving no partial extension.
      runtime.selection.release('street');
      runtime.selection.release('strip-base');
      stagedWay?.dispose();
      this.disposeStations();
      this.way?.dispose();
      this.way = undefined;
      this.disposeLandmarks();
      this.rim = undefined;
      runtime.resetOpening();
      throw e;
    } finally { this.driver?.finishOpening(this.life.signal.aborted); }
  }
  constructor(readonly runtime: StripRuntime, readonly root: Group, readonly rows: Row[],
      readonly mask: Box, readonly night: { value: number }, private release: () => void,
      private wet = new WetMaterials(), private clip: Plane[] | null = null,
      private readonly windows?: Material) { this.streetHeight = streetHeight(runtime, rows); }
  readonly streetHeight: ReturnType<typeof streetHeight>;
  rim?: ReturnType<typeof readRim>;
  private wetness = 0;
  private stations: {id:keyof typeof sites; mount:ReturnType<typeof stationMount>}[]=[];
  private disposeStations() {
    for (const {mount} of this.stations) mount.dispose();
    this.stations.length=0;
  }
  setWet(factor: number) { this.wetness=factor; this.wet.setWet(factor); }
  stationDetail(camera?: {x:number;y:number;z:number}) {
    for (const {id,mount} of this.stations) {
      const [x,z]=sites[id].centre;
      const ready=!!camera && this.rows.some(({key,coverage:[l,t,r,b]})=>
        x>=l && x<=r && z>=t && z<=b && this.runtime.railAreas.has(key));
      mount.rebind(this.way!.mesh.geometry.index!);
      mount.update(camera ?? {x:0,y:0,z:0},ready,this.night.value,this.wetness);
    }
  }
  driverClass(crossing: Omit<Crossing,'yieldNorth'|'reclaim'|'resumeDetail'>) {
    const scene = this;
    return class extends Driver {
      constructor(host: StreamHost) {
        super(host, { ...crossing, yieldNorth: () => scene.yielding,
          southbound: () => scene.returningSouth,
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
  private train?: { id: string; z: number };
  private returningSouth = false;

  // Measure a change of direction from the most advanced fix so small
  // live corrections cannot enable or cancel the southbound approach.
  followTrain(fix: { id: string; x: number; z: number } | null,
      row: { minX: number; maxX: number; minZ: number; maxZ: number }) {
    const last = this.train;
    if (!fix || !last || last.id !== fix.id || fix.x < row.minX || fix.x >= row.maxX) {
      this.train = fix ? {id:fix.id,z:fix.z} : undefined;
      this.returningSouth = false;
      return;
    }
    if (this.returningSouth) {
      if (fix.z >= last.z - 50 && fix.z <= row.maxZ) {
        last.z = Math.max(last.z,fix.z);
        return;
      }
      this.returningSouth = false;
    } else if (fix.z >= last.z + 50 && fix.z >= row.minZ - 600 && fix.z <= row.maxZ) {
      this.returningSouth = true;
    } else {
      last.z = Math.min(last.z,fix.z);
      return;
    }
    last.z = fix.z;
  }

  // Admission and retention must agree even if the build finishes before
  // the camera crosses, or the train waits for its backing at the seam.
  get yielding() {
    return this.north && !(this.runtime.selection.tier === 'low' && this.returningSouth &&
      this.train && this.train.z >= this.mask[3] - 300);
  }
  point(x: number, z: number) {
    const [left,top,right,bottom] = this.mask;
    if (z < bottom) return { x: Math.max(left,Math.min(right,x)), z: Math.max(top,z) };
  }
  height(x: number, z: number) {
    const p = this.point(x,z);
    if (!p) return;
    const rows = nearest(this.rows,p.x,p.z);
    if (!this.runtime.atlas?.road) return rows[0]?.y;
    // The pin carries one orbit height per leaf. Blend across a 320 m
    // band, including the diagonal neighbour, independent of loaded detail.
    const weight = (inset: number) => {
      const t = Math.min(1,Math.max(0,.5+inset/320));
      return t*t*(3-2*t);
    };
    let sum = 0, total = 0;
    for (const {coverage:[l,t,r,b],y} of rows) {
      if (y===undefined) continue;
      const w = weight(Math.min(p.x-l,r-p.x))*weight(Math.min(p.z-t,b-p.z));
      sum += w*y;
      total += w;
    }
    return total ? sum/total : rows[0]?.y;
  }
  selection(x: number, z: number, overview: boolean) {
    return overview ? 'overview' : nearest(this.rows,x,z).slice(0,this.runtime.selection.tier==='low'?2:4).map(r=>r.key).join(',');
  }
  refresh() {}
  private cancel() {
    clearTimeout(this.retry);
    this.missed = false;
    this.controller?.abort();
    this.controller = undefined;
  }
  railDetail(x: number, z: number, distance: number) {
    const mask = approachMask(x,z,distance,this.runtime.railAreas);
    this.way?.approachDetail(mask,this.streetHeight.revision,(u,v)=>this.streetHeight.at(u,v,'ground'),
      distance<=1200 && this.runtime.railAreas.size ? [x,z] : undefined);
    this.way?.updateTerminal(this.streetHeight.revision,(u,v)=>this.streetHeight.at(u,v,'ground'));
  }
  reclaim() {
    this.way?.releaseApproach();
    this.stationDetail();
    this.cancel();
    this.runtime.selection.release('children');
    if (this.runtime.selection.charged('street')) reserveStreet(this.runtime.selection,this.runtime.selection.tier === 'low');
  }
  watchContext(canvas: EventTarget) {
    this.runtime.watchContext(canvas,{ room: () => this.reclaim(),
      // As in resumeDetail: a camera that stands still never asks for its squares again. A load under way is left alone.
      done: () => { if (this.desired && !this.runtime.detail && (this.missed || !this.controller)) this.move(this.desired.x,this.desired.z,false); } });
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
      const ledger = this.runtime.selection;
      this.missed = false;
      try {
        if (this.hasTraffic && !reserveStreet(ledger,true)) throw Error('Street budget');
        await this.runtime.select(x,z,false,signal);
      }
      catch (e) {
        if (signal.aborted) return;
        trace?.('detail-miss',attempt);
        this.missed = true;
        if (attempt === 0) this.runtime.selection.release('children');
        if (ledger.charged('street')) reserveStreet(ledger,ledger.tier === 'low');
        if (attempt < 3) this.retry = setTimeout(() => void run(attempt+1), [250,1000,4000][attempt]);
      }
    };
    void run(0);
  }
  dispose() {
    this.desired = undefined;
    this.life.abort();
    this.covers.clear();
    this.coverWork = undefined;
    this.cancel();
    this.disposeStations();
    this.way?.dispose();
    this.disposeLandmarks();
    this.runtime.dispose();
    this.root.removeFromParent();
    this.release();
  }
}

declare const __CITY_STRIP_TEST__: boolean;
/** The strip buildings' material, and a second copy for landmarks after dark: rain darkens the first, and City's
 * landmarks stay dry. Both share one program. */
export function buildingMaterials(night: { value: number }) {
  const clippingPlanes = [[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>new Plane(new Vector3(x,0,z),50000));
  return [0,1].map(() => {
    const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    patchFacades(material,night,{ darkBacks: true });
    material.clippingPlanes = clippingPlanes;
    return material;
  });
}
export function dormant(pin: Pin, mask: Box, tier: Tier, owner?: AbortSignal) {
  const root = new Group(), night = { value: 0 };
  const [material, windows] = buildingMaterials(night);
  const uniform = __CITY_STRIP_TEST__ && new URLSearchParams(location.search).get('packing') === 'uniform';
  const wet = new WetMaterials();
  const runtime: StripRuntime = new StripRuntime(pin, { root, masses: material,
    paint: (row,bitmap) => paintChild(row,bitmap,night,runtime.armourYard,tier==='low'), night, packing: packing(tier,uniform),
    async upload(group, signal) {
      signal.throwIfAborted();
      wet.register(group);
      group.updateMatrixWorld();
    } }, tier, fetch, 8000, owner, true);
  return new Bridge(runtime,root,[],mask,night,()=>{ material.dispose(); windows.dispose(); },wet,material.clippingPlanes,windows);
}
