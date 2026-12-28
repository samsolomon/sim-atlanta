import { describe, expect, it } from 'vitest';
import { DoubleSide, Raycaster, Triangle, Vector3, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';
import { WORK_VAN, roadWorkVanGeometry } from './road-work-van';
import { BOX_TRUCK, STEP_VAN, roadBoxTruckGeometry, roadStepVanGeometry } from './road-trucks';

// Low ceilings: 700 triangles and 30 KB for a car or van, 900 and 36 KB for a truck. sideY is a
// height the body side covers.
const car = { low: 700, size30: 30_000, sideY: .8 };
const truck = { low: 900, size30: 36_000, sideY: 1.8 };
const models = [
  { name: 'work van', build: roadWorkVanGeometry, size: WORK_VAN, ...car },
  { name: 'box truck', build: roadBoxTruckGeometry, size: BOX_TRUCK, ...truck },
  { name: 'step van', build: roadStepVanGeometry, size: STEP_VAN, ...truck },
];
const triangles = (g: BufferGeometry) => g.index!.count / 3;
const bytes = (g: BufferGeometry) => Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0) + g.index!.array.byteLength;

describe.each(models)('$name', ({ name, build, size, low: ceiling, size30, sideY }) => {
  it('stays inside the Low and High budgets, packed', () => {
    const low = build({ near: false }), high = build();
    console.log(name, 'Low', triangles(low), bytes(low), 'High', triangles(high), bytes(high));
    expect(triangles(low)).toBeLessThanOrEqual(ceiling);
    expect(bytes(low)).toBeLessThanOrEqual(size30);
    expect(triangles(high)).toBeLessThanOrEqual(4 * triangles(low));
    for (const g of [low, high]) {
      expect(g.groups).toHaveLength(0);
      expect(g.getAttribute('color').array).toBeInstanceOf(Uint8Array);
      expect(g.getAttribute('normal').array).toBeInstanceOf(Int8Array);
      g.dispose();
    }
  });
  it('matches its length, width over the body and height, and sits on the ground', () => {
    for (const near of [false, true]) {
      const g = build({ near });
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.min.y).toBeGreaterThan(-.001);
      expect(b.min.y).toBeLessThan(.03);
      expect(b.max.z - b.min.z).toBeCloseTo(size.length, 1);
      expect(b.max.y).toBeGreaterThan(size.height - .02);
      expect(b.max.y).toBeLessThan(size.height + .08);
      expect(b.max.x).toBeGreaterThan(size.width / 2);
      expect(b.max.x).toBeLessThan(size.width / 2 + .22); // mirrors
      g.dispose();
    }
  });
  it('has no opening in the roofline, hood or deck along the centre', () => {
    for (const near of [false, true]) {
      const mesh = new Mesh(build({ near }), new MeshBasicMaterial());
      const ray = new Raycaster();
      // From above, just off the centre line, every station along the body must be covered at
      // the hood or higher, not just the dark box inside. Trucks have open frame between cab and box, so cars only.
      if (ceiling === car.low) for (let z = -size.length / 2 + .3; z < size.length / 2 - .3; z += .02) {
        ray.set(new Vector3(.21, 5, z), new Vector3(0, -1, 0));
        const hit = ray.intersectObject(mesh)[0];
        expect(hit?.point.y ?? 0, `near ${near}, z ${z.toFixed(2)}`).toBeGreaterThan(.84);
      }
      mesh.geometry.dispose();
    }
  });
  it.runIf(name === 'work van')('has no slot under the windscreen seen from ahead', () => {
    for (const near of [false, true]) {
      const mesh = new Mesh(build({ near }), new MeshBasicMaterial({ side: DoubleSide }));
      const ray = new Raycaster();
      // Between the hood and the foot of the glass a ray must stop at the cowl, not run into the cabin.
      for (let y = 1.2; y < 1.36; y += .01) {
        ray.set(new Vector3(.2, y, 8), new Vector3(0, 0, -1));
        expect(ray.intersectObject(mesh)[0]?.point.z ?? -9, `near ${near}, y ${y.toFixed(2)}`).toBeGreaterThan(2);
      }
      mesh.geometry.dispose();
    }
  });
  it.runIf(name !== 'step van')('lays whole headlamps on the nose', () => {
    for (const near of [false, true]) {
      const g = build({ near });
      const position = g.getAttribute('position'), kind = g.getAttribute('aKind'), index = g.index!;
      const point = (i: number) => new Vector3().fromBufferAttribute(position, i);
      const body: Triangle[] = [];
      for (let i = 0; i < index.count; i += 3)
        if (kind.getX(index.getX(i)) !== 1) body.push(new Triangle(point(index.getX(i)), point(index.getX(i + 1)), point(index.getX(i + 2))));
      const at = new Vector3();
      let lamps = 0;
      for (let i = 0; i < position.count; i++) {
        if (kind.getX(i) !== 1) continue;
        const p = point(i);
        lamps++;
        const gap = Math.min(...body.map(t => t.closestPointToPoint(p, at).distanceTo(p)));
        expect(gap, `near ${near}, lamp at ${p.toArray().map(v => v.toFixed(2))}`).toBeLessThan(.04);
      }
      expect(lamps).toBeGreaterThan(0);
      // And nothing covers them: a ray from ahead lands on each lamp.
      const mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster();
      // The truck's nose has a ridge at 1.02 m, so sample its lamps above, on and below it.
      const [xs, ys] = name === 'work van' ? [[.6, .75], [.855]] : [[.6, .72, .84], [.93, 1, 1.02, 1.04, 1.12, 1.22]];
      for (const x of xs.flatMap(x => [-x, x])) for (const y of ys) {
        ray.set(new Vector3(x, y, 8), new Vector3(0, 0, -1));
        expect(kind.getX(ray.intersectObject(mesh)[0].face!.a), `near ${near}, x ${x}, y ${y}`).toBe(1);
      }
      g.dispose();
    }
  });
  it.runIf(name === 'step van')('puts its front wheel arches against the body', () => {
    const axle = STEP_VAN.length / 2 - 1.12;
    for (const near of [false, true]) {
      const g = build({ near });
      const position = g.getAttribute('position'), index = g.index!;
      const point = (i: number) => new Vector3().fromBufferAttribute(position, i);
      // The arch is a flat half-disc just outboard of the body side; all else is what it can rest on.
      const onArch = (p: Vector3) => Math.abs(Math.abs(p.x) - 1.222) < .0005 && Math.abs(p.z - axle) < .51 && p.y < 1.23;
      const rest: Triangle[] = [], arch: Vector3[] = [];
      for (let i = 0; i < index.count; i += 3) {
        const corners = [0, 1, 2].map(k => point(index.getX(i + k)));
        if (corners.every(onArch)) arch.push(...corners);
        else rest.push(new Triangle(...corners as [Vector3, Vector3, Vector3]));
      }
      expect(arch.length).toBeGreaterThan(0);
      const at = new Vector3();
      for (const p of arch) expect(Math.min(...rest.map(t => t.closestPointToPoint(p, at).distanceTo(p))),
        `near ${near}, arch at ${p.toArray().map(v => v.toFixed(2))}`).toBeLessThan(.02);
      g.dispose();
    }
  });
  it.runIf(name === 'box truck')('carries its tow mirrors on arms that reach into the cab', () => {
    for (const near of [false, true]) {
      const g = build({ near });
      const position = g.getAttribute('position');
      const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
      const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster();
      for (const s of [-1, 1]) {
        const head = points.filter(p => p.x * s > 1.3 && p.y > 1.5 && p.y < 2.1);
        const z = head.reduce((sum, p) => sum + p.z, 0) / head.length;
        for (const y of near ? [1.62, 1.98] : [1.98]) {
          const arm = points.filter(p => p.x * s > .8 && Math.abs(p.y - y) < .025 && Math.abs(p.z - z) < .07);
          const end = Math.min(...arm.map(p => Math.abs(p.x)));
          // From the arm's inner end, the cab glass or roof must be overhead: the end is inside the cab.
          ray.set(new Vector3(s * (end + .001), y + .021, z), new Vector3(0, 1, 0));
          expect(ray.intersectObject(mesh).some(hit => hit.point.y > y + .03), `near ${near}, side ${s}, arm at ${y}`).toBe(true);
        }
      }
      g.dispose();
    }
  });
  it.runIf(name === 'box truck')('keeps the door lines, posts and rails on the box in both forms', () => {
    const rear = -BOX_TRUCK.length / 2;
    for (const near of [false, true]) {
      const g = build({ near }), mesh = new Mesh(g, new MeshBasicMaterial()), ray = new Raycaster();
      const colour = g.getAttribute('color');
      const seen = (from: Vector3, dir: Vector3) => {
        ray.set(from, dir);
        const i = ray.intersectObject(mesh)[0].face!.a;
        return [colour.getX(i), colour.getY(i), colour.getZ(i)].join();
      };
      const side = (y: number, z: number) => seen(new Vector3(5, y, z), new Vector3(-1, 0, 0));
      const back = (x: number, y: number) => seen(new Vector3(x, y, -8), new Vector3(0, 0, 1));
      // A plain patch of each face, then the rails, the posts and a door line beside it.
      const wall = side(2.4, rear + .8), door = back(.5, 2.0);
      for (const at of [side(3.13, rear + .8), side(1.03, rear + .8), side(2.4, rear + .08)]) expect(at, `near ${near}`).not.toBe(wall);
      for (const at of [back(.5, 2.16), back(1.14, 2.0)]) expect(at, `near ${near}`).not.toBe(door);
      g.dispose();
    }
  });
  // vehicleMaterial brightens kind 2 alone under braking, so no marker or identification lamp may be that kind.
  it.runIf(name === 'box truck')('brightens only the stop lamps under braking', () => {
    for (const near of [false, true]) {
      const g = build({ near }), position = g.getAttribute('position'), kind = g.getAttribute('aKind');
      let stop = 0, marker = 0;
      for (let i = 0; i < kind.count; i++) {
        if (kind.getX(i) === 2) { stop++; expect(position.getY(i), `near ${near}`).toBeLessThan(1); }
        if (kind.getX(i) === 5 && position.getY(i) > 2.9) marker++;
      }
      expect(stop).toBeGreaterThan(0);
      if (near) expect(marker).toBeGreaterThan(0);
      g.dispose();
    }
  });
  it.runIf(name === 'step van')('runs its mirror arms well into the body', () => {
    const nose = STEP_VAN.length / 2 - 1.30; // the walk-in body's front face, 1.215 m each side
    for (const near of [false, true]) {
      const g = build({ near });
      const position = g.getAttribute('position');
      const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
      for (const s of [-1, 1]) for (const y of near ? [2.42, 2.0] : [2.42]) {
        const arm = points.filter(p => p.x * s > 1.1 && Math.abs(p.y - y) < .025 && p.z > nose - .08 && p.z < nose + .3);
        const at = `near ${near}, side ${s}, arm at ${y}`;
        expect(Math.min(...arm.map(p => Math.abs(p.x))), at).toBeLessThan(1.19);
        expect(Math.min(...arm.map(p => p.z)), at).toBeLessThan(nose - .02);
      }
      g.dispose();
    }
  });
  it('faces outwards from every side and from above', () => {
    const g = build();
    const mesh = new Mesh(g, new MeshBasicMaterial());
    const ray = new Raycaster();
    // Front faces only: a flipped panel lets the ray through to nothing or to the far side.
    // Each ray must stop on the near side, within half a metre of the outer box.
    const z = size.length * .1;
    for (const [from, dir, reach] of [
      [[5, sideY, z], [-1, 0, 0], 5 - size.width / 2], [[-5, sideY, -z], [1, 0, 0], 5 - size.width / 2],
      [[.2, .7, 8], [0, 0, -1], 8 - size.length / 2], [[-.2, .8, -8], [0, 0, 1], 8 - size.length / 2],
      [[.1, 5, -z], [0, -1, 0], 5 - size.height], [[.1, 5, size.length * .37], [0, -1, 0], 4.2],
    ] as [number[], number[], number][]) {
      ray.set(new Vector3().fromArray(from), new Vector3().fromArray(dir));
      const hit = ray.intersectObject(mesh)[0];
      expect(hit).toBeDefined();
      expect(hit.distance).toBeLessThan(reach + .5);
    }
    g.dispose();
  }, 30_000);
});

