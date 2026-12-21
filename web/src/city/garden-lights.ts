/** Illustrative winter light curtains between mapped hardwoods at the Botanical Garden. */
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
type Span = readonly [Anchor, Anchor];
type Ground = (x: number, z: number) => number | null;

// The first three spans follow the original rigging around the Canopy Walk.
const originalWoods: readonly Span[] = [
  [[1743.5, -4147.5], [1744.5, -4177.5]],
  [[1744.5, -4177.5], [1750.5, -4210.5]],
  [[1750.5, -4210.5], [1727.5, -4185.5]],
];
const woods: readonly Span[] = [
  ...originalWoods,
  // Woodland paths north and east of the Canopy Walk.
  [[1748.5, -4243.5], [1693.5, -4234.5]],
  [[1693.5, -4234.5], [1703.5, -4219.5]],
  [[1703.5, -4219.5], [1727.5, -4185.5]],
  [[1744.5, -4177.5], [1781.5, -4189.5]],
  [[1743.5, -4147.5], [1756.5, -4119.5]],
  [[1756.5, -4119.5], [1773.5, -4126.5]],
  // The paths around the west approach and Trustees Garden.
  [[1645.5, -4158.5], [1632.5, -4171.5]],
  [[1612.5, -4149.5], [1596.5, -4133.5]],
  [[1612.5, -4149.5], [1627.5, -4121.5]],
];
// Ring the Canopy Walk with additional spans toward the surrounding paths.
const woodsNight: readonly Span[] = [
  ...woods,
  // North and northwest.
  [[1689.5, -4220.5], [1693.5, -4234.5]],
  [[1689.5, -4220.5], [1682.5, -4199.5]],
  [[1682.5, -4199.5], [1727.5, -4185.5]],
  [[1693.5, -4234.5], [1676.5, -4244.5]],
  [[1703.5, -4219.5], [1750.5, -4210.5]],
  [[1748.5, -4243.5], [1750.5, -4210.5]],
  [[1748.5, -4243.5], [1780.5, -4248.5]],
  [[1780.5, -4248.5], [1798.5, -4218.5]],
  // East and southeast.
  [[1750.5, -4210.5], [1798.5, -4204.5]],
  [[1798.5, -4204.5], [1798.5, -4190.5]],
  [[1798.5, -4190.5], [1781.5, -4189.5]],
  [[1781.5, -4189.5], [1753.5, -4166.5]],
  [[1798.5, -4190.5], [1798.5, -4176.5]],
  [[1798.5, -4176.5], [1798.5, -4133.5]],
  [[1798.5, -4133.5], [1773.5, -4126.5]],
  [[1773.5, -4126.5], [1798.5, -4112.5]],
  // South of the loop and west of the approach.
  [[1753.5, -4166.5], [1759.5, -4139.5]],
  [[1759.5, -4139.5], [1756.5, -4119.5]],
  [[1743.5, -4147.5], [1737.5, -4164.5]],
  [[1737.5, -4164.5], [1727.5, -4185.5]],
  [[1743.5, -4147.5], [1729.5, -4144.5]],
  [[1729.5, -4144.5], [1705.5, -4114.5]],
];
const formal: readonly Span[] = [
  // The paths between the woods, Southern Seasons and Alston Overlook.
  [[1688.5, -4098.5], [1716.5, -4090.5]],
  [[1716.5, -4090.5], [1738.5, -4047.5]],
  [[1704.5, -4026.5], [1731.5, -4021.5]],
  [[1695.5, -4062.5], [1738.5, -4047.5]],
  [[1722.5, -3977.5], [1731.5, -3988.5]],
  // The west path to the Children's Garden.
  [[1569.5, -4079.5], [1592.5, -4059.5]],
  [[1569.5, -4079.5], [1575.5, -4098.5]],
  [[1575.5, -4098.5], [1603.5, -4090.5]],
  // The paths at the Great Lawn's northern and southern margins. Two small
  // crown centres at the southeastern turn are present on High only.
  [[1599.5, -3962.5], [1613.5, -3966.5]],
  [[1613.5, -3966.5], [1619.5, -3978.5]],
  [[1619.5, -3978.5], [1646.5, -3975.5]],
  [[1564.5, -3854.5], [1587.5, -3852.5]],
  [[1587.5, -3852.5], [1586.5, -3892.5]],
  [[1586.5, -3892.5], [1622.5, -3886.5]],
  [[1622.5, -3886.5], [1637.5, -3916.5]],
];

