import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { PAINT, carKit, carStats, farCarGeometry, packCar, strip } from './car-parts';
import { COMPACT_SUV, COMPACT_SUV_PAINTS, roadCompactSuvGeometry } from './road-compact-suv';
import { MIDSIZE_PICKUP, MIDSIZE_PICKUP_PAINTS, roadMidsizePickupGeometry } from './road-midsize-pickup';
import { COMPACT_CROSSOVER, COMPACT_CROSSOVER_PAINTS, roadCompactCrossoverGeometry } from './road-compact-crossover';
import { THREE_ROW_SUV, THREE_ROW_SUV_PAINTS, roadThreeRowSuvGeometry } from './road-three-row-suv';
import { ELECTRIC_HATCH, ELECTRIC_HATCH_PAINTS, roadElectricHatchGeometry } from './road-electric-hatch';
import { ELECTRIC_SUV, ELECTRIC_SUV_PAINTS, roadElectricSuvGeometry } from './road-electric-suv';
import { MIDSIZE_SEDAN, MIDSIZE_SEDAN_PAINTS, roadMidsizeSedanGeometry } from './road-midsize-sedan';
import { MINIVAN, MINIVAN_PAINTS, roadMinivanGeometry } from './road-minivan';
import { FULL_SIZE_SUV, FULL_SIZE_SUV_PAINTS, roadFullSizeSuvGeometry } from './road-full-size-suv';
import { OFFROAD_SUV, OFFROAD_SUV_PAINTS, roadOffroadSuvGeometry } from './road-offroad-suv';
import { ELECTRIC_CROSSHATCH, ELECTRIC_CROSSHATCH_PAINTS, roadElectricCrosshatchGeometry } from './road-electric-crosshatch';
import { HATCHBACK, HATCHBACK_PAINTS, roadHatchbackGeometry } from './road-hatchback';
import { TACOMA, TACOMA_PAINTS, roadTacomaGeometry } from './road-tacoma';

const cars = [
  // Its real-depth bed lies below the front tub's top, so behind the cab the floor is the limit.
  // The coordinator allows this truck 422 on City, for its squared fenders (28 Dec 2026).
  { name: 'Tacoma', build: roadTacomaGeometry, size: TACOMA, paints: TACOMA_PAINTS, fewest: 3, tub: .98, under: (z: number) => z > -.985 ? .98 : .797, roof: 1.87, cityMost: 422 },
  { name: 'compact SUV', build: roadCompactSuvGeometry, size: COMPACT_SUV, paints: COMPACT_SUV_PAINTS, tub: 0.836 },
  { name: 'midsize pickup', build: roadMidsizePickupGeometry, size: MIDSIZE_PICKUP, paints: MIDSIZE_PICKUP_PAINTS, tub: 0.95 },
  { name: 'compact crossover', build: roadCompactCrossoverGeometry, size: COMPACT_CROSSOVER, paints: COMPACT_CROSSOVER_PAINTS, tub: 0.84 },
  { name: 'three-row SUV', build: roadThreeRowSuvGeometry, size: THREE_ROW_SUV, paints: THREE_ROW_SUV_PAINTS, tub: 0.867 },
  { name: 'electric hatch', build: roadElectricHatchGeometry, size: ELECTRIC_HATCH, paints: ELECTRIC_HATCH_PAINTS, tub: 0.849, detailed: 1 },
  // All eight of Rivian's colours, and the red asked for.
  { name: 'electric SUV', build: roadElectricSuvGeometry, size: ELECTRIC_SUV, paints: ELECTRIC_SUV_PAINTS, tub: 0.85, detailed: 1, colours: 9 },
  { name: 'hatchback', build: roadHatchbackGeometry, size: HATCHBACK, paints: HATCHBACK_PAINTS, tub: 0.73 },
  // Its Low form is much lighter than the others', so four times Low would leave High a poor car.
  { name: 'midsize sedan', build: roadMidsizeSedanGeometry, size: MIDSIZE_SEDAN, paints: MIDSIZE_SEDAN_PAINTS, tub: 0.80, most: 2300, detailed: 2 },
  { name: 'minivan', build: roadMinivanGeometry, size: MINIVAN, paints: MINIVAN_PAINTS, tub: 0.81, roof: 1.730 },
  { name: 'full-size SUV', build: roadFullSizeSuvGeometry, size: FULL_SIZE_SUV, paints: FULL_SIZE_SUV_PAINTS, tub: 0.93 },
  { name: 'off-road SUV', build: roadOffroadSuvGeometry, size: OFFROAD_SUV, paints: OFFROAD_SUV_PAINTS, tub: 1.05, chassis: .59, body: 1.65, hood: 1.92 },
  { name: 'electric crosshatch', build: roadElectricCrosshatchGeometry, size: ELECTRIC_CROSSHATCH, paints: ELECTRIC_CROSSHATCH_PAINTS, tub: 0.81 },
];

