import { Mesh, type MeshLambertMaterial } from 'three';
import type { P2 } from '../../vignette/geom';
import {
  edges, faceAt, farTower, finishTower, lit, patch, span, strips, towerShell, turned, underSlope, type Tower,
} from './tower-kit';

// Buckhead Grand, 3338 Peachtree (2004): a glass slab inside the OpenStreetMap outline (way
// 536715884), turned about 27 degrees like its straight south-south-east edge. The north-east end is
// bowed; the flat south-west end carries the mast. 138 m is the published 451 ft, to the frame's tip.
export const BUCKHEAD_GRAND_HEIGHT = 138;
const TURN = -27;
const glass = '#b9e3e2', bay = '#9fd0d1', line = '#e6efed', recess = '#4c6a72', steel = '#ffffff', roofColour = '#9aa8ac';
/** The high flat roof, the low roof over the bow, and where the one slope between them starts and ends. */
const HIGH = 124, LOW = 108, HIGH_END = -4, LOW_END = 14, BASE = 4;
/** Metres along the slab (+ towards the bow) and across it, before the turn. */
const PLAN: P2[] = [
  [-14, 4], [HIGH_END, 4], [LOW_END, 4], [19, 5.5], [23, 8], [25, 11], [25.5, 13.5], [25, 16],
  [23, 19.5], [19, 22], [LOW_END, 23], [HIGH_END, 23], [-14, 23], [-19, 16], [-19, 11],
];
/** The segments of the plan that make the bowed end. */
const BOW = [2, 3, 4, 5, 6, 7, 8, 9];
const roofAt = (x: number) => x <= HIGH_END ? HIGH : x >= LOW_END ? LOW : HIGH + (LOW - HIGH) * (x - HIGH_END) / (LOW_END - HIGH_END);
const world = (x: number, y: number, z: number) => {
  const [[px, pz]] = turned([[x, z]], TURN);
  return [px, y, pz];
};

/**
 * The frame and roof lamps glow white while the windows stay warm, in one mesh and one draw: the
 * first `count` vertices emit a neutral light. This is its own shader program, and City's landmark
 * batcher leaves a hooked material out.
 */
function whiteFrame(material: MeshLambertMaterial, count: number) {
  material.userData.frameVertices = count;
  material.onBeforeCompile = shader => {
    shader.uniforms.uFrameVertices = { value: count };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform int uFrameVertices;\nvarying float vFrame;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrame = gl_VertexID < uFrameVertices ? 1.0 : 0.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFrame;')
      // As bright as the warm light's green channel and half as much again, with no tint.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vFrame > .5) totalEmissiveRadiance = vec3(totalEmissiveRadiance.g * 1.5);');
  };
}

/** The pale grid over the glass, with its lit bays. Floor lines sit between the rows of bays. */
function grid(t: Tower, low: boolean) {
  const floors = Math.round((LOW - BASE) / 3.4), rows = low ? Math.round(floors / 2) : floors;
  const pitch = (LOW - BASE) / rows;
  const lines = {
    ys: Array.from({ length: Math.ceil((HIGH - BASE) / pitch) }, (_, i) => BASE + pitch * (i + 1)).filter(y => y < HIGH),
    thick: low ? .45 : .3, color: line, out: .12,
  };
  const faces = edges(turned(PLAN, TURN));
  faces.forEach((face, i) => {
    const bowed = BOW.includes(i);
    const cols = Math.max(1, Math.round(span(face) / (low ? 6 : 3)));
    const spans = Array.from({ length: cols }, (_, k): [number, number] => [(k + .28) / cols, (k + .72) / cols]);
    underSlope(t, face, BASE, roofAt(PLAN[i][0]), roofAt(PLAN[(i + 1) % PLAN.length][0]), lines, { spans, color: bay, out: .04 });
    if (!bowed) for (let k = 0; k <= cols; k += low ? 2 : 1) {
      const s = Math.min(.992, Math.max(0, k / cols - .004));
      const top = Math.min(roofAt(PLAN[i][0]), roofAt(PLAN[(i + 1) % PLAN.length][0]));
      patch(t, face, s, s + .008, BASE, top, .09, line);
    }
    lit(t, face, BASE, LOW, cols, rows, .7, glass, low ? .05 : .09);
  });
}

