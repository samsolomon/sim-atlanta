import { walks } from './access';
import * as THREE from 'three';
import { Builder, compactAttributes } from '../../src/vignette/geom';
import { CAR_WIDTH } from '../../src/vignette/cq400';
import { floor, gap, rail } from './station-panel';

// Local metres above railhead. Each carriageway can move independently.
// The temporary walls and roads are a separate, replaceable study mesh.
export interface Approach {
  edge: number;
  roadY: number;
  landing: number;
  landingY: number;
}
export interface MedianSite {
  baseY: number;
  deck: number;
  west: Approach;
  east: Approach;
}
export const tracks = [-5.8, 6.1] as const;
const cream = '#ddd8c9', concrete = '#b5ab99', frame = '#ede9da';
const glass = '#547582', metal = '#455660', stone = '#978f85';
const north = -103, hall = 9, lip = CAR_WIDTH / 2 + gap;

export function medianStation(site: MedianSite, low: boolean, access = false) {
  const { baseY, deck, west, east } = site;
  const sides = [[-1, west], [1, east]] as const;
  if (!Number.isFinite(baseY) || !(deck >= 5.9 && deck <= 8)) throw Error('Station levels');
  for (const [, a] of sides) {
    if (![a.edge, a.roadY, a.landing, a.landingY].every(Number.isFinite) ||
        a.edge < 11 || a.landing < a.edge + 5 || Math.abs(a.landingY - deck) > .05 * (a.landing - hall) ||
        Math.min(deck, a.landingY) - .9 - a.roadY < 4.9) throw Error('Approach clearance');
  }
  const b = new Builder(), light = new Builder(), context = new Builder();
  const level = floor - rail;
  // The platform colour varies with shadow and tier. Let the actual
  // surface show through the rim instead of guessing a night colour.
  // Draw pools first so they cannot wash over the opaque fittings in this batch.
  function pool(x: number, z: number, rx: number, rz: number) {
    const y = level + .008;
    for (let i = 0; i < 10; i++) {
      const rim = (j: number) => [x + rx * Math.cos(j * Math.PI / 5), y, z - rz * Math.sin(j * Math.PI / 5)];
      light.tri([x, y, z], rim(i), rim(i + 1), '#e3ab68');
    }
  }
  for (const z of [-75, -59, 46, 59]) pool(0, z, 3.7, 4.8);
  for (let z = -46; z <= 34; z += 10) pool(0, z, 3.75, 5);
  const poolEnd = light.vertices;
  const parts: Record<string, number> = {};
  function part(name: string, draw: () => void) {
    const n = b.vertices;
    draw();
    parts[name] = (b.vertices - n) / 3;
  }
  function box(x: number, z: number, w: number, l: number, y: number, top: number,
    colour: string, builder = b) {
    builder.box(w, top - y, l, x, (y + top) / 2, z, colour);
  }
  // All three hall roofs have a dark, folded metal silhouette. The
  // ridge ends short of the eaves so the street elevation is hipped.
  function pavilion(z: number, depth: number) {
    const w = hall + 1, d = depth / 2 + 1, y = deck + 3.65;
    box(0, z, 18, depth, deck, y, glass);
    for (const side of [-1, 1])
      box(0, z + side * (depth / 2 + .08), 18, .16, deck + 1, deck + 1.35, '#a84f43');
    box(0, z, 2 * w, 2 * d, y - .28, y, cream);
    const a = [-w,y,z-d], c = [w,y,z-d], e = [w,y,z+d], f = [-w,y,z+d];
    const l = [-4,y+1.8,z], r = [4,y+1.8,z];
    b.quad(a,l,r,c,metal);
    b.quad(f,e,r,l,'#596970');
    b.tri(a,f,l,metal);
    b.tri(c,r,e,metal);
    for (const side of [-1, 1]) {
      const front = z + side * (depth / 2 + .04);
      for (let x = -8; x <= 8; x += low ? 8 : 2)
        box(x, front, .18, .24, deck, y, cream);
      box(0, front, 13, .03, deck + 2.6, deck + 2.83, '#ffdf9f', light);
      for (const x of [-3, 3])
        box(x, front, 1.74, .05, deck + 1.42, deck + 2.56, '#bda67c', light);
      if (!low) {
        box(0, front + side, 8, 2.1, deck + 2.83, deck + 3, metal);
        for (const x of [-2, 2]) box(x, front + side * 1.8, .2, .2, deck, deck + 2.83, frame);
      }
    }
  }
  for (const [sign, a] of sides) {
    const { landing, roadY, landingY, edge } = a;
    const span = landing - edge, x = sign * (landing + edge) / 2;
    box(x, 0, span, 450, roadY - .5, roadY, '#6b6c6b', context);
    box(sign * (edge - .25), 0, .5, 450, Math.min(-.2, roadY), Math.max(1, roadY + 1), concrete, context);
    box(sign * (landing + .5), 0, 1, 450, roadY - .5, landingY, stone, context);
    box(sign * (landing + 3.5), north, 5, 9, landingY - .48, landingY, concrete, context);

    for (const t of [1/3, 2/3]) box(sign * (edge + span*t), 0, .1, 450, roadY, roadY + .01, cream, context);

    part(sign < 0 ? 'west walk' : 'east walk', () => {
      // Shear both skins, frame, fascia and light together to keep the
      // outside threshold flush without rotating the vertical mullions.
      const start = b.pos.length, lights = light.pos.length;
      const length = landing - hall, mid = sign * (hall + length / 2);
      box(mid, north, length, 5, deck - .6, deck, concrete);
      box(mid, north, length, 5.4, deck + 3.1, deck + 3.34, metal);
      for (const side of [-1, 1]) {
        const z = north + side * 2.25;
        box(mid, z, length, .18, deck, deck + 3.1, glass);
        box(mid, z, length, .25, deck, deck + .85, cream);
        box(mid, z + side * .1, length, .04, deck + 2.58, deck + 2.75, '#ffe7b1', light);
        const bays = low ? 5 : Math.ceil(length / 2.5);
        for (let i = 0; i <= bays; i++) {
          const px = sign * (hall + .09 + (length - .18) * i / bays);
          box(px, z, .18, .32, deck, deck + 3.1, frame);
        }
      }
      for (const [pos, offset] of [[b.pos,start],[light.pos,lights]] as const)
        for (let i = offset; i < pos.length; i += 3)
          pos[i+1] += (Math.abs(pos[i]) - hall) * (landingY - deck) / length;
    });
  }
  // A continuous temporary cross street, independent of the station.
  if (access) walks(context, light, site);
  const streetX = (east.landing - west.landing) / 2, width = east.landing + west.landing;
  box(streetX, 183, width, 36, deck - .86, deck + .02, concrete, context);
  box(streetX, 183, width, 26, deck + .02, deck + .05, '#736f6b', context);
  for (const z of [176, 183, 190])
    box(streetX, z, width, .14, deck + .05, deck + .06, z === 183 ? '#e5b659' : cream, context);
  box((east.edge-west.edge)/2, 0, east.edge+west.edge, 450, -.72, -.18, '#918573', context);
  for (const x of tracks) {
    box(x, 0, 3.2, 450, -.18, -rail, '#736b60', context);
    for (const side of [-1, 1]) box(x + side*.7175, 0, .1, 450, -rail, 0, cream, context);
  }
  part('covers', () => {
    for (const [z, length] of [[north, 24], [145, 142]]) {
      const half = z === north ? hall : 11;
      box(0, z, 2 * half, length, deck - .9, deck, concrete);
      for (const x of [.5 - half, half - .5]) box(x, z, .8, length, -.18, deck - .9, stone);
    }
  });
  part('halls', () => {
    pavilion(north, 18);
    for (const z of [153, 209]) pavilion(z, 12);
  });
  part('island', () => {
    const left = tracks[0] + lip, right = tracks[1] - lip;
    box((left+right)/2, 0, right-left, 160, -.18, level, '#c6a68c');
    for (const x of [left+.19, right-.19]) box(x, 0, .38, 160, level, level+.015, '#ebc66a');
    box(0, -85.5, 4, 11, -.18, level, concrete);
    for (const [end, sign] of [[-91, 1], [74, -1]]) {
      if (low) {
        const bottom = end + sign * 10;
        const ramp = new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, (level - deck) / (bottom - end));
        ramp.setPosition(0, deck, end);
        b.box(3, .2, 10, 0, -.1, sign * 5, stone, ramp);
        continue;
      }
      const steps = Math.ceil((deck - level) / .18);
      for (let i = 0; i < steps; i++) {
        const z = end + sign * 10 * (i+.5) / steps;
        box(0, z, 3, 10 / steps, level, level + (deck-level)*(1-i/steps), stone);
      }
    }
  });
  part('shelter', () => {
    // Faceted translucent-look crown with ribs and paired columns.
    const panels = low ? 2 : 6;
    for (let i = 0; i < panels; i++) {
      const x = -4 + i*8/panels, r = x + 8/panels;
      const h = (v: number) => 5.2 - .055*v*v;
      const matrix = new THREE.Matrix4().makeRotationZ(Math.atan2(h(r)-h(x), r-x));
      matrix.setPosition((r+x)/2, (h(r)+h(x))/2, -6);
      b.box(Math.hypot(r-x,h(r)-h(x))+.02, .18, 90, 0, 0, 0, '#aec6c5', matrix);
      if (!low) for (let z = -50; z <= 38; z += 8)
        b.box(Math.hypot(r-x,h(r)-h(x))+.04, .28, .2, 0, 0, z+6, frame, matrix);
    }
    for (const x of [-2, 2]) {
      box(x, -6, .26, 90, 4.55, low ? 4.76 : 5, cream);
      box(x, -6, .18, 89, 4.51, 4.56, '#ffe1ad', light);
      const bays = low ? 6 : 11;
      for (let i = 0; i <= bays; i++)
        box(x, -50 + i * 88 / bays, .26, .26, level, 4.55, frame);
    }
  });
  part('lamps', () => {
    for (const z of [-75, -59, 46, 59]) {
      box(0, z, .2, .2, level, 5.7, cream);
      box(0, z, 5, .24, 5.7, 5.92, cream);
      for (const x of [-2.25, 2.25]) {
        if (!low) box(x, z, .57, .8, 5.65, 5.95, cream);
        box(x, z, .61, .84, 5.58, 5.77, '#ffe9bc', light);
      }
    }
  });
  function mesh(builder: Builder, name: string, lamps = false) {
    const geometry = builder.geometry({ byteNormals: true });
    if (lamps) {
      const rgb = geometry.getAttribute('color');
      const rgba = new THREE.BufferAttribute(new Float32Array(rgb.count * 4), 4);
      for (let i = 0; i < rgb.count; i++) {
        const alpha = i >= poolEnd ? 1 : i % 3 === 0 ? .72 : 0;
        rgba.setXYZW(i, rgb.getX(i), rgb.getY(i), rgb.getZ(i), alpha);
      }
      geometry.setAttribute('color', rgba);
    }
    const m = new THREE.Mesh(compactAttributes(geometry), lamps
      ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
      : new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.name = name;
    m.position.y = baseY;
    m.castShadow = m.receiveShadow = !lamps;
    return m;
  }
  const station = mesh(b, 'Buckhead');
  station.userData.parts = parts;
  return { station, context: mesh(context, 'Temporary section'), lights: mesh(light, 'Night fittings', true) };
}
