import { BufferAttribute, BufferGeometry, Color, DoubleSide, Float16BufferAttribute, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { drawBranchStation } from './buckhead-station-adapter';
import { planting, type SiteId } from './buckhead-stations';
import { batchNormals, collect } from './station-kit';
import { stationLawn, stationSwap } from './station-swap';
import { cost, type Selection, type Tier } from './selection';

export const stationIds = ['buckhead', 'lenox'] as const satisfies readonly SiteId[];

const platformPaint = new Set(['#c99a86', '#c9c3b6', '#e4e0d2', '#d7c0ad']);

// A signed gain selects the warm night response in the
// existing lamp stream. At noon both responses return the original paint.
export function writeRailLamp(colour: BufferAttribute, i: number, r: number, g: number, b: number, gain: number, night: number) {
  const warm = gain < 0;
  // Blue glazing needs a stronger red response to read as warm interior light.
  const glass = warm && b > r;
  const light = Math.abs(gain) * night;
  const [red, green, blue] = glass ? warmGlass : warm ? warmPaving : coolLamp;
  colour.setXYZ(i, r * (1 + red * light), g * (1 + green * light), b * (1 + blue * light));
}

const warmGlass = [4.2, 1.22, .32] as const;
const warmPaving = [2.75, 1.58, .28] as const;
const coolLamp = [2.3, 1.55, .72] as const;

/** The far append hook takes these same arrays. Offset every index and lamp
 * vertex by the destination vertex cursor, and keep the appended index run
 * for the swap. Gains are per vertex, including across a pool of light. */
export function stationGeometry(id: SiteId, form: 'near' | 'far', tier: Tier) {
  const source = collect(face => drawBranchStation(face, id, form, tier === 'high'));
  const normals = batchNormals(source.position);
  const tint = new Color();
  const colours = new Float16BufferAttribute(source.position.length, 3);
  const gains = new Float32Array(source.colour.length);
  for (const { first, gain } of source.lamps) {
    for (let k = 0; k < 4; k++) gains[first + k] = typeof gain === 'number' ? gain : gain[k];
  }

  const positions = new Float32Array(source.position.length);
  const normal = new Int8Array(normals.length);
  const indices = new Uint16Array(source.index.length);
  const light: number[] = [];
  const shared = new Map<string, number>();
  const remap = new Uint16Array(source.colour.length);
  let vertices = 0;
  source.colour.forEach((paint, i) => {
    const offset = i * 3;
    const p = source.position.slice(offset, offset + 3).map(Math.fround);
    const n = Array.from(normals.subarray(offset, offset + 3), v => Math.round(127 * v));
    tint.set(paint);
    if (!gains[i] && paint !== planting) {
      const byte = (value: number) => Math.round(value * 255) / 255;
      tint.setRGB(byte(tint.r), byte(tint.g), byte(tint.b));
    }
    // Welding requires the same shading and night response, not just XYZ.
    const key = [...p, ...n, paint, gains[i]].join(',');
    const previous = shared.get(key);
    if (previous !== undefined) {
      remap[i] = previous;
      return;
    }
    remap[i] = vertices;
    shared.set(key, vertices);
    positions.set(p, vertices * 3);
    normal.set(n, vertices * 3);
    colours.setXYZ(vertices, tint.r, tint.g, tint.b);
    if (gains[i]) {
      // City’s blue night grade swallows the softer platform pools and
      // glazed entrances. Preserve their falloff and leave fixture heads alone.
      const gain = gains[i];
      const extra = Math.min(4 * gain, 24) * Math.max(0, 1 - gain / 40);
      const warm = id === 'buckhead' ? platformPaint.has(paint) :
        paint === '#d8d1c2' || paint === '#4a5f69' || paint === '#4b4d4b';
      light.push(vertices, tint.r, tint.g, tint.b, warm ? -(gain + extra) : gain + extra);
    }
    vertices++;
  });
  let count = 0;
  for (let i = 0; i < source.index.length; i += 3) {
    const [a, b, c] = source.index.slice(i, i + 3).map(v => remap[v]);
    if (a === b || b === c || a === c) continue;
    indices.set([a, b, c], count);
    count += 3;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions.slice(0, vertices * 3), 3));
  geometry.setAttribute('normal', new BufferAttribute(normal.slice(0, vertices * 3), 3, true));
  geometry.setAttribute('color', new Float16BufferAttribute(colours.array.slice(0, vertices * 3), 3));
  geometry.setIndex(new BufferAttribute(indices.slice(0, count), 1));
  return { geometry, lamps: Float32Array.from(light) };
}

