/** Illustrative winter lights at the Botanical Garden. */
import * as THREE from 'three';
import { seasonChoice, treeKind } from '../landscape/season';
import { Builder, compactAttributes } from '../vignette/geom';
import type { World } from '../vignette/world';

function inGardenLightsWindow({ month, day }: { month: number; day: number }) {
  return (month === 11 && day >= 27) || month === 12 || (month === 1 && day <= 10);
}

let inSeason = false;
export function setGardenLightsDate(date: { month: number; day: number }) {
  inSeason = inGardenLightsWindow(date) && (seasonChoice.value === null || seasonChoice.value === 'winter');
}

type Anchor = readonly [number, number];
type Span = readonly [start: Anchor, end: Anchor, riggingIndex: number];
type Ground = (x: number, z: number) => number | null;

// Anchors sit within 25 m of the surveyed Canopy Walk. Keep the original
// rigging indices for each span's palette and sag pattern.
const canopySpans: readonly Span[] = [
  [[1743.5, -4147.5], [1744.5, -4177.5], 0],
  [[1744.5, -4177.5], [1750.5, -4210.5], 1],
  [[1750.5, -4210.5], [1727.5, -4185.5], 2],
  [[1703.5, -4219.5], [1727.5, -4185.5], 5],
  [[1744.5, -4177.5], [1781.5, -4189.5], 6],
  [[1743.5, -4147.5], [1756.5, -4119.5], 7],
  // The later extensions only had nighttime rigging.
  [[1682.5, -4199.5], [1727.5, -4185.5], 14],
  [[1703.5, -4219.5], [1750.5, -4210.5], 16],
  [[1781.5, -4189.5], [1753.5, -4166.5], 23],
  [[1753.5, -4166.5], [1759.5, -4139.5], 28],
  [[1759.5, -4139.5], [1756.5, -4119.5], 29],
  [[1743.5, -4147.5], [1737.5, -4164.5], 30],
  [[1737.5, -4164.5], [1727.5, -4185.5], 31],
  [[1743.5, -4147.5], [1729.5, -4144.5], 32],
  [[1729.5, -4144.5], [1705.5, -4114.5], 33],
];

const palettes = [
  [0x85d4ff, 0x56aaff, 0x6f83ff, 0xb880ff, 0xfca4ff],
  [0xfca4ff, 0xf188e9, 0xb880ff, 0x808fff, 0xa5e3ff],
  [0xa5e3ff, 0x4eeadf, 0x77f7ba, 0xa5e3ff, 0x808fff],
];

type Tree = World['trees'][number];

type Layout = 'day' | 'night' | 'far';

