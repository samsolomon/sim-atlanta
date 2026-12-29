/**
 * Reads a light body's outline off a road model's Low form, and checks the result against that model.
 * Runs in `pnpm data:cars` and the tests only, never in City. A car that fails keeps its road body.
 */
import { Color, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { GLASS, TYRE } from '../vignette/car-parts';
import type { RoadCar } from '../vignette/road-catalogue';
import { lightGeometry, type Outline } from './parked-forms';

const round = (n: number) => Math.round(n * 1000) / 1000;
export const lowBody = (car: RoadCar) => car.build({ near: false, lean: true });

/** What a ray meets first: where, which kind of surface (vehicles.ts) and its colour. */
function probe(g: BufferGeometry) {
  const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster(), kind = g.getAttribute('aKind'), c = g.getAttribute('color');
  return (from: number[], dir: number[]) => {
    ray.set(new Vector3(...from), new Vector3(...dir));
    const hit = ray.intersectObject(mesh)[0];
    return hit && { point: hit.point, kind: kind.getX(hit.face!.a), colour: '#' + new Color(c.getX(hit.face!.a), c.getY(hit.face!.a), c.getZ(hit.face!.a)).getHexString() };
  };
}
const steps = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.floor((to - from) / step) + 1) }, (_, i) => from + i * step);

