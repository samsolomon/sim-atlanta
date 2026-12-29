import { Color, Matrix4, OctahedronGeometry, Vector3, type BufferGeometry, type Group, type Material, type Mesh, type PerspectiveCamera } from 'three';
import { farCrown, farCrownDay } from '../../landscape/far-crown';
import { smooth } from '../../landscape/season';
import { fixedTrunkVeil, winterVeil, type WinterTree } from '../../trees/winter';
import { cellRandom } from '../../vignette/geom';
import { CITY_LOW_CLUMP_SCALE, World } from '../../vignette/world';
import type { RailArea } from './rail-area';
import type { Row } from './packets';
import { cost, sum, type Cost, type Selection, type Tier } from './selection';
import { unitsPerMetre } from './upload';

// expand.ts emits a pentagonal crown and three trunk faces per tree.
// compact.mjs indexes vertices without reordering faces, then appends lamps.
// Keep the original tail for season changes. The packet and its pin stay v2.
const crown = 30, stride = 39;
type Tree = WinterTree & { h: number; r: number; score: number; detailed: boolean };
export type Grove = {
  geometry: BufferGeometry;
  start: number;
  tail: Uint16Array | Uint32Array;
  trees: Tree[];
};

export function readGrove(row: Pick<Row,'coverage'|'crowns'>, geometry: BufferGeometry, high: boolean): Grove {
  const { position, color, aStyle } = geometry.attributes;
  const p = position.array, rgb = color.array, ix = geometry.index!.array;
  if (!(ix instanceof Uint16Array || ix instanceof Uint32Array)) throw Error('Invalid tree indices');
  let end = ix.length;
  while (end >= 12 && aStyle.array[ix[end-1]] === -3) end -= 12;
  const [left,top,right,bottom] = row.coverage;
  const trees: Tree[] = [];
  let start = end;
  while (start >= stride) {
    const first = start - stride;
    const tip = 3 * ix[first + crown];
    if (rgb[tip] !== 30 || rgb[tip+1] !== 20 || rgb[tip+2] !== 14) break;
    for (let j=first+crown; j<start; j++) {
      const k = 3*ix[j];
      if (rgb[k] !== 30 || rgb[k+1] !== 20 || rgb[k+2] !== 14) throw Error('Invalid tree trunk');
    }
    // Winding can swap the second and third vertex. The first is on
    // the ring and the highest of the other two is the mapped centre.
    const ring = 3*ix[first], b = 3*ix[first+1], d = 3*ix[first+2];
    const apex = p[b+1] > p[d+1] ? b : d;
    const x = left-300+p[apex]/unitsPerMetre, z = top-300+p[apex+2]/unitsPerMetre;
    const y = p[tip+1]/unitsPerMetre-100+.4, h = p[apex+1]/unitsPerMetre-100-y;
    const r = Math.round(10*Math.hypot(p[ring]-p[apex],p[ring+2]-p[apex+2])/unitsPerMetre)/10;
    if (x<left || x>=right || z<top || z>=bottom || h<=0 || r<=0 || r>10) throw Error('Invalid mapped tree');
    const s = Math.min(4.5,Math.max(.7,r/2.3));
    trees.push({x,y,z,h,r,s,c:cellRandom(x,z),th:Math.max(1.2,h-4.2*s),form:h>=5?'mapped':undefined,
      detailed:false,score:0});
    start = first;
  }
  if (trees.length < row.crowns || (!high && trees.length !== row.crowns) || trees.length > (high?2304:2048))
    throw Error('Invalid sharp tree count');
  return { geometry,start,tail:ix.slice(start),trees:trees.reverse() };
}

// The same cap covers every loaded leaf. Include spring flowers, material
// prototypes, tree objects, a saved index run and two copies of each matrix.
// A five-sided veil costs the ten removed crown triangles. A detailed
// broadleaf adds at most 212/292 + 8 azalea faces less the original 13.
const upgrade = { low:207, high:287 };
const ringTriangles = (cap: number, tier: Tier) => cap ? Math.ceil((cap + 0.5) * upgrade[tier]) : 0;
export function treeCost(count: number, cap: number, tier: Tier) {
  return cost(65536 + count*640 + cap*(tier==='low'?1900:2700), ringTriangles(cap,tier), cap?11:1);
}

// Reserve for the worst day so changing the date never has to evict a train.
export function treeCap(selection: Selection, stage: Cost, count: number) {
  let cap = 0, upper = selection.tier==='low' ? 200 : 800;
  while (cap<upper) {
    const mid = Math.ceil((cap+upper)/2);
    if (selection.fits(sum([stage,treeCost(count,mid,selection.tier)]))) cap = mid;
    else upper = mid-1;
  }
  return cap;
}

