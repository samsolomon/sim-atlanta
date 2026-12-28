import { DoubleSide, Float16BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { nightWash } from '../../materials/night-wash';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: the fish leaps in the x/y plane, head toward -x, seen side-on from +z; y is metres
 * above the ground at the foot of the body. `origin` is the OSM artwork node 3021546493 in
 * east/south metres from (33.83668, -84.3788).
 */
export const FISH_FRAME = { origin: [-16.2, -21.5] as P2 };
export const FISH_HEIGHT = 19.8;

const BACK = '#63a79b', FLANK = '#80c2b0', BELLY = '#a6d8c3', DARK = '#548f84', MOUTH = '#22302f';
const SCALES = ['#7bbcac', '#93cfbc', '#6cae9f', '#86c5b2'];

/** [x, y, width in the side view] along the body's spine. */
type Spine = [number, number, number][];
const BODY: Spine = [
  [.3, .15, 4.3], [1.3, 2, 4.7], [1.55, 4.8, 4.8], [1.2, 8, 5], [-.1, 11.2, 4.6], [-1.9, 14.1, 3.8], [-3.5, 16.2, 3.6],
  [-4.7, 17.7, 2.8],
];
const TAIL: Spine = [[-8.4, .15, 3.4], [-9, 1.6, 2.5], [-10.3, 2.9, 1.3]];
/** Thickness across the body as a share of its side-view width. */
const DEPTH = .58;

/** The spine at parameter `s` in [0, points - 1], Catmull-Rom. */
function sample(spine: Spine, s: number) {
  const k = Math.min(spine.length - 2, Math.max(0, Math.floor(s))), t = s - k;
  const at = (i: number) => spine[Math.min(spine.length - 1, Math.max(0, i))];
  const value = (i: 0 | 1 | 2) => {
    const a = at(k - 1)[i], b = at(k)[i], c = at(k + 1)[i], d = at(k + 2)[i];
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  };
  const slope = (i: 0 | 1) => at(k + 1)[i] - at(k)[i] + (at(k + 2)[i] - at(k + 1)[i] - at(k)[i] + at(k - 1)[i]) * (t - .5) / 2;
  return { x: value(0), y: value(1), w: value(2), tx: slope(0), ty: slope(1) };
}

/** A point on the body's skin: `a` = 0 is the belly, PI the back, PI/2 the near side. */
function skin(spine: Spine, s: number, a: number, lift = 0) {
  const p = sample(spine, s), length = Math.hypot(p.tx, p.ty) || 1;
  const nx = -p.ty / length, ny = p.tx / length, r = p.w / 2 + lift;
  return [p.x + nx * Math.cos(a) * r, Math.max(0, p.y + ny * Math.cos(a) * r), Math.sin(a) * (p.w * DEPTH / 2 + lift)];
}

function hide(a: number) {
  const c = Math.cos(a);
  return c > .5 ? BELLY : c < -.5 ? BACK : FLANK;
}

function loft(b: Builder, spine: Spine, rows: number, sides: number) {
  const span = spine.length - 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      const s0 = i / rows * span, s1 = (i + 1) / rows * span;
      const a0 = j / sides * Math.PI * 2, a1 = (j + 1) / sides * Math.PI * 2;
      const color = hide((a0 + a1) / 2);
      b.quad(skin(spine, s0, a0), skin(spine, s1, a0), skin(spine, s1, a1), skin(spine, s0, a1), (i + j) % 2 && sides < 8 ? shade(color) : color);
    }
  }
}
const shade = (color: string) => color === BELLY ? '#98cbb6' : color === BACK ? '#5b9c90' : '#76b6a5';

/** A flat fin fanned from its first point. */
function fin(b: Builder, outline: P2[], z: number, color: string, flare = 0) {
  const at = ([x, y]: P2, i: number) => [x, y, z + (i ? flare : 0)];
  for (let i = 1; i < outline.length - 1; i++) b.tri(at(outline[0], 0), at(outline[i], i), at(outline[i + 1], i + 1), color);
}

