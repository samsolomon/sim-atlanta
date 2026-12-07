// One geometry holding every shape a small figure needs, so all of them draw in one instanced mesh
// (docs/park-people-plan.md). Each vertex says which kinds show it and how it moves; the figure
// material's vertex shader (figure-looks.ts) hides the rest and swings the limbs. The distant walker
// and rider keep their own triangles, in their original order, so they look exactly as before.
// Local metres, +Z forward, soles and tires at y=0.
import * as THREE from 'three';
import { FigureBuilder } from './figure-looks';

type XYZ = [number, number, number];
const rubber = '#303038';

export const KIND = { farWalker: 0, farRider: 1, walker: 2, jogger: 3, dogWalker: 4, cyclist: 5 } as const;
export type Kind = typeof KIND[keyof typeof KIND];

/** How a vertex moves; the numbers are read by the shader. */
export const MOTION = { none: 0, upper: 1, legLeft: 2, legRight: 3, armLeft: 4, armRight: 5, dogFront: 6, dogBack: 7, frame: 8 } as const;

const bit = (...kinds: Kind[]) => kinds.reduce<number>((mask, k) => mask | 1 << k, 0);
const near = bit(KIND.walker, KIND.jogger, KIND.dogWalker, KIND.cyclist);
const everyone = near | bit(KIND.farWalker, KIND.farRider);
const onWheels = bit(KIND.farRider, KIND.cyclist);
const dog = bit(KIND.dogWalker);

function box(b: FigureBuilder, size: XYZ, at: XYZ, color: string) {
  b.addGeometry(new THREE.BoxGeometry(...size).translate(...at), color);
}

export function figureKit(): THREE.BufferGeometry {
  const b = new FigureBuilder();
  const part: number[] = [];
  function piece(motion: number, mask: number, draw: () => void) {
    const first = b.vertices;
    draw();
    for (let i = first; i < b.vertices; i++) part.push(motion, mask);
  }

  // The distant forms, as StreetFigures drew them.
  piece(MOTION.upper, everyone, () =>
    b.addGeometry(new THREE.CylinderGeometry(.19, .13, .57, 4).translate(0, 1.04, 0), 'top'));
  piece(MOTION.upper, everyone, () =>
    b.addGeometry(new THREE.OctahedronGeometry(.19).translate(0, 1.51, .02), 'skin'));
  piece(MOTION.none, bit(KIND.farWalker), () =>
    b.addGeometry(new THREE.CylinderGeometry(.14, .105, .76, 4).translate(0, .38, 0), 'trousers'));
  piece(MOTION.none, onWheels, () => {
    for (const z of [-.54, .54]) {
      b.addGeometry(new THREE.CircleGeometry(.33, 6).rotateY(Math.PI / 2).translate(0, .33, z), rubber);
      b.addGeometry(new THREE.CircleGeometry(.33, 6).rotateY(-Math.PI / 2).translate(0, .33, z), rubber);
    }
  });
  // A near cyclist's frame is slimmed in the shader.
  piece(MOTION.frame, onWheels, () => box(b, [.20, .22, 1.05], [0, .57, 0], 'frame'));

  // The near figure shares the torso and head, and adds hair and limbs.
  piece(MOTION.upper, near, () =>
    b.addGeometry(new THREE.OctahedronGeometry(.19).scale(1.02, .55, 1.02).translate(0, 1.63, -.01), '#523f39'));
  for (const [motion, x] of [[MOTION.legLeft, -.09], [MOTION.legRight, .09]]) {
    piece(motion, near, () => box(b, [.13, .78, .14], [x, .39, 0], 'trousers'));
  }
  for (const [motion, x] of [[MOTION.armLeft, -.23], [MOTION.armRight, .23]]) {
    piece(motion, near, () => box(b, [.09, .54, .1], [x, 1.04, 0], 'top'));
  }

  // The dog walks at the right, a little ahead, on a lead from the walker's hand.
  const coat = '#8a6240';
  piece(MOTION.none, dog, () => {
    box(b, [.2, .22, .52], [.62, .4, .3], coat);
    box(b, [.15, .16, .19], [.62, .56, .6], coat);
    const hand: XYZ = [.25, .8, .02], neck: XYZ = [.6, .52, .5], thick: XYZ = [neck[0], neck[1] + .025, neck[2]];
    const top: XYZ = [hand[0], hand[1] + .025, hand[2]];
    const lead = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(
      [...hand, ...neck, ...thick, ...hand, ...thick, ...top, ...hand, ...thick, ...neck, ...hand, ...top, ...thick], 3));
    b.addGeometry(lead, rubber);
  });
  for (const [motion, z] of [[MOTION.dogFront, .5], [MOTION.dogBack, .12]]) {
    piece(motion, dog, () =>
      b.addGeometry(new THREE.CylinderGeometry(.08, .055, .3, 4, 1, true).translate(.62, .15, z), coat));
  }

  const g = b.geometry();
  g.setAttribute('part', new THREE.BufferAttribute(new Uint8Array(part), 2));
  return g;
}
