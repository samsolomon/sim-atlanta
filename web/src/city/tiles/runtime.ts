import { Group, type Mesh, type Material, type Object3D } from 'three';
import { Reader, json, verify, type Backing, type Binary, type MeshPacket, type Packet, type Pin, type Row } from './packets';
import { Selection, cost, sum, together, type Tier } from './selection';
import { geometry, place, shared, unpack } from './upload';
import { painted, pixels, joinGrid, thin } from './vertex';
import type { Decoded } from './decode';

export type { Pin, Row } from './packets';
export interface Paint {
  // The owner supplies a private slot in an existing material pool. It must
  // copy the bitmap synchronously without touching the outgoing slot.
  (row: Row, image: ImageBitmap, slot: number, overview: boolean): { material: Material; release(): void };
}
export interface Host {
  root: Object3D;
  masses: Material;
  paint: Paint | 'vertex';
  // Warm the detached batch, including any asynchronous renderer preparation.
  upload(group: Group, signal: AbortSignal): Promise<void>;
}

export function nearest(rows: Row[], x: number, z: number) {
  const distance = ({ coverage: [u,v,a,b] }: Row) => Math.hypot(Math.max(u-x,0,x-a), Math.max(v-z,0,z-b));
  return rows.filter(r => distance(r) < 400)
    .sort((a,b) => distance(a)-distance(b) || a.key.localeCompare(b.key)).slice(0,4);
}

function transient(ref: Packet) {
  // Response, JSON text and decoded base64 string. Geometry and upload are
  // charged separately. PNG packets go straight to the image decoder.
  return ref.base64 ? 5 * ref.base64.bytes : ref.bytes;
}
function bytes(ref: MeshPacket) { return 2 * ref.bytes; }

function child(row: Row, slot: number, far: boolean, tier: Tier) {
  const width = row.coverage[2] - row.coverage[0];
  const key = (far ? 'far' : '') + width;
  const detail = row[slot < 2 ? tier : 'low'];
  const terrain = far ? row.coarse : row.terrain;
  const mesh = far ? row.skyline : detail.mesh;
  const size = far ? 192 : slot < 2 ? detail.width : 512;
  const paint = row.paint[size];
  const image = 4 * size * size;
  const resident = cost(bytes(terrain) + (mesh ? bytes(mesh) : 0) + image + Math.ceil(image*4/3),
    (mesh?.layout.idx[2] ?? 0)/3, mesh ? 2 : 1);
  const extra = image + paint.bytes + (far ? 0 : transient(terrain) + (mesh ? transient(mesh) : 0));
  return { row, key, terrain, mesh, paint, size, resident, extra };
}

type Pair = Awaited<ReturnType<Reader['open']>>;

