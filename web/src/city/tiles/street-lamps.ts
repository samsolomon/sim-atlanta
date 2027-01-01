import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Mesh,
  Sphere, type Material,
} from 'three';
import { signalPhase } from '../traffic-signals';
import type { RailArea } from './rail-area';
import { cost, type Cost, type Tier } from './selection';
import spots from './street-spots.json';

/**
 * Buckhead's main-street lamps and mapped signals, in Midtown's shapes and colours.
 *
 * Everything is one mesh on the strip's mass material, so it adds one draw and no program:
 * aStyle -4 is that material's warm lamp face and -5 its self-lit tint. Spots stand only on
 * sharp ground, nearest the camera target first, up to the tier's cap.
 * Lamps are illustrative. Signal places are mapped (OSM); their timing is illustrative.
 */
/** x, z, heading and, for a lamp standing on a street deck or a wall bank, that surface's height. */
type Lamp = readonly [number, number, number, number?];
type Head = readonly [number, number, number, number];
export type TrafficHeads = ReadonlyMap<string,readonly {heading:number; key:string; axis:0|1; protected?:boolean}[]>;
export interface StreetSpots {
  lamps: Lamp[];
  signals: { key: string; heads: Head[] }[];
}

const all = spots as unknown as StreetSpots;
/**
 * Low: 5,600 lamp and 800 signal triangles. High: 12,000 and 2,400.
 * The lamp caps hold every lamp of a tier's sharp squares (two on Low, four on High), because the
 * ground sheets carry a light pool under each one. street-lamps.test.ts holds them to street-spots.json.
 */
export const STREET_CAPS = { low: { lamps: 280, heads: 33 }, high: { lamps: 545, heads: 100 } };
/** Open-ended posts: 4 sides on Low and 5 on High, with a 12-triangle head box. */
const SIDES = { low: 4, high: 5 };
const HEAD_TRIANGLES = 24;
const REFILL_M = 40;
// Pure, so the switch-off build can drop the module.
const DAY_LAMP = /* @__PURE__ */ new Color('#8a8f94'), WARM_LAMP = /* @__PURE__ */ new Color('#ffe2a8');
const PHASE = {
  red: /* @__PURE__ */ new Color('#ff3b30'),
  amber: /* @__PURE__ */ new Color('#ffb020'),
  green: /* @__PURE__ */ new Color('#34d058'),
};

type Part = { p: Float32Array; n: Float32Array; index: ArrayLike<number>; rgb: number[]; style: number };

function part(g: BufferGeometry, colour: string, style: number): Part {
  const c = new Color(colour);
  const result = { p: g.attributes.position.array as Float32Array, n: g.attributes.normal.array as Float32Array,
    index: g.index!.array, rgb: [c.r, c.g, c.b].map(v => Math.round(255 * v)), style };
  g.dispose();
  return result;
}

/** A head box split into its +z face (BoxGeometry's vertices 16 to 19) and the housing. */
function lantern(box: Part): { head: Part; housing: Part } {
  const take = (from: number, to: number) => {
    const keep = Array.from({ length: vertices(box) }, (_, i) => i).filter(i => (i >= 16 && i < 20) === (from === 16));
    const pick = (a: Float32Array) => Float32Array.from(keep.flatMap(i => [...a.subarray(3 * i, 3 * i + 3)]));
    return { ...box, p: pick(box.p), n: pick(box.n), index: Array.from(box.index).filter(i => keep.includes(i)).map(i => keep.indexOf(i)) };
  };
  const dark = new Color('#24272b');
  return { head: take(16, 20), housing: { ...take(0, 16), style: -1, rgb: [dark.r, dark.g, dark.b].map(v => Math.round(255 * v)) } };
}

function templates(tier: Tier) {
  return {
    post: part(new CylinderGeometry(0.12, 0.16, 7, SIDES[tier], 1, true).translate(0, 3.5, 0), '#4a4f55', -1),
    lamp: part(new BoxGeometry(0.5, 0.25, 1.4).translate(0, 7, 0), '#8a8f94', -5),
    mast: part(new BoxGeometry(0.22, 5.2, 0.22).translate(0, 2.6, 0), '#3d4247', -1),
    // Only the face toward its approach (+z) shows the phase; the rest of the box is dark housing.
    ...lantern(part(new BoxGeometry(0.5, 1.2, 0.45).translate(0, 5.6, 0), '#ff3b30', -5)),
  };
}