/** High, away from the join: the nearest trees of the sharp squares take City's tree, at most
 * this many, which is 80,000 triangles (+287 each). Low keeps the join band only. */
export const OPEN_CAP = 278;
/** They thin out between these depths from the camera, as the join band thins out northward. */
const OPEN_FAR = 700, OPEN_FADE = 250;
/** Rank again once the camera has moved this far inside the same squares. */
const RERANK_M = 80;

const point = /* @__PURE__ */ new Vector3();
export function priority(t: Pick<Tree,'x'|'y'|'z'|'h'|'r'>, camera: PerspectiveCamera, open = false) {
  const north = -6500-t.z;
  if (north<0 || (!open && north>=300)) return 0;
  point.set(t.x,t.y+.65*t.h,t.z).applyMatrix4(camera.matrixWorldInverse);
  // At a given view, projected radius is proportional to r/depth.
  // Prefer visible crowns without a hard screen edge. Stagger the falloff
  // so the last upgrades are scattered through the smaller crowns.
  const depth = Math.max(20,-point.z);
  const off = Math.hypot(point.x,point.y,Math.max(0,point.z));
  const taper = open ? smooth((OPEN_FAR-depth)/OPEN_FADE) : smooth((300-north)/170);
  // Even a sparse leaf with room for every tree should fade out gradually.
  if (taper * t.r < 2 * cellRandom(t.x,t.z+51)) return 0;
  return t.r / (depth+2*off) * taper * (.75+.5*cellRandom(t.x+92,t.z));
}

function hostTrees(picked: Tree[], tier: Tier, areas: Map<string,RailArea>, open: boolean) {
  // One small, flat tree-only World. Placement already has surveyed canopy
  // heights, so no heightfield covering the entire strip is needed.
  const bounds = {minX:-1002,maxX:3502,minZ:open ? -11302 : -6802,maxZ:-6498};
  class StripWorld extends World {
    // Reuse the full buffers. Recompute even on the same day, including
    // trunks that were last drawn in a different season.
    prefix(n: number) {
      this.trees.length = 0;
      this.trees.push(...picked.slice(0,n));
      this.trunks!.count = n;
      this.trunksBare = true;
      this.seasonDoy = -1;
    }
    override ground(x: number, z: number) {
      // Azaleas are offset from the trunk and may sit on another leaf.
      for (const area of areas.values()) {
        const y = area.groundAt(x,z);
        if (y!==null) return y;
      }
      // At the outer cut the nearest trunk still has a surveyed height.
      const distance = (t: Tree) => (t.x-x)**2 + (t.z-z)**2;
      return picked.reduce((best,t)=>distance(t)<distance(best) ? t : best).y;
    }
  }
  const world = new StripWorld({ bounds, buildings:[], roads:[], rail:[] },null,{
    terrain:'flat',clumps:tier==='low'?3:8,clumpScale:tier==='low'?CITY_LOW_CLUMP_SCALE:1,lightMapMax:256,
  });
  world.realTrees = [];
  world.trees.push(...picked);
  world.buildTrees(new OctahedronGeometry(1));
  return world;
}

export class NearTrees {
  private world?: ReturnType<typeof hostTrees>;
  private ranked: Tree[] = [];
  private holdUntil: number;
  private eye = new Vector3();
  private readonly veil;
  private readonly group: Group;
  private day = -1;
  constructor(private groves: Grove[], group: Group, private material: Material, private camera: PerspectiveCamera,
      private tier: Tier, private cap: number, private areas: Map<string,RailArea>, now = performance.now(),
      private open = false) {
    this.holdUntil = now + 500;
    this.group = group;
    this.veil = winterVeil(groves.reduce((n,g)=>n+g.trees.length,0), 5);
    this.veil.name = 'strip winter veils';
    this.veil.count = 0;
    group.add(this.veil);
    this.clip(this.veil.material);
    this.pick();
  }

  // Match City's clipping variant, including the shadow pass.
  private clip(m: Material) {
    m.clippingPlanes = this.material.clippingPlanes;
    m.clipShadows = true;
  }

