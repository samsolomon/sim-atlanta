import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const brick = surfaces.brick().colour;
const stone = surfaces.limestone().colour;
const slab = surfaces.precast().colour;
const glass = surfaces.curtainGlass().colour;
const roof = surfaces.slate().colour;
const ink = '#333939';
const letters: Record<string, string> = {
  F: '111100110100100', O: '111101101101111', R: '110101110101101',
  D: '110101101101110', A: '010101111101101', C: '111100100100111',
  T: '111010010010010', Y: '101101010010010', L: '100100100100111',
  S: '111100111001111',
};

// Each facade follows a mapped edge, including the fold in the 725 office plate.
function frontage(a: P2, b: P2) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const point = (u: number, y: number, out: number) =>
    [a[0] + dx * u - dz * out, y, a[1] + dz * u + dx * out];
  function panel(batch: Builder, u: number, end: number, y: number, top: number, out: number, colour: string) {
    batch.quad(point(u,y,out), point(end,y,out), point(end,top,out), point(u,top,out), colour);
  }
  function shelf(batch: Builder, u: number, end: number, y: number, out: number, colour: string) {
    batch.quad(point(u,y,0), point(end,y,0), point(end,y,out), point(u,y,out), colour);
  }
  return { length, panel, shelf, point };
}

function lettering(batch: Builder, edge: ReturnType<typeof frontage>, text: string, start: number,
  base: number, out: number, scale: number, colour: string) {
  for (const [i, ch] of [...text].entries()) {
    const bitmap = letters[ch];
    if (!bitmap) continue;
    for (let j = 0; j < bitmap.length; j++) {
      if (bitmap[j] !== '1') continue;
      const u = start + (i * 4 + j % 3) * scale, y = base + (4 - Math.floor(j / 3)) * scale;
      edge.panel(batch, u, u + scale, y, y + scale, out, colour);
    }
  }
}

function finish(factory: boolean, high: boolean): BuildingFinish {
  const wall = factory ? brick : slab;
  return {
    wall, roof, parapet: 0,
    drawRing(body, ring, _hole, base, top, lamps) {
      for (const [index, a] of ring.entries()) {
        const edge = frontage(a, ring[(index + 1) % ring.length]);
        const { length, panel, shelf } = edge;
        // The north portal under the offices opens onto the trail-side terrace.
        const portal = !factory && (index === 9 || index === 10);
        const floor = portal ? top - 30 : base;
        panel(body, 0, length, floor, top, 0, wall);
        if (portal) {
          panel(body, 0, length, base, floor, -5, glass);
          shelf(body, 0, length, floor, -5, slab);
          for (let u = 0; u < length; u += 7) panel(body, u, Math.min(length,u + 1), base, floor, 0, slab);
          shelf(body, 0, length, floor - 15.5, 2.6, stone);
        }
        if (!high) continue;
        const floors = factory ? 4 : 8, pitch = factory ? 4.6 : 3.65;
        const bays = Math.max(1, Math.round(length / (factory ? 7 : 6)));
        for (let row = 0; row < floors; row++) {
          const y = top - (row + 1) * pitch;
          for (let i = 0; i < bays; i++) {
            const u = length * i / bays + .42, end = length * (i + 1) / bays - .42;
            if (end <= u) continue;
            const lit = (i * 7 + row * 11 + index) % 9 < 2;
            panel(lit ? lamps : body, u, end, y, y + pitch - .72, .09, lit ? '#d7b892' : glass);
            for (let k = 1; k < 4; k++) {
              const x = u + (end - u) * k / 4;
              panel(body, x, x + .12, y, y + pitch - .72, .15, ink);
            }
            panel(body, u, end, y + pitch * .5, y + pitch * .5 + .12, .15, ink);
          }
        }
        if (factory) panel(body, 0, length, top - .64, top, .22, stone);
        if (factory && index === 5) {
          const u = length * .45, y = top - 15;
          shelf(body, u, u + 19, y, 3, ink);
          panel(body, u, u + 19, y, y + 1.65, 3, ink);
          lettering(lamps, edge, 'FORD FACTORY LOFTS', u + .35, y + .15, 3.04, .25, '#68dace');
        }
        if (factory && index === 4) {
          const u = length * .46, y = top - 5;
          const blade = frontage(edge.point(u,0,4).filter((_,i)=>i!==1) as P2, edge.point(u,0,0).filter((_,i)=>i!==1) as P2);
          blade.panel(body, 0, 4, y, y + 2.4, 0, '#24539a');
          lettering(lamps, blade, 'FORD', .4, y + 1.1, .04, .19, '#e2e6e0');
          lettering(lamps, blade, 'FACTORY', .2, y + .2, .04, .13, '#e2e6e0');
        }
      }
    },
    dressRoof(body, _outer, y) {
      if (!high) return;
      if (factory) {
        body.box(9, 3, 9, 2544, y + 1.5, -2105, brick);
        body.box(10, .55, 10, 2544, y + 3.25, -2105, stone);
      } else {
        body.box(13, 3.2, 23, 2578, y + 1.6, -1986, slab);
        for (let i = 0; i < 3; i++) body.box(3, 1, 4, 2578, y + 3.7, -1993 + i * 7, roof);
      }
    },
  };
}

export function fordFactoryFinishes(high: boolean) {
  const factory = finish(true, high), office = finish(false, high);
  return (building: VBuilding) => {
    if (building.id === 'osm:way:182531217') return factory;
    if (building.id === 'osm:way:741961703') return office;
    return undefined;
  };
}