function curtain(trees: readonly Tree[], low: boolean, ground: Ground, layout: Layout) {
  const far = layout === 'far', lit = layout !== 'day';
  const treeAt = ([x, z]: Anchor) => trees.find(t => t.x === x && t.z === z && treeKind(t.c) === 'deciduous');
  const cables = new Builder(), bulbs = new Builder();
  const rows = far ? 1 : low ? 4 : 6;
  const strandDensity = lit ? 1.5 : 1;
  const bulbSize = far ? 1.2 : lit ? (low ? .44 : .36) : low ? .25 : .20;
  const bulbColor = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  for (const [start, end, i] of canopySpans) {
    if (!lit && i >= 12) continue;
    const a = treeAt(start), b = treeAt(end);
    if (!a || !b) continue;
    const original = i < 3;
    const palette = palettes[i % palettes.length];
    const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
    const riseA = ((a.th ?? 0) + 4.2 * a.s) * .82, riseB = ((b.th ?? 0) + 4.2 * b.s) * .82;
    const heightA = a.y + riseA, heightB = b.y + riseB;
    const rise = Math.min(riseA, riseB);
    const sagScale = original ? 9.6 : 4 * Math.min(2.4, span * .065, rise * .16);
    const columns = far ? Math.max(2, Math.min(6, Math.round(span / 8)))
      : original ? Math.round((low ? 9 : 18) * strandDensity)
      : THREE.MathUtils.clamp(Math.round(span * strandDensity / (low ? 3.6 : 1.8)),
        low ? 4 : 5, (low ? 12 : 24) * strandDensity);
    const cableHeight = (u: number) => THREE.MathUtils.lerp(heightA, heightB, u) - sagScale * u * (1 - u);
    const cableEdge = (u: number, offset: number) => [a.x + dx * u, cableHeight(u) + offset, a.z + dz * u];
    for (let section = 0; !far && section < 8; section++) {
      const u = section / 8, next = (section + 1) / 8;
      cables.quad(cableEdge(u, 0), cableEdge(next, 0), cableEdge(next, .045), cableEdge(u, .045), 0x373439);
    }
    for (let col = 0; col < columns; col++) {
      const u = (col + .5) / columns, sag = 4 * u * (1 - u);
      const top = cableHeight(u);
      let drop = (4 + 5 * sag) * (1 + .12 * Math.cos(u * Math.PI * 3 + i));
      if (!original) {
        const floor = ground(a.x + dx * u, a.z + dz * u) ?? THREE.MathUtils.lerp(a.y, b.y, u);
        drop = Math.min(drop, rise * .32, top - floor - 2.8);
        if (drop < .5) continue;
      }
      for (let row = 0; row < rows; row++) {
        const v = far ? .32 : row / (rows - 1);
        const bow = Math.sin(v * Math.PI) * sag * 1.3;
        const x = a.x + dx * u - dz / span * bow;
        const z = a.z + dz * u + dx / span * bow;
        const y = top - v * drop;
        const sx = dx / span * bulbSize, sz = dz / span * bulbSize;
        const tint = palette[Math.min(4, Math.floor(5 * ((u + v * .3) % 1)))];
        if (far) {
          // One upward-facing point per sampled column. The shared bulb emitter follows the
          // Garden's season, which ends four days after the residential roof dots switch off.
          bulbs.tri([x - bulbSize, y, z - bulbSize * .58], [x, y, z + bulbSize * 1.15],
            [x + bulbSize, y, z - bulbSize * .58], bulbColor.setHex(tint).lerp(white, .22));
        } else {
          // Tilt the close bulb so it reads both from the City orbit and from the walk.
          bulbs.tri([x - sx, y - bulbSize, z - sz], [x + sx, y - bulbSize, z + sz],
            [x - dz / span * bulbSize, y + bulbSize, z + dx / span * bulbSize],
            lit ? bulbColor.setHex(tint).lerp(white, .40) : 0x38363b);
        }
      }
    }
  }
  if (!bulbs.pos.length) return null;
  const unlit = cables.vertices;
  cables.pos.push(...bulbs.pos);
  cables.col.push(...bulbs.col);
  return lightGeometry(cables, unlit);
}

function lightGeometry(builder: Builder, unlit: number, base?: number) {
  const geometry = builder.geometry({ byteNormals: true });
  const count = geometry.getAttribute('position').count;
  const style = new Int8Array(count).fill(-1);
  style.fill(-6, unlit);
  geometry.setAttribute('aStyle', new THREE.BufferAttribute(style, 1));
  const bases = new Float32Array(count);
  if (base !== undefined) bases.fill(base);
  geometry.setAttribute('aBase', new THREE.BufferAttribute(bases, 1));
  compactAttributes(geometry);
  return geometry;
}