export function createBuckheadGrand(low: boolean) {
  const plan = turned(PLAN, TURN);
  const t = towerShell('lab:buckhead-grand', 'Buckhead Grand', plan, 3338);
  const { prism, body, lights } = t;
  // The white frame: a mast on the outer edge of the high end and struts falling to the roof, a
  // right triangle seen from either main face. It is lit at night.
  const beam = (a: number[], b: number[], width: number) => {
    lights.quad([a[0] - width / 2, a[1], a[2]], [b[0] - width / 2, b[1], b[2]], [b[0] + width / 2, b[1], b[2]], [a[0] + width / 2, a[1], a[2]], steel);
    lights.quad([a[0], a[1], a[2] - width / 2], [b[0], b[1], b[2] - width / 2], [b[0], b[1], b[2] + width / 2], [a[0], a[1], a[2] + width / 2], steel);
  };
  const tip = world(-19.2, BUCKHEAD_GRAND_HEIGHT, 13.5);
  beam(world(-19.2, 100, 13.5), tip, 2.4);
  const feet = [world(HIGH_END, HIGH, 7), world(HIGH_END, HIGH, 20)];
  for (const foot of feet) beam(foot, tip, 2);
  const along = (foot: number[], k: number) => foot.map((v, i) => v + (tip[i] - v) * k);
  feet.forEach((foot, i) => {
    beam(along(foot, .5), world(-11, HIGH, i ? 18 : 9), 1.5);
    if (!low) beam(along(foot, .5), world(-18, HIGH, i ? 16 : 11), 1.5);
  });
  for (const k of low ? [.55] : [.35, .65]) beam(along(feet[0], k), along(feet[1], k), 1.4);

  // The white lamps along the sloped roof edges and round the high roof.
  const lamp = (a: number[], b: number[]) => lights.quad([a[0], a[1] + .1, a[2]], [a[0], a[1] + .9, a[2]], [b[0], b[1] + .9, b[2]], [b[0], b[1] + .1, b[2]], '#dfe4e4');
  for (const z of [4, 23]) {
    lamp(world(-14, HIGH, z), world(HIGH_END, HIGH, z));
    lamp(world(HIGH_END, HIGH, z), world(LOW_END, LOW, z));
  }
  // Everything lit so far is frame and roof lamps; what follows is windows and the door.
  const frameVertices = lights.pos.length / 3;

  prism(plan, -.5, BASE, '#9fa6a3', '#8a918e');
  prism(plan, BASE, LOW, glass, roofColour);

  // Above the low roof the walls climb with the one slope to the flat high end.
  for (let i = 0; i < PLAN.length; i++) {
    const j = (i + 1) % PLAN.length;
    if (roofAt(PLAN[i][0]) <= LOW && roofAt(PLAN[j][0]) <= LOW) continue;
    const [a, b] = [plan[i], plan[j]];
    body.quad([a[0], LOW, a[1]], [a[0], roofAt(PLAN[i][0]), a[1]], [b[0], roofAt(PLAN[j][0]), b[1]], [b[0], LOW, b[1]], glass);
  }
  const flat = [[-14, 4], [HIGH_END, 4], [HIGH_END, 23], [-14, 23], [-19, 16], [-19, 11]];
  for (let i = 1; i < flat.length - 1; i++) {
    body.tri(world(flat[0][0], HIGH, flat[0][1]), world(flat[i + 1][0], HIGH, flat[i + 1][1]), world(flat[i][0], HIGH, flat[i][1]), roofColour);
  }
  body.quad(world(HIGH_END, HIGH, 4), world(HIGH_END, HIGH, 23), world(LOW_END, LOW, 23), world(LOW_END, LOW, 4), roofColour);
  grid(t, low);

  const faces = edges(plan);
  // Two columns of recessed balconies on each flat face.
  const step = low ? 7.6 : 3.4;
  for (const [i, spans] of [[0, [[.55, .85]]], [1, [[.4, .57]]], [10, [[.43, .6]]], [11, [[.15, .45]]]] as const) {
    for (const [a, b] of spans) {
      patch(t, faces[i], a, b, 8, 101, .2, recess);
      for (let y = 8; y < 101; y += step) patch(t, faces[i], a, b, y, y + (low ? 1.6 : 1.1), .5, line);
    }
  }
  // The bowed end is one stack of balconies from the street to the low roof.
  const bow = BOW.map(i => faces[i]);
  const curve = bow.map(face => face[0]).concat([bow[bow.length - 1][1]]);
  const stack = curve.filter((_, i) => !low || i % 2 === 0);
  for (let y = 8; y < LOW - 3; y += step) {
    for (let i = 0; i < stack.length - 1; i++) {
      const seg: [P2, P2] = [stack[i], stack[i + 1]];
      patch(t, seg, 0, 1, y, y + (low ? 1.4 : 1), 1.3, line);
      const top = y + (low ? 1.4 : 1);
      const reach = (p: P2) => faceAt(seg, p === seg[0] ? 0 : 1, top, 1.3);
      body.quad([seg[0][0], top, seg[0][1]], [seg[1][0], top, seg[1][1]], reach(seg[1]), reach(seg[0]), line);
    }
  }
  // A few round balconies stand out under the mast near the top.
  const round = low ? 2 : 8;
  for (const y of [103, 107.5, 112, 116.5]) {
    const at = (k: number, height: number) => {
      const a = Math.PI / 2 + Math.PI * k / round;
      return world(-19 + Math.cos(a) * 4.8, height, 13.5 + Math.sin(a) * 4.8);
    };
    for (let k = 0; k < round; k++) {
      body.quad(at(k, y), at(k, y + 1.6), at(k + 1, y + 1.6), at(k + 1, y), line);
      body.tri(world(-19, y + 1.6, 13.5), at(k + 1, y + 1.6), at(k, y + 1.6), line);
    }
  }

  patch(t, faces[11], .05, .25, .2, 3.6, .2, '#7d766a', true);
  const model = finishTower(t, '#f1e4c8', .6);
  whiteFrame((model.group.children[1] as Mesh).material as MeshLambertMaterial, frameVertices);
  return model;
}

export const buckheadGrandFar = () => farTower('Buckhead Grand', glass, 40, 20, 116);
