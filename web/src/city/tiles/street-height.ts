import type { Tile } from './atlas';
import type { Row, StripRuntime } from './runtime';
import { unitsPerMetre } from './upload';

type Sharp = { groundAt(x: number, z: number): number | null };
type Source = {
  readonly railAreas: ReadonlyMap<string, Sharp>;
  readonly atlas?: { tiles: ReadonlyMap<string, Tile> };
};
type Deck = (id: string, x: number, z: number) => number | null;

// Isolate the publication contract here. Runtime swaps the map even on a
// same-key reload, but clears it in place when children yield to R16.
export function streetHeight(runtime: StripRuntime, rows: Row[]) {
  return new StreetHeight(runtime, rows);
}

// A moving square around the last coarse query. Ballast return samples
// are 25 cm apart. Keep the candidates in packet order, including skirts,
// shared edges and overlaps. Dense windows fall back to the original scan.
const radius = 14 * unitsPerMetre;
export const windowBytes = 256 * 3 * Uint16Array.BYTES_PER_ELEMENT;

class TriangleWindow {
  private candidates = new Uint16Array(windowBytes / 2);
  private count = 0;
  private mesh = -1;
  private offset = -1;
  private x = 0;
  private z = 0;

  select({mesh,offset,indices}: Tile, u: number, v: number) {
    if (this.mesh !== mesh.id || this.offset !== offset ||
        Math.abs(u-this.x)>radius || Math.abs(v-this.z)>radius) {
      this.mesh = mesh.id;
      this.offset = offset;
      this.x = u;
      this.z = v;
      this.count = 0;
      const p = mesh.geometry.attributes.position.array;
      // One packed unit exceeds the barycentric tolerance even across
      // the widest Uint16 triangle. Never reject a tolerated boundary.
      const lo = u-radius-1, hi = u+radius+1, top = v-radius-1, bottom = v+radius+1;
      for (let i=0; i<indices.length; i+=3) {
        const a=3*(offset+indices[i]), b=3*(offset+indices[i+1]), c=3*(offset+indices[i+2]);
        if (Math.max(p[a],p[b],p[c])<lo || Math.min(p[a],p[b],p[c])>hi ||
            Math.max(p[a+2],p[b+2],p[c+2])<top || Math.min(p[a+2],p[b+2],p[c+2])>bottom) continue;
        if (this.count === this.candidates.length) { this.count = -1; break; }
        this.candidates[this.count++]=indices[i];
        this.candidates[this.count++]=indices[i+1];
        this.candidates[this.count++]=indices[i+2];
      }
    }
    return this.count < 0 ? indices : this.candidates.subarray(0,this.count);
  }
}

export class StreetHeight {
  private window?: TriangleWindow;
  private last?: Pick<Row,'key'|'coverage'>;
  private sharp?: Source['railAreas'];
  private coarse?: ReadonlyMap<string, Tile>;
  private sharpSize = 0;
  private coarseSize = 0;
  private generation = 0;
  private decks?: Deck;

  constructor(private source: Source, private rows: readonly Pick<Row, 'key' | 'coverage'>[]) {}

  setDecks(decks?: Deck) {
    this.decks = decks;
    this.generation++;
  }

  // Lane caches compare once per update. Sampling itself always reads the
  // published surface, including between release and the next attachment.
  get revision() {
    const sharp = this.source.railAreas, coarse = this.source.atlas?.tiles;
    if (sharp !== this.sharp || sharp.size !== this.sharpSize ||
        coarse !== this.coarse || (coarse?.size ?? 0) !== this.coarseSize) {
      this.sharp = sharp;
      this.sharpSize = sharp.size;
      this.coarse = coarse;
      this.coarseSize = coarse?.size ?? 0;
      this.generation++;
    }
    return this.generation;
  }

  at(x: number, z: number, surface: 'ground' | { deck: string } | undefined): number | null {
    if (!surface || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    if (surface !== 'ground') return this.decks?.(surface.deck, x, z) ?? null;
    // Prefer a sharp neighbour on a shared edge. The east column is narrower.
    const last = this.last;
    if (last && x>last.coverage[0] && z>last.coverage[1] && x<last.coverage[2] && z<last.coverage[3]) {
      const sharp = this.source.railAreas.get(last.key);
      if (sharp) return sharp.groundAt(x,z);
      const tile = this.source.atlas?.tiles.get(last.key);
      return tile?.shown ? coarseHeight(tile,x,z,this.window ??= new TriangleWindow()) : null;
    }
    let coarse: Tile | undefined;
    for (const row of this.rows) {
      const {key, coverage: [left,top,right,bottom]} = row;
      if (x < left || x > right || z < top || z > bottom) continue;
      this.last = row;
      const sharp = this.source.railAreas.get(key);
      if (sharp) return sharp.groundAt(x,z);
      const tile = this.source.atlas?.tiles.get(key);
      if (tile?.shown) coarse = tile;
    }
    return coarse ? coarseHeight(coarse,x,z,this.window ??= new TriangleWindow()) : null;
  }
}

// Borrow the packed positions and original tile-local indices. The atlas
// rewrites the draw index on every swap. No second terrain mesh or grid.
function coarseHeight(tile: Tile, x: number, z: number, window: TriangleWindow) {
  const {mesh,offset} = tile;
  const p = mesh.geometry.attributes.position.array;
  const u = (x-mesh.position.x)*unitsPerMetre, v = (z-mesh.position.z)*unitsPerMetre;
  const indices = window.select(tile,u,v);
  let top: number | null = null;
  for (let i=0; i<indices.length; i+=3) {
    const a=3*(offset+indices[i]), b=3*(offset+indices[i+1]), c=3*(offset+indices[i+2]);
    if (u < Math.min(p[a],p[b],p[c])-1 || u > Math.max(p[a],p[b],p[c])+1 ||
        v < Math.min(p[a+2],p[b+2],p[c+2])-1 || v > Math.max(p[a+2],p[b+2],p[c+2])+1) continue;
    const dx=u-p[a], dz=v-p[a+2];
    const bx=p[b]-p[a], bz=p[b+2]-p[a+2], cx=p[c]-p[a], cz=p[c+2]-p[a+2];
    const det=bx*cz-bz*cx;
    if (!det) continue; // vertical skirts
    const s=(dx*cz-dz*cx)/det, t=(bx*dz-bz*dx)/det;
    if (s < -1e-9 || t < -1e-9 || s+t > 1+1e-9) continue;
    const y=mesh.position.y+((1-s-t)*p[a+1]+s*p[b+1]+t*p[c+1])/unitsPerMetre;
    if (top === null || y > top) top=y;
  }
  return top;
}
