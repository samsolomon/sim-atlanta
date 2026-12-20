import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish } from '../vignette/world';
import { litHash, seedOf } from './skin-kit';
import type { Ground } from './inman-kit';

export const virginiaHillId = 'osm:way:182313896';
const wall = surfaces.stucco().colour, base = surfaces.concrete().colour;
const roof = surfaces.asphaltRoof({ colour: 'weathered' }).colour;
const steel = '#34393c', glass = '#536878';

// The two long wings meet around a clipped lobby on the uphill side.
// Keep the mapped roof. Its 35 m height is measured from the downhill foot.
export function virginiaHillFinish(high: boolean, ground: Ground): BuildingFinish {
  const seed = seedOf(virginiaHillId + ':apartments');
  return {
    // Default lit glass shares the warm residential colour in patchFacades.
    wall, roof, parapet: 0,
    drawRing(body, ring, hole, foot, top, lamps) {
      if (hole) return;
      const elbow = ring[5];
      const cut = ([x, z]: P2): P2 => [elbow[0] + (x - elbow[0]) * .19, elbow[1] + (z - elbow[1]) * .19];
      const left = cut(ring[4]), right = cut(ring[6]);
      const entrance = Math.max(ground(...left) ?? foot, ground(...right) ?? foot, ground(...elbow) ?? foot) + .1;
      const sill = entrance + 3.35, pitch = (top - sill - .55) / 8;
      const outline = [...ring.slice(0, 5), left, right, ring[6]];
      body.tri([left[0], top, left[1]], [right[0], top, right[1]], [elbow[0], top, elbow[1]], roof);

      outline.forEach(([x, z], side) => {
        const [ex, ez] = outline[(side + 1) % outline.length];
        const width = Math.hypot(ex - x, ez - z);
        const dx = (ex - x) / width, dz = (ez - z) / width;
        const p = (u: number, y: number, out: number) => [x + dx * u - dz * out, y, z + dz * u + dx * out];
        function face(a: number, b: number, lo: number, hi: number, d: number, colour: string, mesh: Builder = body) {
          mesh.quad(p(a, lo, d), p(b, lo, d), p(b, hi, d), p(a, hi, d), colour);
        }
        function ledge(a: number, b: number, y: number, d: number, colour: string) {
          body.quad(p(a, y, 0), p(a, y, d), p(b, y, d), p(b, y, 0), colour);
        }
        const mid = width / 2;
        face(0, width, foot - .5, sill + pitch, 0, base);
        face(0, width, sill + pitch, top, 0, wall);
        if (side === 3 || side === 7) return; // Blank wing ends.
        const entry = side === 5, courtyard = side === 4 || side === 6;
        if (entry) {
          face(.25, width - .25, entrance, sill - .3, .05, glass, lamps);
          ledge(.45, width - .45, sill - .4, 2.7, steel);
          face(.45, width - .45, sill - .74, sill - .4, 2.7, steel);
          for (const u of [.5, width - .63]) face(u, u + .13, foot, sill - .4, 2.61, steel);
        } else {
          // The downhill end exposes a lower parking deck below the lobby.
          // Keep a solid beam between it and the upper parking openings.
          for (let i = 0; i < 4; i++) {
            const a = i * width / 4;
            const b = a + width / 4 - .36;
            face(a + .36, b, entrance - .3, sill - .42, .04, '#655f59');
            if (high && side <= 1) face(a + .36, b, foot + .9, entrance - 1.25, .04, '#534e49');
          }
        }
        const count = entry ? 2 : courtyard ? 3 : 4;
        const span = (width - (entry ? 0 : 2)) / count;
        for (let bay = 0; bay < count; bay++) {
          const u = mid + (bay - (count - 1) / 2) * span;
          const balcony = !entry && (side === 1 || bay === 1 || (!courtyard && bay === 2));
          const half = entry ? .84 : balcony ? 1.85 : 1.32;
          if (high && balcony) {
            for (const edge of [u - half, u + half]) {
              body.quad(p(edge, sill, 0), p(edge, sill, .52), p(edge, top, .52), p(edge, top, 0), base);
              face(edge - .11, edge + .11, sill, top, .52, wall);
              ledge(edge - .11, edge + .11, top, .52, wall);
            }
          }
          for (let row = 0; row < 8; row++) {
            const y = sill + row * pitch;
            const bottom = y + (balcony ? .23 : .85);
            // Match City’s residential 34% occupancy, with both panes of a room together.
            const lit = litHash(seed, side, row, bay) < .34;
            const panes = lit ? lamps : body;
            const colour = (bay + row) % 3 ? glass : '#80919b';
            if (high && !entry) {
              face(u - half, u - .08, bottom, y + pitch - .52, .065, colour, panes);
              face(u + .08, u + half, bottom, y + pitch - .52, .065, colour, panes);
            } else face(u - half, u + half, bottom, y + pitch - .52, .065, colour, panes);
            if (high && balcony) {
              ledge(u - half, u + half, y + .17, .56, base);
              face(u - half, u + half, y, y + .17, .56, wall);
              face(u - half, u + half, y + 1, y + 1.13, .52, steel);
              for (const offset of [-.68, .6]) face(u + offset, u + offset + .08, y + .17, y + 1, .52, steel);
            }
          }
        }
      });
    },
    dressRoof(body, ring, y) {
      // Low equipment screen set back behind the east face.
      const [x, z] = ring[5];
      const corners = [[x + 2, z - 4], [x + 8, z - 3], [x + 7, z + 4], [x + 1, z + 3]];
      const cap = corners.map(([a, b]) => [a, y + 1.35, b]);
      corners.forEach(([a, b], i) => {
        const j = (i + 1) % 4, [c, d] = corners[j];
        body.quad([a, y, b], cap[i], cap[j], [c, y, d], base);
      });
      body.quad(cap[0], cap[3], cap[2], cap[1], roof);
    },
  };
}
