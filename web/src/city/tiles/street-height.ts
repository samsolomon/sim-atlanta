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

export class StreetHeight {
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
    let coarse: Tile | undefined;
    for (const {key, coverage: [left,top,right,bottom]} of this.rows) {
      if (x < left || x > right || z < top || z > bottom) continue;
      const sharp = this.source.railAreas.get(key);
      if (sharp) return sharp.groundAt(x,z);
      const tile = this.source.atlas?.tiles.get(key);
      if (tile?.shown) coarse = tile;
    }
    return coarse ? coarseHeight(coarse,x,z) : null;
  }
}

// Borrow the packed positions and original tile-local indices. The atlas
// rewrites the draw index on every swap. No second terrain mesh or grid.
function coarseHeight({ mesh, offset, indices }: Tile, x: number, z: number) {
  const p = mesh.geometry.attributes.position.array;
  const u = (x-mesh.position.x)*unitsPerMetre, v = (z-mesh.position.z)*unitsPerMetre;
  let top: number | null = null;
  for (let i=0; i<indices.length; i+=3) {
    const a=3*(offset+indices[i]), b=3*(offset+indices[i+1]), c=3*(offset+indices[i+2]);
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