// Allocate one instance per scene. The pin is copied before the first await.
// Neither a refresh of the deployment nor a new scene can change this pair.
export class StripRuntime {
  readonly selection: Selection;
  private readonly reader: Reader;
  private pair?: Promise<Pair>;
  private parents?: Group;
  private current?: Group;
  private readonly lifetime = new AbortController();
  constructor(pin: Pin, private readonly host: Host, tier: Tier, get?: typeof fetch,
      timeoutMs = 8000, owner?: AbortSignal) {
    this.selection = new Selection(tier, timeoutMs);
    this.reader = new Reader(get);
    if (owner?.aborted) { this.dispose(); return; }
    else owner?.addEventListener('abort', () => this.dispose(), { once: true, signal: this.lifetime.signal });
    const copy = structuredClone(pin);
    const n = copy.look.bytes + copy.strip.bytes;
    this.pair = this.selection.replace('indices', cost(n*8), cost(n*4), async signal => {
      const value = await this.reader.open(copy, signal);
      return { value, attach() {}, dispose() {} };
    });
    // The first consumer may be delayed until the scene's materials are ready.
    void this.pair.catch(() => {});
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
  dispose() {
    this.pair = undefined;
    this.lifetime.abort();
    this.selection.dispose();
  }
  async styles(group: Backing, decoded: ArrayBuffer, owner?: AbortSignal) {
    const { look } = await this.indices();
    const ref = look.coverage.styles[group];
    return this.selection.replace('style/'+group, cost(ref.bytes*8), cost(ref.bytes*4), async signal => {
      await verify(look.coverage.backing[group], decoded);
      const value: Record<string, { ground?: string; paint?: string }> = json(await this.reader.packet(ref, signal));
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

  async base(owner?: AbortSignal) {
    const { strip } = await this.indices();
    if (this.parents) return;
    if (this.host.paint === 'vertex') return this.select(0, 0, true, owner);
    const resident = sum(strip.rows.map(({ fallback: f }) => cost(bytes(f), f.layout.idx[2]/3, 1)));
    const peak = sum([resident, cost(strip.rows.reduce((n,r) => n + transient(r.fallback), 0))]);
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

  async select(x: number, z: number, overview: boolean, owner?: AbortSignal) {
    const { strip } = await this.indices();
    const pin = overview && this.host.paint === 'vertex';
    if (!pin && !this.parents) throw Error('Strip backing unavailable');
    owner?.throwIfAborted();
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw Error('Invalid strip target');
    // Supersession invalidates the old publication immediately. A still
    // draining ticket refuses the new move until the owner retries it.
    if (!pin) this.selection.cancel('children');
    const rows = overview ? strip.rows :
      z > strip.mask[3] + 200 || (x < 2100 && z > strip.mask[3] - 300) ? [] : nearest(strip.rows, x, z);
    if (!rows.length) { this.selection.release('children'); return; }
    const items = rows.map((row,i) => child(row,i,overview,this.selection.tier));
    const grids = new Map<number,ReturnType<typeof joinGrid>>();
    const join = (row: Row) => pin && row.coverage[3] === strip.mask[3];
    for (const item of items) if (join(item.row)) {
      const width = item.row.coverage[2] - item.row.coverage[0];
      if (!grids.has(width)) grids.set(width,joinGrid(width));
      item.key = String(width);
      item.terrain = item.row.terrain;
      item.extra += transient(item.terrain);
    }
    const keys = [...new Set(items.map(i => i.key))];
    const indices = keys.map(key => strip.shared[key]);
    const vertex = this.host.paint === 'vertex';
    const resident = vertex ? sum(items.map(i => {
      const grid = grids.get(Number(i.key));
      const vertices = (grid?.take.length ?? i.terrain.layout.p[2]/3) + (i.mesh?.layout.p[2] ?? 0)/3;
      const indices = (grid?.index.count ?? strip.shared[i.key].layout.idx[2]) + (i.mesh?.layout.idx[2] ?? 0);
      return cost(2*(vertices*15 + indices*(vertices >= 65535 ? 4 : 2)), indices/3, 1);
    })) : sum([...items.map(i => i.resident), ...indices.map(ix => cost(bytes(ix))),
      ...items.map(i => cost(0, strip.shared[i.key].layout.idx[2]/3))]);
    const extra = grids.size*512*1024 + items.reduce((n,i) => n + i.extra + (vertex ? i.terrain.bytes + (i.mesh?.bytes ?? 0) : 0), 0) +
      (vertex ? 8 * Math.max(...items.map(i => i.size**2)) : 0) + indices.reduce((n,i) => n + transient(i), 0) +
      (overview ? strip.overview.bytes + transient(strip.overview) : 0);
    const peak = sum([resident, cost(extra)]);
    await this.selection.replace(pin ? 'strip-base' : 'children', peak, resident, async signal => {
      const group = new Group();
      const release: (() => void)[] = [];
      const dispose = () => {
        group.removeFromParent();
        for (const free of release) free();
        if (this.parents === group) this.parents = undefined;
        if (this.current === group) {
          this.current = undefined;
          this.parents?.children.forEach(parent => parent.visible = true);
        }
      };
      try {
        const sharedIndices = await together(indices.map(async ix => shared(ix, await this.reader.packet(ix, signal))));
        const bundle = overview ? await this.reader.packet(strip.overview, signal) : null;
        const read = async (ref: Packet) => {
          this.reader.active(signal);
          if (!bundle) return this.reader.packet(ref, signal);
          const offset = strip.overview.offsets[ref.hash];
          if (!Number.isSafeInteger(offset) || offset < 0 || offset + ref.bytes > bundle.byteLength)
            throw Error('Invalid overview range');
          return verify(ref, bundle.slice(offset, offset+ref.bytes));
        };
        const stage = async (item: ReturnType<typeof child>, slot: number) => {
          const { row, terrain, mesh, paint, key, size } = item;
          const [data, png, masses] = await together([join(row) ? this.reader.packet(terrain,signal) : read(terrain), read(paint), ...(mesh ? [read(mesh)] : [])]);
          this.reader.active(signal);
          const g = geometry(terrain, data, sharedIndices[keys.indexOf(key)]);
          const grid = grids.get(Number(key));
          if (grid) thin(g,grid);
          if (!vertex) release.push(() => g.dispose());
          if (mesh && !vertex) {
            const m = geometry(mesh, masses);
            release.push(() => m.dispose());
            place(group, row, m, this.host.masses);
          }
          const bitmap = await createImageBitmap(new Blob([png], { type: 'image/png' }));
          try {
            this.reader.active(signal);
            if (bitmap.width !== size || bitmap.height !== size) throw Error('Wrong strip paint');
            if (this.host.paint === 'vertex') {
              const sky = mesh ? geometry(mesh, masses) : undefined;
              const combined = painted(row, g, sky, pixels(bitmap), size);
              release.push(() => combined.dispose());
              place(group, row, combined, this.host.masses);
              return;
            }
            const paintSlot = this.host.paint(structuredClone(row), bitmap, slot, overview);
            release.push(() => paintSlot.release());
            place(group, row, g, paintSlot.material, true);
          } finally { bitmap.close(); }
        };
        const concurrency = vertex ? 1 : 4;
        for (let i = 0; i < items.length; i += concurrency)
          await together(items.slice(i,i+concurrency).map((item,j) => stage(item, i+j)));
        this.reader.active(signal);
        await this.host.upload(group, signal);
        return { value: undefined, dispose, attach: () => {
          this.reader.active(signal);
          if (pin) {
            this.host.root.add(group);
            this.parents = group;
            return;
          }
          if (!this.parents) throw Error('Strip backing lost');
          this.host.root.add(group);
          this.current = group;
          const hidden = new Set(rows.map(r => r.key));
          for (const parent of this.parents.children) parent.visible = !hidden.has(parent.name);
        }};
      } catch (error) { dispose(); throw error; }
    }, owner);
  }
}