// The conservative far allowance stays at the agreed quad price. Packed
// indices omit triangles that repeat a corner, but never need those slots.
export const stationFarAllowance = { low: 230, high: 234 };
export const stationNearCosts = {
  low: { buckhead: cost(143848, 1530, 1), lenox: cost(76380, 770, 1) },
  high: { buckhead: cost(293848, 3128, 1), lenox: cost(165812, 1650, 1) },
};

export function stationGeometryCost({ geometry, lamps }: ReturnType<typeof stationGeometry>) {
  const index = geometry.index!;
  const uploaded = index.array.byteLength + Object.values(geometry.attributes).reduce((bytes, a) => bytes + a.array.byteLength, 0);
  return cost(2 * uploaded + lamps.byteLength, index.count / 3, 1);
}

/** Mount one branch station after the far geometry is in its shared buffer.
 * Call after the road/detail update. Readiness is owned by the detail loader.
 * Dispose before disposing that buffer or the shared ledger. */
export function stationMount(id: SiteId, root: Object3D, index: BufferAttribute, first: number, count: number,
    ledger: Selection) {
  const nearCost = stationNearCosts[ledger.tier][id];
  const swap = stationSwap(id, index, first, count);
  const ticket = 'station:' + id;
  let near: { mesh: Mesh<BufferGeometry, MeshLambertMaterial>; update(night: number): void } | undefined;
  function detach() {
    if (!near) return;
    near.mesh.removeFromParent();
    near.mesh.geometry.dispose();
    near.mesh.material.dispose();
    near = undefined;
    ledger.release(ticket);
  }
  return {
    rebind: swap.rebind,
    update(camera: { x: number; y: number; z: number }, ready: boolean, night: number, wet = 0) {
      if (swap.update(camera, ready) === 'far' || !ready) {
        detach();
        return;
      }
      if (!near) {
        if (!ledger.charge(ticket, nearCost)) return;
        try {
          const built = stationGeometry(id, 'near', ledger.tier);
          const measured = stationGeometryCost(built);
          if (measured.bytes > nearCost.bytes || measured.triangles > nearCost.triangles || measured.draws > nearCost.draws) {
            built.geometry.dispose();
            throw Error('Station exceeds reservation: ' + id);
          }
          const mesh = new Mesh(built.geometry, new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
          mesh.name = 'Station ' + id;
          mesh.receiveShadow = true;
          mesh.raycast = () => {};
          const colour = built.geometry.getAttribute('color') as BufferAttribute;
          const lawn = stationLawn(colour);
          let previous = 0;
          near = { mesh, update(value) {
            const level = Math.round(value * 64) / 64;
            if (level !== previous) {
              previous = level;
              const { lamps } = built;
              for (let i = 0; i < lamps.length; i += 5) {
                writeRailLamp(colour, lamps[i], lamps[i + 1], lamps[i + 2], lamps[i + 3], lamps[i + 4], level);
              }
              colour.clearUpdateRanges();
              colour.addUpdateRange(0, colour.array.length);
              colour.needsUpdate = true;
            }
            lawn();
          } };
          root.add(mesh);
        } catch (error) {
          if (near) detach();
          else ledger.release(ticket);
          throw error;
        }
      }
      near.mesh.material.color.setScalar(1 - .3 * wet);
      near.update(night);
      swap.commit();
    },
    dispose() {
      swap.restore();
      detach();
    },
  };
}
