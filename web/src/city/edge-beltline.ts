import type { Builder } from '../vignette/geom';
import { surfaces } from '../materials';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { edge } from './krog-frame';

const westId = 'osm:relation:11742135';
const eastId = 'osm:way:665450797';
const bridgeId = 'osm:way:737362873';
const blue = '#727c85', pale = surfaces.stucco().colour;
const steel = '#c99936', canopy = '#c8ba92';
type Ground = (x: number, z: number) => number | null;

// OSM maps the floor plan as a building part without an underside height.
const span = edge([2433.8, 54.4], [2465.2, 38.9]);
const spanCentre = span.plan(span.length / 2, 0);
const deckTop = (ground: Ground) => (ground(...spanCentre) ?? -14.3) + 5.7;

// Where the diagonal bridge meets the stepped walls, the entrance crosses a corner.
const westLanding = new Map([[6, [.48, 3.03]], [7, [0, .17]]]);
const eastLanding = new Map([[9, [.45, 2.45]], [10, [0, .66]]]);

export function edgeBridgeMassing(building: VBuilding): VBuilding {
  // The staged bridge contains a single solid building:part. Its detail
  // finish owns the complete span, including the open sides and underside.
  return building.id === bridgeId ? { ...building, parts: undefined } : building;
}

function bridge(high: boolean, ground: Ground): BuildingFinish {
  return {
    wall: steel, roof: canopy, parapet: 0, replacesRoof: true,
    drawRing() {},
    dressRoof(b, _ring, _roof, lamps, warmWash = lamps) {
      const deck = deckTop(ground), soffit = deck - .40, eave = deck + 2.65;
      const mid = span.length / 2;
      span.box(b, mid, 0, span.length, 2.9, soffit, deck, steel);
      span.box(b, mid, 0, span.length, 3.02, eave, eave + .17, canopy);
      for (const side of [-1, 1]) {
        span.pane(warmWash, mid, side * 1.452, span.length - 1.2, deck - .24, deck - .06, '#a59064');
      }
      const bays = high ? 12 : 6;
      for (const side of [-1, 1]) {
        const v = side * 1.36;
        span.box(b, mid, v, span.length, .15, deck + 1.03, deck + 1.17, steel);
        span.box(b, mid, v, span.length, .16, eave - .19, eave, steel);
        for (let i = 0; i <= bays; i++) {
          const u = i / bays * span.length;
          span.box(b, u, v, .16, .16, deck, eave, steel);
          if (i === bays) continue;
          const next = (i + 1) / bays * span.length;
          const low = i % 2 === 0 ? deck : eave - .16;
          const top = i % 2 === 0 ? eave - .16 : deck;
          const [x0, z0] = span.plan(u, v), [x1, z1] = span.plan(next, v);
          b.quad([x0, low, z0], [x1, top, z1], [x1, top + .16, z1], [x0, low + .16, z0], steel);
        }
      }
    },
  };
}

// Patios are west of the main trail and north of the access fork.
const terrace = edge([2407.59, 4.43], [2418.58, 46.39]);
const patioDepth = -10;
const patioStart = 3, patioEnd = 35;
// The outside pads terminate before the parallel paths. The break in the
// west pads leaves the service entrance and its crossing open.
const westFront = edge([2361.67,86.41], [2437.34,65.12]);
const eastFront = edge([2468.91,45.27], [2515.02,34.96]);
const outerPads = [
  { face: westFront, from: 6, to: 23, umbrellas: [9, 14, 19] },
  { face: westFront, from: 49, to: 66, umbrellas: [52, 57, 62] },
  { face: eastFront, from: 14, to: 35, umbrellas: [18, 24, 30] },
];

