import { Float16BufferAttribute } from 'three';
import type { RailDraw } from './buckhead-bores';
import { cost, type Selection } from './selection';

export type FaceBuffer = {
  positions: Float32Array;
  normals: Int8Array;
  colours: Float16BufferAttribute;
};

type WriteFace = (out: FaceBuffer, start: number, ...face: Parameters<RailDraw['quad']>) => void;
const pageVertices = 1024;
const pageBytes = pageVertices * (12 + 3 + 6);
const ticket = 'near/rail-record';
export const recordRefused = new Error('Rail recording refused');

// Pack once, before rounding positions loses the precision needed for normals.
// The fixed prefix ends at the same vertex for every freight cell. Only the
// local tail is overwritten. No second mesh, material or GPU allocation.
export class ApproachRecord implements RailDraw {
  private pages: FaceBuffer[] = [];
  private bytes = 0;
  private heights?: Float64Array;
  vertices = 0;

  constructor(private ledger: Selection, private write: WriteFace) {}

  private reserve(extra: number) {
    if (!this.ledger.charge(ticket,cost(this.bytes+extra))) throw recordRefused;
    this.bytes += extra;
  }

  freightHeights() {
    if (!this.heights) {
      // Two endpoint heights per sampled span and tie on both tracks.
      // Longer surveys can still sample the uncached tail directly.
      const slots = 12288;
      this.reserve(slots * Float64Array.BYTES_PER_ELEMENT);
      this.heights = new Float64Array(slots).fill(NaN);
    }
    return this.heights;
  }

  quad(...face: Parameters<RailDraw['quad']>) {
    const page = Math.floor(this.vertices/pageVertices);
    if (!this.pages[page]) {
      this.reserve(pageBytes);
      this.pages.push({
        positions: new Float32Array(3*pageVertices),
        normals: new Int8Array(3*pageVertices),
        colours: new Float16BufferAttribute(3*pageVertices,3),
      });
    }
    this.write(this.pages[page],this.vertices%pageVertices,...face);
    this.vertices += 4;
  }

  copy(out: FaceBuffer, start: number) {
    for (let i=0; i<this.vertices; i+=pageVertices) {
      const page = this.pages[i/pageVertices];
      const n = 3*Math.min(pageVertices,this.vertices-i), offset = 3*(start+i);
      out.positions.set(page.positions.subarray(0,n),offset);
      out.normals.set(page.normals.subarray(0,n),offset);
      out.colours.array.set(page.colours.array.subarray(0,n),offset);
    }
  }

  dispose() {
    this.ledger.release(ticket);
  }
}