const vertices = (p: Part) => p.p.length / 3;

export function streetLampCapacity(tier: Tier) {
  const t = templates(tier), cap = STREET_CAPS[tier];
  const v = cap.lamps * (vertices(t.post) + vertices(t.lamp)) + cap.heads * (vertices(t.mast) + vertices(t.housing) + vertices(t.head));
  const triangles = cap.lamps * (t.post.index.length + t.lamp.index.length) / 3 + cap.heads * HEAD_TRIANGLES;
  const indices = 3 * triangles;
  return { vertices: v, indices, triangles };
}

/** The strip ledger's charge: CPU and GPU copies of the full buffers, and one draw. */
export function streetLampCost(tier: Tier): Cost {
  const { vertices, indices, triangles } = streetLampCapacity(tier);
  // position 12, normal 3, colour 3, style 1, base 2 bytes, and 16-bit indices.
  return cost(2 * (vertices * 21 + indices * 2), triangles, 1);
}

export class StreetLamps {
  readonly mesh: Mesh;
  private readonly geometry = new BufferGeometry();
  private readonly t;
  private readonly position;
  private readonly normal;
  private readonly colour;
  private readonly style;
  private readonly base;
  private readonly index;
  private controlled?: TrafficHeads;
  excludeTrafficHeads(keys: TrafficHeads) {
    this.controlled = keys;
    this.at = undefined;
  }

  private heads: { first: number; key: string; axis: 0 | 1; shown: string }[] = [];
  private lit: number[] = [];
  private night = 0;
  private at?: [number, number];

  constructor(private readonly tier: Tier, material: Material,
      private readonly areas: ReadonlyMap<string, Pick<RailArea, 'groundAt'>>,
      private readonly source: StreetSpots = all) {
    const n = streetLampCapacity(tier);
    this.t = templates(tier);
    const attribute = <A extends Float32Array | Int8Array | Uint8Array | Int16Array>(array: A, size: number, normalized = false) =>
      new BufferAttribute(array, size, normalized).setUsage(DynamicDrawUsage);
    this.position = attribute(new Float32Array(3 * n.vertices), 3);
    this.normal = attribute(new Int8Array(3 * n.vertices), 3, true);
    this.colour = attribute(new Uint8Array(3 * n.vertices), 3, true);
    this.style = attribute(new Int8Array(n.vertices), 1);
    this.base = attribute(new Int16Array(n.vertices), 1);
    this.index = new BufferAttribute(new Uint16Array(n.indices), 1).setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('position', this.position);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setAttribute('color', this.colour);
    this.geometry.setAttribute('aStyle', this.style);
    this.geometry.setAttribute('aBase', this.base);
    this.geometry.setIndex(this.index);
    this.geometry.setDrawRange(0, 0);
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.name = 'strip street lamps and signals';
    this.mesh.userData.positionTier = 'illustrative';
    this.mesh.raycast = () => {};
    this.mesh.visible = false;
  }

  private ground(x: number, z: number) {
    for (const area of this.areas.values()) {
      const y = area.groundAt(x, z);
      if (y !== null) return y;
    }
    return null;
  }

  private nearest<T>(items: readonly T[], xz: (item: T) => readonly [number, number], x: number, z: number, cap: number) {
    const found: { item: T; y: number; d: number }[] = [];
    for (const item of items) {
      const [u, v] = xz(item), y = this.ground(u, v);
      if (y !== null) found.push({ item, y, d: (u - x) ** 2 + (v - z) ** 2 });
    }
    return found.sort((a, b) => a.d - b.d).slice(0, cap);
  }