describe.each(cars.map(car => ({ roof: car.size.height, chassis: car.size.width / 2 - .24, body: car.size.width, hood: car.size.length / 2 - .36, detailed: 0, most: 0, colours: 8, fewest: 5, under: (_: number) => car.tub, ...car })))('$name', ({ build, size, paints, tub, under, roof, chassis, body, hood, detailed, most, colours, fewest }) => {
  const low = build({ near: false }), high = build();
  it('keeps its Low and High budgets', () => {
    const l = carStats(low), h = carStats(high);
    expect(l.triangles).toBeLessThanOrEqual(700);
    expect(l.bytes).toBeLessThanOrEqual(30_000);
    expect(h.triangles).toBeLessThanOrEqual(most || 4 * l.triangles);
    expect(h.triangles).toBeGreaterThan(l.triangles);
  });
  it('packs one mesh with the attributes the shared vehicle material reads', () => {
    for (const g of [low, high]) {
      expect(g.groups).toHaveLength(0);
      expect(Object.keys(g.attributes).sort()).toEqual(['aKind', 'color', 'normal', 'position']);
      expect(g.getAttribute('color').array).toBeInstanceOf(Uint8Array);
      expect(g.getAttribute('normal').array).toBeInstanceOf(Int8Array);
      expect(g.getAttribute('aKind').array).toBeInstanceOf(Uint8Array);
      const kinds = new Set(g.getAttribute('aKind').array);
      for (const kind of [0, 1, 2, 3, 4]) expect(kinds).toContain(kind);
      expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
    }
  });
  it('matches the published size and stands on the ground', () => {
    for (const g of [low, high]) {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(min.y).toBeGreaterThan(-.002);
      expect(min.y).toBeLessThan(.03);
      expect(Math.abs(max.z - min.z - size.length)).toBeLessThan(.06);
      expect(Math.abs(max.z + min.z)).toBeLessThan(.05);
      // The minivan's published height takes in its roof fin, which Low leaves out.
      expect(max.y).toBeGreaterThan((g === low ? roof : size.height) - .03);
      expect(max.y).toBeLessThan(size.height + .08);
      // The body's own half width, clear of the mirrors.
      const p = g.getAttribute('position');
      let wide = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < .9) wide = Math.max(wide, Math.abs(p.getX(i)));
      expect(Math.abs(wide * 2 - size.width)).toBeLessThan(.05);
      expect(max.x).toBeCloseTo(-min.x, 3);
    }
  });
  it('has no hole in its shell from the sides, ends or above', () => {
    for (const g of [low, high]) {
      const mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster(), half = size.length / 2;
      const hit = (from: number[], dir: number[]) => { ray.set(new Vector3(...from), new Vector3(...dir)); return ray.intersectObject(mesh)[0]?.point; };
      // The off-roader's wings stand clear of its body, so its dark chassis shows through the arches.
      for (let z = -half + .35; z < half - .35; z += .137) for (const s of [-1, 1]) {
        expect(Math.abs(hit([s * 4, .60, z], [-s, 0, 0])?.x ?? 0), `side ${z}`).toBeGreaterThan(chassis - .001);
        expect(hit([s * .31, 5, z], [0, -1, 0])?.y ?? 0, `top ${z}`).toBeGreaterThan(.6);
      }
      // A gap at a seam shows the dark tub inside. Slice the car across, and look down every 2 mm:
      // nothing seen between two higher panels may be as low as the tub's top.
      const p = g.getAttribute('position'), ix = g.index!.array;
      for (let z = -half + .36; z < hood; z += .021) {
        const top = new Float32Array(500).fill(-1);
        for (let f = 0; f < ix.length; f += 3) {
          // The mirrors stand clear of the body, with air between.
          if ([0, 1, 2].every(k => p.getX(ix[f + k]) > body / 2 - .06)) continue;
          const cut: number[][] = [];
          for (let k = 0; k < 3; k++) {
            const [i, j] = [ix[f + k], ix[f + (k + 1) % 3]], [a, b] = [p.getZ(i) - z, p.getZ(j) - z];
            if ((a > 0) !== (b > 0)) { const t = a / (a - b); cut.push([p.getX(i) + (p.getX(j) - p.getX(i)) * t, p.getY(i) + (p.getY(j) - p.getY(i)) * t]); }
          }
          if (cut.length < 2) continue;
          const [l, r] = cut.sort((m, n) => m[0] - n[0]);
          for (let n = Math.max(0, Math.ceil(l[0] / .002)); n <= Math.min(499, Math.floor(r[0] / .002)); n++)
            top[n] = Math.max(top[n], l[1] + (r[1] - l[1]) * (n * .002 - l[0]) / Math.max(1e-9, r[0] - l[0]));
        }
        // At the rounded corners the lamps wrap round and stand a little proud, so only the middle counts.
        let outer = Math.abs(z) > half - .6 ? 300 : 499;
        while (outer && (outer * .002 > body / 2 - .06 || top[outer] < under(z) + .03)) outer--;
        for (let n = 0; n < outer; n++) expect(top[n], `seam ${n * .002} ${z}`).toBeGreaterThan(under(z) + .002);
      }
      for (let x = -.6; x <= .6; x += .11) for (const e of [-1, 1])
        expect(e * (hit([x, .7, e * 6], [0, 0, -e])?.z ?? 0), `end ${x}`).toBeGreaterThan(half - .35);
    }
  });
  it('leaves High alone when the City form is asked for', () => {
    expect(carStats(build({ near: true, lean: true }))).toEqual(carStats(high));
  });
  it('keeps its lenses clear of the body', () => {
    for (const [name, g] of [['high', high], ['low', low], ['city', build({ near: false, lean: true })]] as const) {
      const mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster(), p = g.getAttribute('position'), n = g.getAttribute('normal'), kind = g.getAttribute('aKind'), ix = g.index!.array;
      for (const [lens, dir] of [[1, 1], [2, -1]]) {
        let seen = 0, hidden = 0;
        for (let f = 0; f < ix.length; f += 3) {
          if (kind.getX(ix[f]) !== lens || n.getZ(ix[f]) * dir < .1) continue;
          const [x, y] = [0, 1].map(k => [0, 1, 2].reduce((sum, v) => sum + p.getComponent(ix[f + v], k) / 3, 0));
          ray.set(new Vector3(x, y, dir * 6), new Vector3(0, 0, -dir));
          // A High lens may carry a small detail of its own. Low and City lenses don't, so nothing
          // may cover them, except two dark details: the electric hatch's and electric SUV's lamps are lit rings round a dark
          // lens, and the sedan's tail lamps have a dark cut between their blades. Never paint.
          const first = ray.intersectObject(mesh)[0];
          const over = kind.getX(first.face!.a);
          if (over === 0 || name !== 'high' && !(detailed === lens && over === 4) && over !== lens) hidden++;
          else if (over === lens) seen++;
        }
        expect.soft(hidden, `${name} ${lens === 1 ? 'headlamp' : 'tail lamp'} faces covered`).toBe(0);
        expect(seen).toBeGreaterThan(0);
      }
    }
  });
  it('offers five to eight paints, or the full list from its maker, tinting paint only', () => {
    expect(Object.keys(paints).length).toBeGreaterThanOrEqual(fewest);
    expect(Object.keys(paints).length).toBeLessThanOrEqual(colours);
    const c = high.getAttribute('color'), kind = high.getAttribute('aKind');
    // Paint is neutral in the mesh, so the instance colour alone decides the hue.
    for (let i = 0; i < c.count; i++) if (kind.getX(i) === 0) { expect(c.getX(i)).toBe(c.getY(i)); expect(c.getY(i)).toBe(c.getZ(i)); }
  });
});