  private pick() {
    this.eye.copy(this.camera.position);
    const trees = this.groves.flatMap(g=>g.trees);
    for (const t of trees) { t.score = priority(t,this.camera,this.open); t.detailed = false; }
    const picked = this.ranked = trees.filter(t=>t.score>0)
      .sort((a,b)=>b.score-a.score || a.x-b.x || a.z-b.z).slice(0,this.cap);
    for (const t of picked) t.detailed = true;
    this.world?.group.removeFromParent();
    this.world?.dispose();
    this.world = picked.length ? hostTrees(picked,this.tier,this.areas,this.open) : undefined;
    if (!this.world) return;
    this.world.group.name = 'strip detailed trees';
    this.group.add(this.world.group);
    this.world.group.traverse(o=>{ if ((o as Mesh).isMesh) this.clip((o as Mesh).material as Material); });
  }

  /** Away from the join the pick follows the camera. */
  private follow() {
    if (!this.open || this.camera.position.distanceTo(this.eye) < RERANK_M) return;
    this.pick();
    const day = this.day;
    this.day = -1;
    if (day >= 0) this.setSeason(day);
  }

  get detailCount() { return this.world?.trees.length ?? 0; }

  // The train reserve already came out before treeCap. Share just the
  // remaining ring triangles with visible models. Their buffers and draws
  // stay on their own tickets. A refused claim keeps its cheap model until
  // the next attempt. No callback or polling is needed on today's board.
  share(visibleTriangles: () => number, now: number) {
    this.follow();
    const claim = visibleTriangles(), unit = upgrade[this.tier];
    if (!Number.isSafeInteger(claim) || claim < 0) throw Error('Invalid visible model cost');
    const room = ringTriangles(this.cap,this.tier) - claim;
    if (room < 0) return false;
    const old = this.world?.trees.length ?? 0;
    // Leave half a tree of slack on restoration. The initial reservation
    // includes that margin so even the last tree can come back.
    const margin = room >= old * unit ? Math.ceil(unit / 2) : 0;
    const next = Math.max(0,Math.min(this.ranked.length,Math.floor((room-margin)/unit)));
    if (room >= old * unit && next <= old) return true;
    if (next < old && now < this.holdUntil) return false;
    if (next > old) this.holdUntil = now + 500;
    for (const [i,t] of this.ranked.entries()) t.detailed = i < next;
    this.world!.prefix(next);
    const day = this.day;
    this.day = -1;
    if (day >= 0) this.setSeason(day);
    return true;
  }

  setSeason(day: number) {
    if (day===this.day) return;
    this.world?.setSeason(day);
    const sample = farCrownDay(day);
    if (this.day>=0 && sample===farCrownDay(this.day)) { this.day=day; return; }
    this.day = day;
    const colour = new Color(), matrix = new Matrix4();
    let bare = 0;
    for (const {geometry,start,tail,trees} of this.groves) {
      const rgb = geometry.attributes.color.array, ix = geometry.index!.array;
      let k = start;
      for (const [i,t] of trees.entries()) {
        if (t.detailed) continue;
        const style = farCrown(t.c,sample,i);
        const a = i*stride;
        if (style.opacity<1) {
          // The first trunk triangle starts at the foot. Its other two
          // vertices can swap winding, so read the higher packed vertex.
          const p = geometry.attributes.position.array;
          const tip = Math.max(p[3*tail[a+crown+1]+1],p[3*tail[a+crown+2]+1])/unitsPerMetre-100;
          this.veil.setMatrixAt(bare++,fixedTrunkVeil(matrix,t,tip-t.y));
        } else {
          colour.set(style.colour);
          for (let j=0; j<crown; j++) {
            const v = tail[a+j], shade = j%6<3 ? .95 : .55;
            rgb[3*v] = Math.round(255*colour.r*shade);
            rgb[3*v+1] = Math.round(255*colour.g*shade);
            rgb[3*v+2] = Math.round(255*colour.b*shade);
            ix[k++] = v;
          }
        }
        for (let j=crown; j<stride; j++) ix[k++] = tail[a+j];
      }
      const lamps = tail.subarray(trees.length*stride);
      ix.set(lamps,k);
      geometry.setDrawRange(0,k+lamps.length);
      geometry.index!.needsUpdate = geometry.attributes.color.needsUpdate = true;
    }
    this.veil.count = bare;
    this.veil.visible = bare>0;
    this.veil.instanceMatrix.needsUpdate = true;
    this.veil.boundingSphere = this.veil.boundingBox = null;
  }

  dispose() {
    this.world?.group.removeFromParent();
    this.world?.dispose();
    this.group.remove(this.veil);
    this.veil.geometry.dispose();
    this.veil.material.dispose();
    this.veil.dispose();
  }
}