  private fill(x: number, z: number) {
    const cap = STREET_CAPS[this.tier];
    let v = 0, i = 0;
    const add = (p: Part, u: number, y: number, w: number, degrees: number) => {
      const a = degrees * Math.PI / 180, sin = Math.sin(a), cos = Math.cos(a), first = v;
      for (let k = 0; k < p.p.length; k += 3, v++) {
        const [px, py, pz] = [p.p[k], p.p[k + 1], p.p[k + 2]];
        const [nx, ny, nz] = [p.n[k], p.n[k + 1], p.n[k + 2]];
        this.position.setXYZ(v, u + px * cos + pz * sin, y + py, w - px * sin + pz * cos);
        this.normal.setXYZ(v, nx * cos + nz * sin, ny, nz * cos - nx * sin);
        this.colour.array.set(p.rgb, 3 * v);
        this.style.array[v] = p.style;
        // Base 1: the mass shader dusts snow on style -1 roofs at base 0.
        this.base.array[v] = 1;
      }
      for (let k = 0; k < p.index.length; k++) this.index.array[i++] = first + p.index[k];
      return first;
    };
    this.lit = [];
    for (const { item: [u, w, a, seat], y: ground } of this.nearest(this.source.lamps, l => [l[0], l[1]], x, z, cap.lamps)) {
      const y = seat ?? ground;
      add(this.t.post, u, y, w, a);
      this.lit.push(add(this.t.lamp, u, y, w, a));
    }
    const heads = this.source.signals.flatMap(c => {
      const group = this.controlled?.get(c.key);
      return c.heads.flatMap(head => {
        if (!group?.length) return [{head, key:c.key, axis:head[3]}];
        // Same 45 degree approach tolerance as the scenery generator.
        // A crossing street without a traffic lane keeps its own lantern.
        const angle = (a:number) => Math.abs((a-head[2]+540)%360-180);
        // A protected clock assigns every green to a specific arm. No spare
        // scenery face can safely run on the generic two-axis cycle.
        if (group.some(h => h.protected || angle(h.heading)<45)) return [];
        const ref = group[0];
        const axis = angle(ref.heading)>135 ? ref.axis : 1-ref.axis;
        return [{head, key:ref.key, axis}];
      });
    });
    this.heads = this.nearest(heads, h => [h.head[0], h.head[1]], x, z, cap.heads).map(({ item: { head, key, axis }, y }) => {
      const [u, w, a] = head;
      add(this.t.mast, u, y, w, a);
      add(this.t.housing, u, y, w, a);
      return { first: add(this.t.head, u, y, w, a), key, axis: axis as 0 | 1, shown: 'red' };
    });
    for (const attr of [this.position, this.normal, this.colour, this.style, this.base, this.index])
      attr.needsUpdate = true;
    this.geometry.setDrawRange(0, i);
    this.mesh.visible = i > 0;
    this.geometry.boundingSphere = this.bounds(v);
  }

  /** Over the filled vertices only: the unused tail sits at the origin. */
  private bounds(count: number) {
    const sphere = new Sphere();
    if (!count) return sphere;
    const p = this.position.array;
    for (let k = 0; k < 3 * count; k += 3) { sphere.center.x += p[k]; sphere.center.y += p[k + 1]; sphere.center.z += p[k + 2]; }
    sphere.center.divideScalar(count);
    for (let k = 0; k < 3 * count; k += 3)
      sphere.radius = Math.max(sphere.radius, Math.hypot(p[k] - sphere.center.x, p[k + 1] - sphere.center.y, p[k + 2] - sphere.center.z));
    return sphere;
  }

  /** The lamp heads take Midtown's warm colour as night falls (the heads emit their own tint). */
  private warm() {
    const c = DAY_LAMP.clone().lerp(WARM_LAMP, this.night), count = vertices(this.t.lamp);
    for (const first of this.lit)
      for (let v = first; v < first + count; v++) this.colour.setXYZ(v, c.r, c.g, c.b);
    this.colour.needsUpdate = true;
  }

  /** Call each frame with the camera target, the scene clock in seconds and how dark it is (0 to 1). */
  update(x: number, z: number, seconds: number, night = 0) {
    // In eighths, so dusk uploads a handful of times.
    const dark = Math.round(night * 8) / 8;
    let repaint = dark !== this.night;
    this.night = dark;
    if (!this.at || Math.hypot(x - this.at[0], z - this.at[1]) > REFILL_M) {
      this.at = [x, z];
      this.fill(x, z);
      repaint = true;
    }
    if (repaint) this.warm();
    for (const head of this.heads) {
      const phase = signalPhase(head.key, head.axis, seconds);
      if (phase === head.shown) continue;
      head.shown = phase;
      const c = PHASE[phase], count = vertices(this.t.head);
      for (let v = head.first; v < head.first + count; v++) this.colour.setXYZ(v, c.r, c.g, c.b);
      // No update ranges: a refill not yet uploaded (or culled) must still go up whole.
      this.colour.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }
}