export function paintEdgeTerrace(ctx: CanvasRenderingContext2D) {
  const strip = (face: typeof terrace, u0: number, u1: number, v0: number, v1: number, colour: string) => {
    const points = [face.plan(u0, v0), face.plan(u1, v0), face.plan(u1, v1), face.plan(u0, v1)];
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (const {face, from, to, umbrellas} of outerPads) {
    strip(face, from, to, -.2, 2.95, '#d2b594');
    strip(face, from+.45, from+2.0, 1.8, 2.7, '#79875f');
    for (const u of umbrellas) strip(face, u-1, u+1, .5, 2.5, '#b48660');
  }
  strip(terrace, patioStart, patioEnd, .7, patioDepth, '#d2b594');
  strip(terrace, 5, 14, -8.7, -10, '#71805c');
  strip(terrace, 23, 30, -8.7, -10, '#71805c');
  for (const u of [7, 16, 25]) {
    strip(terrace, u - 1.35, u + 1.35, -4.4, -7.1, '#a87045');
  }
}

function drawOuterPatios(b: Builder, lights: Builder, ground: Ground, west: boolean) {
  for (const {face, from, umbrellas} of outerPads) {
    if ((face === westFront) !== west) continue;
    for (const u of umbrellas) {
      const y = ground(...face.plan(u, 1.55));
      if (y === null) continue;
      face.box(b,u,1.55,1.32,.85,y+.61,y+.76,'#9b7952');
      face.box(b,u,1.55,.10,.10,y-.12,y+2.28,'#58554b');
      face.box(b,u,1.55,2.22,1.92,y+2.14,y+2.36,u%2 ? '#d78c58' : '#d9bc83');
      face.box(lights,u,2.52,.33,.30,y+2.08,y+2.39,'#fff1d2');
    }
    const y = ground(...face.plan(from+1.2, 2.25));
    if (y !== null) {
      face.box(b,from+1.2,2.25,1.5,.8,y-.16,y+.32,'#aea790');
      face.box(b,from+1.2,2.25,1.3,.64,y+.25,y+.56,'#74805a');
    }
  }
}

function drawPatio(b: Builder, lights: Builder, ground: Ground) {
  for (const u of [7, 16, 25]) {
    const y = ground(...terrace.plan(u, -5.75));
    if (y === null) continue;
    terrace.box(b, u, -5.75, 1.40, 1.25, y + .66, y + .80, '#6c5844');
    terrace.box(b, u, -5.75, .09, .09, y, y + 2.38, '#47463d');
    terrace.box(b, u, -5.75, 2.7, 2.7, y + 2.22, y + 2.38, '#c7a677');
    terrace.box(lights, u, -7.09, .33, .30, y + 2.11, y + 2.41, '#fff1d2');
  }
  for (const u of [8, 12, 24, 28]) {
    const y = ground(...terrace.plan(u, -9.3));
    if (y === null) continue;
    terrace.box(b, u, -9.3, 2.4, 1.1, y - .25, y + .42, '#a09784');
    terrace.box(b, u, -9.3, 2.2, .93, y + .33, y + .71, '#697852');
  }
}

function wing(west: boolean, high: boolean, ground: Ground): BuildingFinish {
  const landing = west ? westLanding : eastLanding;
  const doorBottom = deckTop(ground), doorTop = doorBottom + 2.36;
  return {
    wall: blue, roof: '#cbc8bd', parapet: .33,
    drawRing(b, ring, hole, bottom, top, lamps, warmWash = lamps) {
      if (high && !hole) {
        if (west) drawPatio(b, warmWash, ground);
        drawOuterPatios(b, warmWash, ground, west);
      }
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length], face = edge(a,c);
        // These runs face into the gap, with shop bays on the west and a
        // smaller entry/retail run on the east. The courtyard ring is residential.
        const retail = !hole && (west ? i === 4 || (i >= 7 && i <= 11) : i === 1 || i === 7 || i === 11);
        const [mx, mz] = face.plan(face.length / 2, .35);
        const grade = Math.max(bottom, ground(mx, mz) ?? bottom);
        const count = Math.max(1, Math.round(face.length / (high ? 4.2 : 5.8)));
        const step = face.length / count;
        const podium = Math.min(grade + 4.15, top - 1);
        const door = hole ? undefined : landing.get(i);
        if (door) {
          const left = door[0], right = Math.min(door[1], face.length);
          const width = right - left, centre = (left + right) / 2;
          if (left > .01) face.pane(b, left / 2, 0, left, podium, top, blue);
          if (right < face.length - .01) {
            face.pane(b, (right + face.length) / 2, 0, face.length - right, podium, top, blue);
          }
          face.pane(b, centre, 0, width, podium, doorBottom, blue);
          face.pane(b, centre, 0, width, doorTop, top, blue);
          face.pane(b, centre, -.85, width, doorBottom, doorTop, '#3f4c50');
          face.box(b, centre, -.40, width, .80, doorTop - .14, doorTop, pale);
        } else {
          face.pane(b, face.length / 2, 0, face.length, podium, top, blue);
        }
        const recess = high && retail ? -.48 : 0;
        face.pane(b, face.length / 2, recess, face.length, bottom - .5, podium, pale);
        if (recess) {
          face.topFace(b, face.length / 2, recess / 2, face.length, -recess, podium, pale);
          for (const u of [.12, face.length - .12]) {
            face.box(b, u, recess / 2, .24, -recess, bottom - .5, podium, pale);
          }
        }
        if (retail) {
          for (let j = 0; j < count; j++) {
            const u = (j + .5) * step;
            const [x, z] = face.plan(u, .3);
            const sill = Math.max(bottom, ground(x, z) ?? grade) + .20;
            if (sill > podium - .7) continue;
            face.pane(b, u, recess + .085, step * .87, sill, podium - .25, '#48524f');
            for (const offset of [-.21, .21]) {
              face.pane(warmWash, u + step * offset, recess + .14, step * .43,
                sill + .09, podium - .33, '#e0b586');
            }
            if (high) {
              face.box(b, u - step * .48, -.17, .30, .52, bottom - .4, podium, pale);
              face.box(b, u, .60, step * .86, 1.8, podium - .25, podium - .06, j % 3 === 0 ? '#526b64' : '#535153');
            }
          }
        }
        if (!retail && face.length > 8) {
          for (let j = 0; j < count; j++) {
            const u = (j + .5) * step;
            face.pane(b, u, .09, step * .56, podium - 2.35, podium - .82, '#515d64');
          }
        }
        const floors = Math.max(1, Math.round((top - podium) / 3.3));
        const storey = (top - podium) / floors;
        for (let level = 0; level < floors; level++) {
          const y = podium + level * storey;
          const landingLevel = door && y < doorTop && y + storey > doorBottom;
          if (!landingLevel) face.pane(b, face.length / 2, .022, face.length, y + .06, y + .67, pale);
          for (let j = 0; j < count; j++) {
            const u = (j + .5) * step;
            if (landingLevel && u + step * .35 > door[0] && u - step * .35 < door[1]) continue;
            const illuminated = (j * 7 + i * 3 + level * 5) % 19 < 6;
            if (!landingLevel && (Math.floor(j/2) + i) % 3 === 0) {
              face.pane(b,u,.03,step*.96,y+.66,y+storey-.06,pale);
            }
            face.pane(b, u, .09, step * .63, y + .75, y + storey - .50, '#8c9598');
            face.pane(illuminated ? lamps : b, u, .13, step * .54, y + .86, y + storey - .60,
              illuminated ? '#a6927c' : '#667b85');
            if (high && retail && j % 3 === 1) {
              face.box(b, u, .42, step * .67, .86, y + .49, y + .62, '#889093');
            }
          }
        }
      }
    },
  };
}

export function edgeBeltlineFinishes(high: boolean, ground: Ground) {
  const finishes = new Map<string, BuildingFinish>([
    [bridgeId, bridge(high, ground)],
    [westId, wing(true, high, ground)],
    [eastId, wing(false, high, ground)],
  ]);
  return (building: VBuilding) => finishes.get(building.id);
}
