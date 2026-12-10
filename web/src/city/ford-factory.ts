import type { OfficePatio } from "./ponce-725-patio";
import type { DrapeGround } from "../terrain/drape";
import { drawOfficeFacade, officeGlass } from "./ponce-725-office";
import { frontage } from "./ponce-frontage";
import { groceryFinish, groceryId, groceryMark, groceryPorch } from "./kroger-725";
import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';

const brick = surfaces.brick().colour;
const stone = surfaces.limestone().colour;
const slab = surfaces.precast().colour;
const glass = surfaces.curtainGlass().colour;
const roof = surfaces.slate().colour;
const ink = '#333939';
const officeId = 'osm:way:741961703';
function portalPoint(ring: P2[], i: number, end: boolean, y: number, out: number) {
  const edge = frontage(ring[i], ring[(i + 1) % ring.length]);
  const p = edge.point(end ? edge.length : 0, y, out);
  if (out === 0 || (i === 9) !== end) return p;
  const other = i === 9 ? frontage(ring[10], ring[0]) : frontage(ring[9], ring[10]);
  const q = other.point(i === 9 ? 0 : other.length, y, out);
  const corner = ring[10];
  const nx = p[0] + q[0] - 2 * corner[0], nz = p[2] + q[2] - 2 * corner[1];
  const scale = 2 * out * out / (nx * nx + nz * nz);
  return [corner[0] + nx * scale, y, corner[1] + nz * scale];
}

const letters: Record<string, string> = {
  F: '111100110100100', O: '111101101101111', R: '110101110101101',
  D: '110101101101110', A: '010101111101101', C: '111100100100111',
  T: '111010010010010', Y: '101101010010010', L: '100100100100111',
  S: '111100111001111',
};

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

function officeColumn(body: Builder, edge: ReturnType<typeof frontage>, u: number, base: number, top: number) {
  for (const d of [0,-1]) edge.panel(body, u, u + 1, base, top, d, slab);
  for (const side of [u,u + 1]) body.quad(edge.point(side,base,0), edge.point(side,base,-1),
    edge.point(side,top,-1), edge.point(side,top,0), slab);
}

// Intersection of the two inset lobby faces at the parking-side corner.
function lobbyCorner(ring: P2[], y: number) {
  const side = frontage(ring[8], ring[9]), end = frontage(ring[9], ring[10]);
  const a = side.point(side.length,y,-5), b = end.point(0,y,-5), [x,z] = ring[9];
  const dx = a[0] + b[0] - 2*x, dz = a[2] + b[2] - 2*z;
  const scale = 50 / (dx*dx + dz*dz);
  return [x + dx*scale, y, z + dz*scale];
}

type Ground = (x: number, z: number) => number;