it.each([...cars.map(c => ({ name: c.name, g: c.build({ near: false, lean: true }), size: c.size, most: 'cityMost' in c ? c.cityMost! : 390 })),
  { name: 'sedan for Low', g: roadMidsizeSedanGeometry({ near: false }), size: MIDSIZE_SEDAN, most: 450 }])('$name: keeps its traffic budget and size', ({ g, size, most }) => {
  // The boxy SUV these replace is 392 triangles.
  expect(carStats(g).triangles).toBeLessThanOrEqual(most);
  expect(carStats(g).bytes).toBeLessThan(18_000);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  expect(Math.abs(max.z - min.z - size.length)).toBeLessThan(.12);
  expect(min.y).toBeGreaterThan(-.002);
  expect(min.y).toBeLessThan(.03);
  expect(max.y).toBeGreaterThan(size.height - .08);
  for (const kind of [0, 1, 2, 3, 4]) expect(new Set(g.getAttribute('aKind').array)).toContain(kind);
});

it('closes the off-roader where its roof meets the windscreen', () => {
  // The roof overhangs the top of the glass by a centimetre, finer than the shell test's 21 mm slices.
  for (const detail of [{}, { near: false }, { near: false, lean: true }]) {
    const mesh = new Mesh(roadOffroadSuvGeometry(detail), new MeshBasicMaterial()), ray = new Raycaster();
    for (let z = .460; z < .500; z += .001) for (const x of [-.6, -.3, 0, .3, .6]) {
      ray.set(new Vector3(x, 5, z), new Vector3(0, -1, 0));
      expect(ray.intersectObject(mesh)[0]?.point.y ?? 0, `${x} ${z.toFixed(3)}`).toBeGreaterThan(1.74);
    }
  }
});

