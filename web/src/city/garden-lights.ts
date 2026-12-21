/** An illustrative winter light curtain between the mapped hardwoods of Storza Woods. */
import * as THREE from 'three';
import { seasonChoice } from '../landscape/season';
import { Builder, compactAttributes } from '../vignette/geom';
import type { World } from '../vignette/world';

function inGardenLightsWindow({ month, day }: { month: number; day: number }) {
  return (month === 11 && day >= 27) || month === 12 || (month === 1 && day <= 10);
}

let inSeason = false;
export function setGardenLightsDate(date: { month: number; day: number }) {
  inSeason = inGardenLightsWindow(date) && (seasonChoice.value === null || seasonChoice.value === 'winter');
}

// Crown centres from the Brookwood South row. The walk pass makes these existing trees deciduous.
const anchors = [[1743.5, -4147.5], [1744.5, -4177.5], [1750.5, -4210.5], [1727.5, -4185.5]];
const centre = new THREE.Vector3(1745, -30, -4180);
const palettes = [
  [0x85d4ff, 0x56aaff, 0x6f83ff, 0xb880ff, 0xfca4ff],
  [0xfca4ff, 0xf188e9, 0xb880ff, 0x808fff, 0xa5e3ff],
  [0xa5e3ff, 0x4eeadf, 0x77f7ba, 0xa5e3ff, 0x808fff],
];

type Tree = World['trees'][number];

function curtain(trees: readonly Tree[], low: boolean) {
  const supports = anchors.map(([x, z]) => trees.find(t => t.x === x && t.z === z));
  const cables = new Builder(), bulbs = new Builder();
  const columns = low ? 9 : 18, rows = low ? 4 : 6;
  for (const [i, palette] of palettes.entries()) {
    const a = supports[i], b = supports[i + 1];
    if (!a || !b) continue;
    const dx = b.x - a.x, dz = b.z - a.z, span = Math.hypot(dx, dz);
    const heightA = a.y + ((a.th ?? 0) + 4.2 * a.s) * .82;
    const heightB = b.y + ((b.th ?? 0) + 4.2 * b.s) * .82;
    const cableHeight = (u: number) => THREE.MathUtils.lerp(heightA, heightB, u) - 9.6 * u * (1 - u);
    const cableEdge = (u: number, offset: number) => [a.x + dx * u, cableHeight(u) + offset, a.z + dz * u];
    for (let section = 0; section < 8; section++) {
      const u = section / 8, next = (section + 1) / 8;
      cables.quad(cableEdge(u, 0), cableEdge(next, 0), cableEdge(next, .045), cableEdge(u, .045), 0x373439);
    }
    for (let col = 0; col < columns; col++) {
      const u = (col + .5) / columns, sag = 4 * u * (1 - u);
      const top = cableHeight(u);
      const drop = (4 + 5 * sag) * (1 + .12 * Math.cos(u * Math.PI * 3 + i));
      for (let row = 0; row < rows; row++) {
        const v = row / (rows - 1);
        const bow = Math.sin(v * Math.PI) * sag * 1.3;
        const x = a.x + dx * u - dz / span * bow;
        const z = a.z + dz * u + dx / span * bow;
        const y = top - v * drop;
        const size = low ? .25 : .20;
        const sx = dx / span * size, sz = dz / span * size;
        const tint = palette[Math.min(4, Math.floor(5 * ((u + v * .3) % 1)))];
        // A small upward-facing tilt keeps the same bulb visible from the City orbit and the walk.
        bulbs.tri([x - sx, y - size, z - sz], [x + sx, y - size, z + sz],
          [x - dz / span * size, y + size, z + dx / span * size], tint);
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
export function gardenLights(group: THREE.Group, trees: readonly Tree[], material: THREE.Material, low: boolean) {
  let mesh: THREE.Mesh | null = null;
  let curtainColors: ReturnType<typeof curtain> = null;
  let glowing = true;
  let attempted = false;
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
      if (!inSeason || !near) {
        if (attempted) dispose();
      } else if (!attempted) {
        attempted = true;
        curtainColors = curtain(trees, low);
        if (!curtainColors) return;
        mesh = new THREE.Mesh(curtainColors.geometry, material);
        mesh.name = 'Storza Woods light curtains';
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