function finish(factory: boolean, ground: Ground, patio?: OfficePatio, drawn?: DrapeGround): BuildingFinish {
  const wall = factory ? brick : slab;
  return {
    wall, roof, parapet: 0,
    // The mural artist photographed this end wall beside the steps from North Avenue.
    drawSigns: factory ? undefined : (signs,ring,top) => groceryMark(signs,frontage(ring[5],ring[6]),4.8,top-34,.22),
    drawRing(body, ring, _hole, base, top, lamps, wash = body) {
      for (const [index, a] of ring.entries()) {
        const edge = frontage(a, ring[(index + 1) % ring.length]);
        const { length, panel, shelf } = edge;
        // The north portal under the offices opens onto the trail-side terrace.
        const portal = !factory && (index === 9 || index === 10);
        const floor = portal ? top - 30 : base;
        if (factory) panel(body, 0, length, floor, top, 0, wall);
        else {
          if (!portal) {
            const end = index === 8 ? length - 18 : length;
            panel(body, 0, end, base, top - 30, 0, wall);
            if (index === 8) {
              officeGlass(body, edge.point(end,base,-5), lobbyCorner(ring,base),
                lobbyCorner(ring,top-30), edge.point(end,top-30,-5));
              body.quad(edge.point(end,top-30,0),edge.point(length,top-30,0),
                lobbyCorner(ring,top-30),edge.point(end,top-30,-5),slab);
              if (patio && drawn) {
                const u = end + 6, p = edge.point(u,0,-4.95);
                const y = drawn(p[0],p[2]) ?? patio.parkingGrade(p[0],p[2]);
                panel(lamps,u,u+.38,y+2.4,y+2.8,-4.95,'#f2c995');
                panel(wash,u-.4,u+.8,y+.5,y+2.4,-4.92,'#a48a71');
              }
              for (let u = end; u < length; u += 6) officeColumn(body, edge, u, base, top - 30);
              body.quad(edge.point(end,base,0),edge.point(end,base,-5),
                edge.point(end,top-30,-5),edge.point(end,top-30,0),slab);
            }
          }
          drawOfficeFacade(body, lamps, ring, index, top);
        }
        if (portal) {
          // The inset walls meet on the bisector of the two mapped portal edges.
          const corner = (end: boolean,y: number,out: number) => portalPoint(ring,index,end,y,out);
          const left = index === 9 ? lobbyCorner(ring,base) : corner(false,base,-5);
          const right = corner(true,base,-5);
          const upperLeft = [left[0],floor,left[2]], upperRight = [right[0],floor,right[2]];
          officeGlass(body, left, right, upperRight, upperLeft);
          body.quad(edge.point(0,floor,0), upperLeft, upperRight, edge.point(length,floor,0), slab);
          if (index === 10) body.quad(edge.point(length,base,0), edge.point(length,base,-5),
            edge.point(length,floor,-5), edge.point(length,floor,0), slab);
          for (let u = 0; u < length - 1; u += 7) officeColumn(body, edge, u, base, floor);
          if (patio && drawn) {
            if (index === 9) patio.draw(body, drawn);
            for (let u = 7; u < length - 4; u += 8) {
              const p = edge.point(u,0,-4.95);
              const y = patio.grade(p[0],p[2]);
              panel(lamps, u, u + .38, y + 2.4, y + 2.8, -4.95, '#f2c995');
              panel(wash, u - .4, u + .8, y + .5, y + 2.4, -4.92, '#a48a71');
            }
          }
        }
        if (factory) {
          const floors = 4, pitch = 4.6;
          const bays = Math.max(1, Math.round(length / 7));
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
              if (row === 0) {
                // Four segments give the top sash its shallow stone arch.
                for (let n = 0; n < 4; n++) {
                  const x = u + (end - u) * n / 4, next = u + (end - u) * (n + 1) / 4;
                  const spring = (t: number) => top - 1.35 + .57 * Math.sin(Math.PI * t / 4);
                  body.quad(edge.point(x,spring(n),.2), edge.point(next,spring(n+1),.2),
                    edge.point(next,top,.2), edge.point(x,top,.2), stone);
                }
              }
            }
          }
        }
        if (!factory && index === 0) groceryPorch(body, lamps, edge, ground);
        if (factory) panel(body, 0, length, top - .64, top, .22, stone);
        if (factory && index === 5) {
          const u = length * .45;
          // The trail climbs above the factory footing. Clear the drawn bank
          // along the whole outer fascia, with room to walk under the canopy.
          const grade = Math.max(...[u,u+5,u+10,u+15,u+19].map(x => {
            const [px,,pz] = edge.point(x,0,3);
            return ground(px,pz);
          }));
          const y = grade + 3.1;
          shelf(body, u, u + 19, y, 3, ink);
          panel(body, u, u + 19, y, y + 1.65, 3, ink);
          lettering(lamps, edge, 'FORD FACTORY LOFTS', u + .35, y + .15, 3.04, .25, '#68dace');
        }
        if (factory && index === 4) {
          const u = length * .46, y = top - 5;
          const [x,,z] = edge.point(u,0,4), [endX,,endZ] = edge.point(u,0,0);
          const blade = frontage([x,z], [endX,endZ]);
          blade.panel(body, 0, 4, y, y + 2.4, 0, '#24539a');
          lettering(lamps, blade, 'FORD', .4, y + 1.1, .04, .19, '#e2e6e0');
          lettering(lamps, blade, 'FACTORY', .2, y + .2, .04, .13, '#e2e6e0');
        }
      }
    },
    dressRoof(body, _outer, y) {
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

export function fordFactoryFinishes(ground: Ground, patio?: OfficePatio, drawn?: DrapeGround) {
  const factory = finish(true, ground), office = finish(false, ground, patio, drawn);
  return (building: VBuilding) => {
    if (building.id === 'osm:way:182531217') return factory;
    if (building.id === groceryId) return groceryFinish;
    if (building.id === officeId) return office;
    return undefined;
  };
}