/** Build only on a visit to the Garden, with the row's already compiled facade material. */
export function gardenLights(group: THREE.Group, trees: readonly Tree[], material: THREE.Material, low: boolean,
  bounds: { minX: number; minZ: number }, ground: Ground) {
  if (bounds.minX !== -1000) return null;
  if (bounds.minZ === -4100) return greatLawnLights(group, material, low, ground);
  if (bounds.minZ !== -4900) return null;
  const centre = new THREE.Vector3(1745, -30, -4180);
  let mesh: THREE.Mesh | null = null;
  let layout: Layout | null = null;
  const dispose = () => {
    if (mesh) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh = null;
    }
    layout = null;
  };
  return {
    update(camera: THREE.Camera, night: number) {
      const distanceSq = camera.position.distanceToSquared(centre);
      const lit = night >= .5;
      // Only one layout is resident. Exit margins avoid rebuilds on the boundary.
      const near = distanceSq < (layout && layout !== 'far' ? 420 : 380) ** 2;
      const far = lit && distanceSq < (layout === 'far' ? 1750 : 1700) ** 2;
      const next = !inSeason ? null : near ? (lit ? 'night' : 'day') : far ? 'far' : null;
      if (next === layout) return;
      dispose();
      layout = next;
      if (!next) return;
      const geometry = curtain(trees, low, ground, next);
      if (!geometry) return;
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = next === 'far' ? 'Storza Woods distant lights' : 'Storza Woods light curtains';
      mesh.receiveShadow = true;
      group.add(mesh);
    },
    dispose,
  };
}


// A small sample of the Orchestral Orbs, within the mapped Great Lawn grass polygon
// in square-board/midtown-upper. Both tiers keep the same layout and silhouettes.
function lawnGeometry(low: boolean, ground: Ground, lit: boolean) {
  const display = new Builder();
  const colors = [0x95ceff, 0xff78a4, 0xffd476, 0x72e3ae, 0xb18dff];
  const tint = new THREE.Color(), white = new THREE.Color(0xffffff);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      // Rows follow the lawn's diagonal, parallel to the Conservatory approach.
      const x = 1569 + col * 5.6 + row * 3.5 + (row % 2) * 1.4;
      const z = -3921 - col * 3.6 + row * 4.3;
      const y = ground(x, z);
      if (y === null) continue;
      const i = row * 6 + col;
      const cone = (row + col) % 3 === 0;
      const radius = cone ? .63 + (i % 4) * .07 : .46 + (i % 5) * .055;
      const height = cone ? 1.8 + (i % 4) * .30 : radius * 2;
      const color = lit ? tint.setHex(colors[(col * 2 + row * 3) % colors.length]).lerp(white, .16) : 0xc5c8c6;
      const sides = low ? 5 : 8;
      if (cone) {
        // The molds swell just above the ground, then taper to a point.
        const point = (i: number, r: number, h: number) => {
          const angle = i * Math.PI * 2 / sides;
          return [x + Math.cos(angle) * r, y + h, z + Math.sin(angle) * r];
        };
        const tip = [x, y + height, z];
        for (let side = 0; side < sides; side++) {
          const a = point(side, radius, height * .24), b = point(side + 1, radius, height * .24);
          display.quad(point(side, radius * .66, .04), a, b, point(side + 1, radius * .66, .04), color);
          display.tri(a, tip, b, color);
        }
      } else {
        const globe = new THREE.SphereGeometry(radius, sides, low ? 3 : 5);
        globe.translate(x, y + radius + .04, z);
        display.addGeometry(globe, color);
        globe.dispose();
      }
    }
  }
  // Facade base 1 keeps the fixture shells out of the roof snow treatment.
  return display.vertices ? lightGeometry(display, lit ? 0 : display.vertices, 1) : null;
}

function greatLawnLights(group: THREE.Group, material: THREE.Material, low: boolean, ground: Ground) {
  const centre = new THREE.Vector3(1590, -30, -3926);
  let mesh: THREE.Mesh | null = null;
  let layout: 'day' | 'night' | null = null;
  const dispose = () => {
    if (mesh) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh = null;
    }
    layout = null;
  };
  return {
    update(camera: THREE.Camera, night: number) {
      const near = camera.position.distanceToSquared(centre) < (layout ? 425 : 400) ** 2;
      const next = inSeason && near ? (night >= .5 ? 'night' : 'day') : null;
      if (next === layout) return;
      dispose();
      layout = next;
      if (!next) return;
      const geometry = lawnGeometry(low, ground, next === 'night');
      if (!geometry) return;
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'Great Lawn Orchestral Orbs';
      mesh.receiveShadow = true;
      group.add(mesh);
    },
    dispose,
  };
}
