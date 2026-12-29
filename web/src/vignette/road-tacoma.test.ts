import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { carStats } from './car-parts';
import { TACOMA, TACOMA_AXLES, roadTacomaGeometry } from './road-tacoma';

const forms = [['High', { near: true }], ['Low', { near: false }], ['City', { near: false, lean: true }]] as const;
const half = TACOMA.length / 2;
const cast = (g: ReturnType<typeof roadTacomaGeometry>) => {
  const mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster();
  return (from: number[], dir: number[]) => { ray.set(new Vector3(...from), new Vector3(...dir)); return ray.intersectObject(mesh)[0]?.point; };
};

describe.each(forms)('Tacoma %s', (name, detail) => {
  const g = roadTacomaGeometry(detail), hit = cast(g);
  it('keeps its size', () => {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(Math.abs(max.z - min.z - TACOMA.length)).toBeLessThan(.12);
    expect(min.y).toBeGreaterThan(-.002);
    // The published height takes in the aerial fin, which only High has.
    expect(max.y).toBeGreaterThan(name === 'High' ? TACOMA.height - .02 : 1.83);
    expect(max.y).toBeLessThan(TACOMA.height + .01);
    let wide = 0;
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) < .9) wide = Math.max(wide, Math.abs(p.getX(i)));
    expect(Math.abs(wide * 2 - TACOMA.width)).toBeLessThan(.05);
    // The published width takes in the flares.
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 1.2) wide = Math.max(wide, Math.abs(p.getX(i)) * (Math.abs(p.getZ(i) - TACOMA_AXLES[0]) < .8 ? 1 : 0));
    expect(wide * 2).toBeLessThan(TACOMA.width + .015);
    console.log(name, 'box', (max.x - min.x).toFixed(3), max.y.toFixed(3), (max.z - min.z).toFixed(3), 'over flares', (wide * 2).toFixed(3));
  });
  it('has a real-depth bed in High, and a shallow one in Low and City to pay for the fenders', () => {
    for (const x of [-.4, 0, .4]) expect(hit([x, 3, -1.6], [0, -1, 0])!.y).toBeCloseTo(name === 'High' ? .800 : .985, 2);
    if (name === 'High') for (const s of [-1, 1]) expect(hit([s * .70, 3, TACOMA_AXLES[0]], [0, -1, 0])!.y).toBeGreaterThan(.93);
  });
  it('stands its fenders out from the doors, under flat-topped openings', () => {
    for (const s of [-1, 1]) {
      const door = Math.abs(hit([s * 4, .75, 0], [-s, 0, 0])!.x);
      for (const axle of TACOMA_AXLES) {
        expect(Math.abs(hit([s * 4, 1.08, axle], [-s, 0, 0])!.x) - door).toBeGreaterThan(.06);
        for (const dz of [-.3, 0, .3]) expect(Math.abs(hit([s * 4, .925, axle + dz], [-s, 0, 0])!.x), `open ${dz}`).toBeLessThan(.90);
      }
    }
  });
  it('closes the tailgate lip towards the bed, so no dashes show over the far rail', () => {
    if (name === 'City') return;
    for (const x of [-.6, 0, .6]) expect(hit([x, 1.381, -1.2], [0, 0, -1])?.z ?? 9, `lip ${x}`).toBeCloseTo(-2.5245, 3);
  });
  it('shows nothing through the body from the sides', () => {
    for (let z = -half + .35; z < half - .35; z += .093) for (const s of [-1, 1])
      expect(Math.abs(hit([s * 4, .95, z], [-s, 0, 0])?.x ?? 0), `side ${z.toFixed(2)}`).toBeGreaterThan(.80);
    // Through the gap between tyre and arch, at the height of the bed floor and above it.
    for (const axle of TACOMA_AXLES) for (const y of [.84, .90, .93]) for (const dz of [-.2, 0, .2]) for (const s of [-1, 1])
      expect(Math.abs(hit([s * 4, y, axle + dz], [-s, 0, 0])?.x ?? 0), `${name} arch ${axle.toFixed(2)} ${y} ${dz}`).toBeGreaterThan(.70);
  });
});

it('keeps the High and Low budgets of the other road cars', () => {
  const [high, low, city] = forms.map(([, d]) => carStats(roadTacomaGeometry(d)));
  console.log('tacoma', { high, low, city });
  // The coordinator allows this truck 422 on City, for its squared fenders (28 Dec 2026).
  expect(city.triangles).toBeLessThanOrEqual(422);
  expect(low.triangles).toBeLessThanOrEqual(700);
  expect(low.bytes).toBeLessThanOrEqual(30_000);
  expect(high.triangles).toBeLessThanOrEqual(4 * low.triangles);
  // The study caps High at the R2's count.
  expect(high.triangles).toBeLessThanOrEqual(2_498);
});
