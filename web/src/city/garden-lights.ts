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

function curtain(trees: readonly Tree[], low: boolean, spans: readonly Span[], ground: Ground, formalNight: boolean) {
  const treeAt = ([x, z]: Anchor) => trees.find(t => t.x === x && t.z === z && treeKind(t.c) === 'deciduous');
  const cables = new Builder(), bulbs = new Builder();
  const rows = low ? 4 : 6;
  const strandDensity = formalNight ? 1.5 : 1;
  const bulbSize = formalNight ? (low ? .55 : .48) : (low ? .25 : .20);
  const bulbColor = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  for (const [i, [start, end]] of spans.entries()) {
    const a = treeAt(start), b = treeAt(end);
    if (!a || !b) continue;
    const original = spans === woods && i < originalWoods.length;
    const palette = palettes[i % palettes.length];
    const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
    const riseA = ((a.th ?? 0) + 4.2 * a.s) * .82, riseB = ((b.th ?? 0) + 4.2 * b.s) * .82;
    const heightA = a.y + riseA, heightB = b.y + riseB;
    const rise = Math.min(riseA, riseB);
    const sagScale = original ? 9.6 : 4 * Math.min(2.4, span * .065, rise * .16);
    const columns = original ? (low ? 9 : 18) : Math.max(low ? 4 : 5, Math.min(
      (low ? 12 : 24) * strandDensity,
      Math.round(span * strandDensity / (low ? 3.6 : 1.8)),
    ));
    const cableHeight = (u: number) => THREE.MathUtils.lerp(heightA, heightB, u) - sagScale * u * (1 - u);
    const cableEdge = (u: number, offset: number) => [a.x + dx * u, cableHeight(u) + offset, a.z + dz * u];
    for (let section = 0; section < 8; section++) {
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
        const v = row / (rows - 1);
        const bow = Math.sin(v * Math.PI) * sag * 1.3;
        const x = a.x + dx * u - dz / span * bow;
        const z = a.z + dz * u + dx / span * bow;
        const y = top - v * drop;
        const sx = dx / span * bulbSize, sz = dz / span * bulbSize;
        const tint = palette[Math.min(4, Math.floor(5 * ((u + v * .3) % 1)))];
        // A small upward-facing tilt keeps the same bulb visible from the City orbit and the walk.
        bulbs.tri([x - sx, y - bulbSize, z - sz], [x + sx, y - bulbSize, z + sz],
          [x - dz / span * bulbSize, y + bulbSize, z + dx / span * bulbSize],
          formalNight ? bulbColor.setHex(tint).lerp(white, .40) : tint);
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
  const color = geometry.getAttribute('color') as THREE.BufferAttribute;
  const lit = color.array;
  const glass = color.clone();
  const tint = new THREE.Color(0x38363b);
  for (let i = unlit; i < count; i++) glass.setXYZ(i, tint.r, tint.g, tint.b);
  return { geometry, color, lit, unlit: glass.array };
}

/** Build only on a visit to the Garden, with the row's already compiled facade material. */
export function gardenLights(group: THREE.Group, trees: readonly Tree[], material: THREE.Material, low: boolean,
  bounds: { minX: number; minZ: number }, ground: Ground) {
  if (bounds.minX !== -1000 || (bounds.minZ !== -4900 && bounds.minZ !== -4100)) return null;
  const spans = bounds.minZ === -4900 ? woods : formal;
  const centre = spans === woods ? new THREE.Vector3(1745, -30, -4180) : new THREE.Vector3(1630, -30, -3950);
  let mesh: THREE.Mesh | null = null;
  let curtainColors: ReturnType<typeof curtain> = null;
  let glowing = true;
  let attempted = false;
  let formalNight = false;
  const dispose = () => {
    if (mesh) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh = null;
    }
    curtainColors = null;
    glowing = true;
    attempted = false;
  };
  return {
    update(camera: THREE.Camera, night: number) {
      // The bulbs are subpixel beyond this range. A small exit margin avoids rebuilds at the edge.
      const range = attempted ? 420 : 380;
      const near = camera.position.distanceToSquared(centre) < range ** 2;
      const show = spans === formal && night >= .5;
      if (!inSeason || !near) {
        if (attempted) dispose();
        return;
      }
      // Keep the smaller dark glass by day. Only one layout is resident at a time.
      if (attempted && show !== formalNight) dispose();
      if (!attempted) {
        attempted = true;
        formalNight = show;
        curtainColors = curtain(trees, low, spans, ground, formalNight);
        if (!curtainColors) return;
        mesh = new THREE.Mesh(curtainColors.geometry, material);
        mesh.name = spans === woods ? 'Storza Woods light curtains' : 'Formal Garden light curtains';
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      if (curtainColors && glowing !== (night >= .5)) {
        glowing = night >= .5;
        const { color, lit, unlit } = curtainColors;
        color.array = glowing ? lit : unlit;
        color.needsUpdate = true;
      }
    },
    dispose,
  };
}