export function measure(g: BufferGeometry): Outline {
  const see = probe(g), p = g.getAttribute('position'), kind = g.getAttribute('aKind'), c = g.getAttribute('color'), tyre = new Color(TYRE);
  const corners = Array.from({ length: p.count }, (_, i) => ({ x: Math.abs(p.getX(i)), y: p.getY(i), z: p.getZ(i), kind: kind.getX(i),
    tyre: Math.hypot(c.getX(i) - tyre.r, c.getY(i) - tyre.g, c.getZ(i) - tyre.b) < .004 }));
  const span = (list: typeof corners, key: 'x' | 'y' | 'z') => [Math.min(...list.map(q => q[key])), Math.max(...list.map(q => q[key]))] as const;
  const [back, nose] = span(corners, 'z'), half = (nose - back) / 2;
  const above = (z: number, x = .02) => see([x, 6, z], [0, -1, 0]);
  const beside = (z: number, y: number) => see([4, y, z], [-1, 0, 0])?.point.x ?? 0;
  /** Widest point of the body here, under the mirrors and the glass. */
  const wide = (z: number) => Math.max(...steps(.45, .95, .05).map(y => beside(z, y)));

  const wheels = [-1, 1].map(s => {
    const [a, b] = span(corners.filter(q => q.tyre && q.y < .05 && Math.sign(q.z) === s), 'z'), z = (a + b) / 2;
    const [low, high] = span(corners.filter(q => q.tyre && q.x > .5 && Math.abs(q.z - z) < .45), 'y');
    return { z, r: (high - low) / 2 };
  });
  const [rear, front] = wheels.map(w => w.z), r = wheels[1].r, middle = (rear + front) / 2;
  // Fenders stand out past the doors on a truck. The one side a light body has goes between.
  const width = Math.min(Math.max(...steps(back + .4, nose - .4, .1).map(wide)), wide(.1) + .05);

  const line = steps(back + .02, nose - .02, .02).flatMap(z => { const hit = above(z); return hit ? [{ z, y: hit.point.y, kind: hit.kind }] : []; });
  const height = (z: number) => above(z)?.point.y ?? line.reduce((a, q) => Math.abs(q.z - z) < Math.abs(a.z - z) ? q : a).y;
  const roof = Math.max(...line.map(q => q.y)), top = line.filter(q => q.y > roof - .075), crown = (top[0].z + top[top.length - 1].z) / 2;
  /** The bottom of the side glass, or the top of the side where there is none. */
  const belt = (z: number) => steps(.7, roof, .02).find(y => { const hit = see([4, y, z], [-1, 0, 0]); return !hit || hit.kind === 3 || hit.point.x < width * .8; }) ?? roof;
  // Out from the roof to the foot of each glass: where the outline stops falling steeply.
  const foot = (way: 1 | -1) => {
    const run = line.filter(q => way * (q.z - crown) > 0).sort((a, b) => way * (a.z - b.z));
    const glass = run.filter(q => q.kind === 3 && q.y < roof - .1), last = glass[glass.length - 1];
    return last?.z ?? run.find(q => q.y < belt(crown) + .03)?.z ?? way * (half - .2);
  };
  const cabin = [foot(-1), top[0].z, top[top.length - 1].z, foot(1)] as [number, number, number, number];
  cabin[0] = Math.min(cabin[0], cabin[1] - .03);
  const corner = [-1, 1].map(s => steps(.1, .5, .02).find(d => wide(s * half + (nose + back) / 2 - s * d) > .96 * width) ?? .5) as [number, number];
  const ends = ([-1, 1] as const).map(s => Math.min(width - .02, Math.max(.55, wide((s < 0 ? back : nose) - s * .12)))) as [number, number];

  const shelf = belt(crown), tail = Math.min(height(back + .10), height(cabin[0] - .04), shelf + .25);
  // A bed is lower along the middle than at its rails.
  const floor = height(back + .8), rail = Math.max(...steps(.6, width, .02).map(x => above(back + .8, x)?.point.y ?? 0)), bed = rail - floor > .2 && cabin[0] - back > 1.2;
  const deck = height((back + corner[0] + cabin[0]) / 2), notch = cabin[0] - back > .45;
  const cowl = height(cabin[3] + .05);
  const tops: Outline['top'] = [bed ? rail : tail, bed ? rail : notch ? deck : Math.max(shelf, tail), Math.min(cowl, shelf), height(nose - corner[1]), height(nose - .08)];
  const under = steps(.12, .8, .01).filter(y => beside(middle, y) > width - .15), rocker = under[0] ?? .3;
  const painted = steps(rocker, .8, .01).find(y => see([4, y, middle], [-1, 0, 0])?.kind === 0) ?? rocker;

  const lamp = (which: number, end: number, most: number): [number, number, number] => {
    const lens = corners.filter(q => q.kind === which && q.y < most + .2), [lo, hi] = span(lens, 'y'), [inner, outer] = span(lens, 'x');
    // Lenses that meet in the middle are a light bar: a thin one, whatever hangs below it at the corners.
    const high = Math.min(hi, most - .02), low = inner < .15 ? Math.max(lo, high - .10) : lo;
    return [Math.min(low, high - .07), high, inner < .15 ? 2 : Math.min(.45, Math.max(.14, outer - inner, end * .16))];
  };
  const dark = (x: number, y: number) => { const hit = see([x, y, 6], [0, 0, -1]); if (!hit || hit.kind !== 4) return false; const q = new Color(hit.colour); return q.r + q.g + q.b < .15; };
  // The tallest single opening in the nose; a truck's skid plate below it is another.
  const mouth = steps(.3, tops[4] - .06, .02).reduce<number[][]>((runs, y) => (dark(.12, y) ? runs[runs.length - 1].push(y) : runs.push([]), runs), [[]]).reduce((a, b) => b.length > a.length ? b : a), at = mouth[mouth.length >> 1];
  const across = at === undefined ? 0 : steps(.12, ends[1], .04).filter(x => dark(x, at)).length * .04 + .10;
  const head = lamp(1, ends[1], tops[4]);
  // Lamps and grille lie in one plane on a light body, so they may not overlap: end the grille under the lamps or between them, whichever keeps more of it.
  const clear = ([lo, hi, wide]: [number, number, number]): [number, number, number] => {
    const between = ends[1] - .045 - head[2] - .01;
    if (wide <= between || lo >= head[1] || hi <= head[0]) return [lo, hi, wide];
    const under = head[0] - .01;
    return (under - lo) * wide > (hi - lo) * between ? [lo, under, wide] : [lo, hi, between];
  };
  const lid = above(crown)!, reach = Math.max(...steps(.2, width, .02).filter(x => (above(crown, x)?.point.y ?? 0) > roof - .13));
  const side = steps(cabin[0], cabin[3], .04).filter(z => { const f = (z - cabin[0]) / (cabin[3] - cabin[0]); return f > 0 && f < 1 && see([4, (shelf + roof) / 2, z], [-1, 0, 0])?.kind === 3; });
  const share = (z: number) => (z - cabin[0]) / (cabin[3] - cabin[0]);
  const hub = see([4, r, front], [-1, 0, 0]), rows = <T extends readonly number[]>(list: T) => list.map(round) as unknown as T;
  return {
    half: round(half), width: round(width), ends: rows(ends), corner: rows(corner), top: rows(tops), rocker: round(rocker), sill: round(Math.max(rocker, painted)),
    cabin: rows(cabin), roof: round(roof), roofWidth: round(reach), glass: rows([Math.max(.05, share(side[0] ?? cabin[1]) - .04), Math.min(.92, share(side[side.length - 1] ?? cabin[2]) + .06), share(crown)] as const),
    wheel: { r: round(r), x: .82, rear: round(rear), front: round(front), face: hub && hub.kind === 4 ? hub.colour : '#8d9397' },
    head: rows(head), tail: rows(lamp(2, ends[0], tops[0])),
    ...(mouth.length > 2 ? { grille: rows(clear([mouth[0], mouth[mouth.length - 1], Math.min(across, ends[1] - .1)])) } : {}),
    ...(lid.kind === 0 ? {} : { roofColour: lid.kind === 3 ? GLASS : lid.colour }),
    ...(bed ? { bed: { floor: round(floor), rail: .1 } } : {}),
  };
}