/** Draws the fish and returns the vertex ranges of its eyes. */
function draw(body: Builder, low: boolean) {
  const span = BODY.length - 1, sides = low ? 6 : 14, eyes: [number, number][] = [];
  loft(body, BODY, low ? span : span * 3, sides);
  loft(body, TAIL, low ? 2 : 6, low ? 5 : 10);

  // Overlapping copper scales, pointed toward the tail and lifted at their free edge.
  if (!low) {
    const around = 16;
    for (let row = 2; row < 24; row++) {
      const s = row * .25 + .2, half = Math.PI / around;
      for (let j = 0; j < around; j++) {
        const a = (j + (row % 2) / 2) / around * Math.PI * 2;
        const color = SCALES[(row * 7 + j * 3) % SCALES.length];
        const left = skin(BODY, s + .22, a - half, .03), right = skin(BODY, s + .22, a + half, .03);
        const lowerLeft = skin(BODY, s, a - half * .75, .13), lowerRight = skin(BODY, s, a + half * .75, .13);
        const tip = skin(BODY, s - .1, a, .15);
        body.tri(left, lowerLeft, tip, color);
        body.tri(left, tip, right, color);
        body.tri(right, tip, lowerRight, color);
      }
    }
  }

  // Head: open jaws from the last ring, a dark mouth between them, eyes and gill plates.
  const upper = [-5.9, FISH_HEIGHT, 0], lower = [-6.5, 18.55, 0];
  const corner = skin(BODY, span, Math.PI / 2, -.35), farCorner = skin(BODY, span, -Math.PI / 2, -.35);
  const jawSides = low ? 6 : 14;
  for (let j = 0; j < jawSides; j++) {
    const a0 = j / jawSides * Math.PI * 2, a1 = (j + 1) / jawSides * Math.PI * 2;
    const back = Math.cos((a0 + a1) / 2) < 0;
    body.tri(skin(BODY, span, a0), back ? upper : lower, skin(BODY, span, a1), back ? BACK : BELLY);
  }
  for (const c of [corner, farCorner]) body.tri(c, upper, lower, MOUTH);
  for (const side of [1, -1]) {
    const from = body.vertices, s = span - .25, centre = skin(BODY, s, side * 2.1, .1), sides8 = low ? 4 : 8;
    for (let i = 0; i < sides8; i++) {
      const p = (k: number) => [centre[0] + Math.cos(k / sides8 * Math.PI * 2) * .28, centre[1] + Math.sin(k / sides8 * Math.PI * 2) * .28, centre[2] + side * .03];
      body.tri(centre, p(i), p(i + 1), '#c99a68');
    }
    eyes.push([from, body.vertices]);
    // The gill cover's trailing edge.
    for (let i = 0; i < (low ? 2 : 5); i++) {
      const steps = low ? 2 : 5, a = (k: number) => side * (.5 + k / steps * 2.2);
      const at = (k: number, back: number) => skin(BODY, span - 1 + Math.sin(k / steps * Math.PI) * .35 - back, a(k), .2);
      body.quad(at(i, 0), at(i + 1, 0), at(i + 1, .14), at(i, .14), DARK);
    }
  }

  // Fins: the long dangling pectoral, the dorsal on the back, and the paired side blades.
  for (const side of [1, -1]) {
    fin(body, [[-3.3, 15.6], [-4.2, 15.2], [-4.75, 12.4], [-5, 10.9], [-4.65, 10.3], [-4.35, 10.9], [-4.2, 13]], side * .95, DARK, side * .2);
    fin(body, [[-2.7, 15], [-1.6, 14.8], [-.6, 13.4], [-.5, 11.9], [-1.5, 12.4], [-2.3, 13.6]], side * 1.3, DARK, side * .55);
    fin(body, [[.5, 9], [1.4, 8.3], [1.2, 6.3], [.2, 4.6], [-.9, 3.9], [-.9, 5.6], [-.4, 7.6]], side * 1.45, DARK, side * .6);
  }
  fin(body, [[2.2, 8.6], [4.9, 10.8], [4.6, 11.4], [1.2, 13]], 0, DARK);
  // Tail fluke: a broad fan with two faces, rising beside the restaurant door.
  for (const side of [1, -1]) {
    const root: P2 = [-10, 2.8];
    fin(body, [root, [-10.6, 3.6], [-12.4, 4.7], [-13.4, 4.4], [-12.3, 2.9], [-13.3, 1.2], [-12.4, .8], [-10.8, 2]], side * .28, side > 0 ? FLANK : BACK, side * .2);
  }

  // The rockery the fish rises from.
  const rocks = low ? 6 : 18;
  for (const [cx, rx, rz] of [[.4, 3.4, 2.5], [-8.6, 2.6, 2.1]]) {
    for (let i = 0; i < rocks; i++) {
      const a = i / rocks * Math.PI * 2, size = .55 + (i * 7 % 5) * .11;
      const x = cx + Math.cos(a) * rx, z = Math.sin(a) * rz, top = [x, size * .8, z];
      const base = [[x - size, 0, z], [x, 0, z + size], [x + size, 0, z], [x, 0, z - size]];
      for (let k = 0; k < 4; k++) body.tri(base[k], base[(k + 1) % 4], top, i % 2 ? '#a59c8b' : '#8d8678');
    }
  }
  return eyes;
}

export function createBigFish(low: boolean) {
  const site: VBuilding = { id: 'lab:big-fish', h: null, floors: null, rings: [[[-3, -3], [3, -3], [3, 3], [-3, 3]]] };
  const shell = localLandmarkShell([site], site, 'The Big Fish', [0, 0], [1, 0], [], 0, 0)!;
  const eyes = draw(shell.body, low);
  const model = shell.finish();
  const mesh = model.group.children[0] as Mesh;
  // A warm uplight from the rockery, fading up the body, and glinting eyes, all in the one draw
  // through the City's existing night-wash program. Illustrative: no night photograph was found.
  const position = mesh.geometry.getAttribute('position');
  const weights = new Float16BufferAttribute(new Uint16Array(position.count), 1);
  for (let i = 0; i < position.count; i++) weights.setX(i, 1.2 * Math.max(.2, 1 - position.getY(i) / 18));
  for (const [from, to] of eyes) for (let i = from; i < to; i++) weights.setX(i, 5);
  mesh.geometry.setAttribute('aWash', weights);
  const night = { value: 0 };
  (mesh.material as MeshLambertMaterial).dispose();
  mesh.material = nightWash(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), night);
  compactAttributes(mesh.geometry);
  return { ...model, setNight(value: number) { night.value = value; } };
}

/** The distant stand-in: the body's silhouette as a four-sided tube and a tail blade. */
export function createBigFishFar() {
  const b = new Builder();
  loft(b, BODY, 4, 4);
  fin(b, [[-8.4, 0], [-9.6, 2.4], [-13, 4.5], [-12, 2], [-13, 1]], 0, FLANK);
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'The Big Fish (far)';
  group.add(mesh);
  return group;
}