it('shares one 12-triangle far box', () => {
  const { triangles, bytes } = carStats(farCarGeometry());
  expect(triangles).toBe(12);
  expect(bytes).toBeLessThan(600);
});

it('cuts a band finely enough to stay on a curved surface', () => {
  const kit = carKit(true), curved = Object.assign((u: number, v: number, lift: number) => [Math.sin(u) * (1 + lift), v, Math.cos(u) * (1 + lift)], { curved: true });
  strip(kit, curved, [[-1.2, 1], [1.2, 1]], [[-1.2, 0], [1.2, 0]], PAINT, 1, [0, .5, 0]);
  expect(kit.faces.length).toBeGreaterThan(6);
  for (const { points } of kit.faces) {
    const mid = [0, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    expect(Math.hypot(...mid)).toBeGreaterThan(.99);
  }
  packCar(kit).dispose();
});

it("lays the pickup's bed rails and tailgate cap side by side, never one over the other", () => {
  for (const detail of [{ near: true }, { near: false }, { near: false, lean: true }]) {
    const g = roadMidsizePickupGeometry(detail), mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster();
    const over: string[] = [], proud: string[] = []; let capped = 0;
    for (const s of [-1, 1]) for (let x = .7003; x < .93; x += .0071) for (let z = -2.6993; z < -2.4; z += .0067) {
      ray.set(new Vector3(s * x, 3, z), new Vector3(0, -1, 0));
      const hits = ray.intersectObject(mesh);
      if (!hits.length || hits[0].point.y < 1.33) continue;
      capped++;
      if (hits[1] && hits[0].point.y - hits[1].point.y < .0005) over.push(`${x.toFixed(3)} ${z.toFixed(3)}`);
      // Nothing at the rail's height may hang out past the rounded corner of the body below it.
      ray.set(new Vector3(s * x, 1.355, -6), new Vector3(0, 0, 1));
      if (!((ray.intersectObject(mesh)[0]?.point.z ?? 0) < z + .012)) proud.push(`${x.toFixed(3)} ${z.toFixed(3)}`);
    }
    expect(capped).toBeGreaterThan(500);
    expect.soft(over, `overlap ${JSON.stringify(detail)}`).toEqual([]);
    expect.soft(proud, `overhang ${JSON.stringify(detail)}`).toEqual([]);
  }
});

it('sets the City pickup’s tail lamps on its rear corners, not in the air beside them', () => {
  const g = roadMidsizePickupGeometry({ near: false, lean: true }), mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster();
  const kind = g.getAttribute('aKind'), at = g.getAttribute('position');
  let lamps = 0;
  for (let i = 0; i < kind.count; i++) if (kind.getX(i) === 2) {
    lamps++;
    // From just behind the lamp, straight on: the body must be right under it.
    ray.set(new Vector3(at.getX(i) * .999, at.getY(i), at.getZ(i) + .004), new Vector3(0, 0, 1));
    expect(ray.intersectObject(mesh)[0]?.distance ?? 9, `lamp ${i}`).toBeLessThan(.08);
  }
  expect(lamps).toBeGreaterThan(4);
});

it('closes the pickup’s far wheels in the Low forms, as seen from City’s lowest camera', () => {
  for (const detail of [{ near: false }, { near: false, lean: true }]) {
    const mesh = new Mesh(roadMidsizePickupGeometry(detail), new MeshBasicMaterial()), ray = new Raycaster();
    // From the other side at 18 degrees, under the body, to the inner face of the far wheel.
    for (const z of [MIDSIZE_PICKUP.length / 2 - .940, MIDSIZE_PICKUP.length / 2 - .940 - MIDSIZE_PICKUP.wheelbase]) {
      ray.set(new Vector3(0, .20, z), new Vector3(1, 0, 0));
      expect(ray.intersectObject(mesh)[0]?.point.x ?? 9, JSON.stringify(detail)).toBeLessThan(.75);
    }
  }
});

it('leaves no gap between the pickup’s bed rails and the tail panel at the corners', () => {
  const mesh = new Mesh(roadMidsizePickupGeometry({ near: true }), new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster();
  for (let x = .815; x < .86; x += .0005) {
    // Straight ahead at the rail, then straight down a tenth of a millimetre inside that edge.
    ray.set(new Vector3(x, 1.350, -6), new Vector3(0, 0, 1));
    const panel = ray.intersectObject(mesh)[0].point.z;
    ray.set(new Vector3(x, 3, panel + .0016), new Vector3(0, -1, 0));
    expect(ray.intersectObject(mesh)[0]?.point.y ?? 0, x.toFixed(4)).toBeGreaterThan(1.3);
  }
});