/** Where a light body strays from its road model: nothing when it may stand in for it. The off-roader's wings and
 * outside spare are simplified, so it is measured inside them. */
export function strays(o: Outline, road: BufferGeometry): string[] {
  const light = lightGeometry(o), [a, b] = [probe(light), probe(road)], off: string[] = [], say = (what: string, by: number, most: number) => { if (!(Math.abs(by) <= most)) off.push(`${what} ${by.toFixed(2)} m`); };
  for (const z of steps(-o.half + .3, o.half - .3, .11)) {
    if (o.wings && Math.abs(z) > 1.8) continue;
    const top = (see: typeof a, at: number) => see([.02, 5, at], [0, -1, 0])?.point.y ?? 0, ours = top(a, z), theirs = top(b, z);
    // A step, such as a truck's tailgate or the back of its cab, may stand up to 15 cm from the model's.
    say(`height at ${z.toFixed(2)}`, [ours - theirs, ...[-.15, .15].flatMap(d => [ours - top(b, z + d), top(a, z + d) - theirs])].reduce((m, v) => Math.abs(v) < Math.abs(m) ? v : m), .10);
  }
  for (const g of [light, road]) g.computeBoundingBox();
  say('nose', light.boundingBox!.max.z - road.boundingBox!.max.z, .10);
  say('tail', light.boundingBox!.min.z - road.boundingBox!.min.z, .10);
  // A low car may not reach door height at all.
  const [ours, theirs] = [a, b].map(see => see([4, .85, .1], [-1, 0, 0])?.point.x);
  if (ours === undefined || theirs === undefined) off.push('no door at 0.85 m'); else say('door', ours - theirs, .06);
  const y = (o.top[2] + o.roof) / 2, mid = (o.cabin[1] + o.cabin[2]) / 2 + .3;
  if (a([0, y, 6], [0, 0, -1])?.kind !== 3) off.push('no windscreen');
  if (a([0, y, -6], [0, 0, 1])?.kind !== 3) off.push('no rear glass');
  if (a([4, y, mid], [-1, 0, 0])?.kind !== 3) off.push('no side glass');
  for (const z of steps(-o.half + .05, o.half - .05, .07)) for (const x of [-.55, -.2, .2, .55]) if ((a([x, 5, z], [0, -1, 0])?.point.y ?? 0) < .55) off.push(`hole at ${x}, ${z.toFixed(2)}`);
  if (!light.getAttribute('position').array.every(Number.isFinite)) off.push('a corner that is not a number');
  const n = light.index!.count / 3;
  if (n > 150) off.push(`${n} triangles`);
  return off;
}