const palettes = [
  [0x85d4ff, 0x56aaff, 0x6f83ff, 0xb880ff, 0xfca4ff],
  [0xfca4ff, 0xf188e9, 0xb880ff, 0x808fff, 0xa5e3ff],
  [0xa5e3ff, 0x4eeadf, 0x77f7ba, 0xa5e3ff, 0x808fff],
];

type Tree = World['trees'][number];

type Layout = 'day' | 'night' | 'far';

function curtain(trees: readonly Tree[], low: boolean, isWoods: boolean, ground: Ground, layout: Layout) {
  const far = layout === 'far', lit = layout !== 'day';
  const formalNight = !isWoods && lit;
  const spans = isWoods ? (lit ? woodsNight : woods) : formal;
  const treeAt = ([x, z]: Anchor) => trees.find(t => t.x === x && t.z === z && treeKind(t.c) === 'deciduous');
  const cables = new Builder(), bulbs = new Builder();
  const rows = far ? 1 : low ? 4 : 6;
  const strandDensity = formalNight ? 1.5 : 1;
  const bulbSize = far ? 1.2 : formalNight ? (low ? .55 : .48) : lit ? .28 : low ? .25 : .20;
  const bulbColor = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  for (const [i, [start, end]] of spans.entries()) {
    const a = treeAt(start), b = treeAt(end);
    if (!a || !b) continue;
    const original = isWoods && i < originalWoods.length;
    const palette = palettes[i % palettes.length];
    const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
    const riseA = ((a.th ?? 0) + 4.2 * a.s) * .82, riseB = ((b.th ?? 0) + 4.2 * b.s) * .82;
    const heightA = a.y + riseA, heightB = b.y + riseB;
    const rise = Math.min(riseA, riseB);
    const sagScale = original ? 9.6 : 4 * Math.min(2.4, span * .065, rise * .16);
    const columns = far ? Math.max(2, Math.min(6, Math.round(span / 8))) : original ? (low ? 9 : 18) : Math.max(low ? 4 : 5, Math.min(
      (low ? 12 : 24) * strandDensity,
      Math.round(span * strandDensity / (low ? 3.6 : 1.8)),
    ));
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
            lit ? bulbColor.setHex(tint).lerp(white, formalNight ? .40 : .12) : 0x38363b);
        }
      }
    }
  }
  if (!bulbs.pos.length) return null;
  const unlit = cables.vertices;
  cables.pos.push(...bulbs.pos);
  cables.col.push(...bulbs.col);
  const geometry = cables.geometry({ byteNormals: true });
  const count = geometry.getAttribute('position').count;
  const style = new Int8Array(count).fill(-1);
  style.fill(-6, unlit);
  geometry.setAttribute('aStyle', new THREE.BufferAttribute(style, 1));
  geometry.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(count), 1));
  compactAttributes(geometry);
  return geometry;
}

/** Build only on a visit to the Garden, with the row's already compiled facade material. */
export function gardenLights(group: THREE.Group, trees: readonly Tree[], material: THREE.Material, low: boolean,
  bounds: { minX: number; minZ: number }, ground: Ground) {
  if (bounds.minX !== -1000 || (bounds.minZ !== -4900 && bounds.minZ !== -4100)) return null;
  const isWoods = bounds.minZ === -4900;
  const centre = isWoods ? new THREE.Vector3(1745, -30, -4180) : new THREE.Vector3(1630, -30, -3950);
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
      const far = isWoods && lit && distanceSq < (layout === 'far' ? 1750 : 1700) ** 2;
      const next = !inSeason ? null : near ? (lit ? 'night' : 'day') : far ? 'far' : null;
      if (next === layout) return;
      dispose();
      layout = next;
      if (!next) return;
      const geometry = curtain(trees, low, isWoods, ground, next);
      if (!geometry) return;
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = next === 'far' ? 'Storza Woods distant lights'
        : isWoods ? 'Storza Woods light curtains' : 'Formal Garden light curtains';
      mesh.receiveShadow = true;
      group.add(mesh);
    },
    dispose,
  };
}
