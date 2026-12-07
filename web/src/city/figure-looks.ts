import * as THREE from 'three';
import { Builder, rng } from '../vignette/geom';

const swatches = {
  skin: ['#6a412e', '#88583e', '#a76f50', '#c78d69', '#dfa988', '#f2c6a4'],
  top: ['#ebb94c', '#b74f45', '#327a74', '#538ab5', '#9f6d99', '#e7dcc1', '#576c55'],
  trousers: ['#364052', '#495549', '#735451', '#506178', '#6f6250'],
  pack: ['#41525b', '#b46143', '#5b7051', '#6a557c', '#d8a850'],
  frame: ['#de753e', '#378992', '#c65360', '#8da14b', '#5376b4', '#d6c6a7'],
} as const;

const random = rng(0xaca723);
function pick(colors: readonly string[]) { return colors[Math.floor(random() * colors.length)]; }

// A row describes one person's look. Each attribute gets its own draw, including
// whether the bag is worn. City and both inspectors address the same rows.
export const figureLooks = Array.from({ length: 64 }, () => {
  const skin = pick(swatches.skin), top = pick(swatches.top), trousers = pick(swatches.trousers);
  const bag = pick(swatches.pack), frame = pick(swatches.frame);
  return { skin, top, trousers, pack: random() < .55 ? bag : null, frame };
});
const columns = ['fixed', 'skin', 'top', 'trousers', 'pack', 'frame'] as const;
type Column = typeof columns[number];

// All vertices of a triangle sample one swatch. Fixed details such as hair,
// tires and shoes retain their baked vertex colour in the white first column.
export class FigureBuilder extends Builder {
  private readonly uv: number[] = [];

  override addGeometry(g: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
    const column = columns.indexOf(color as Column);
    const first = this.pos.length;
    super.addGeometry(g, column < 0 ? color : '#ffffff');
    const u = (Math.max(0, column) + .5) / columns.length;
    for (let i = first; i < this.pos.length; i += 3) this.uv.push(u, .5 / figureLooks.length);
  }

  override geometry() {
    const g = super.geometry();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

// The figure kit (figure-kit.ts). `part` is (motion, mask of kinds that show the vertex) and `gait`
// is (kind, stride from -1 to 1). Geometry that is not a kit has a mask of 0 and is left alone.
// Motions and kinds are MOTION and KIND there.
const kitHeader = `attribute vec2 part;
attribute vec2 gait;
vec2 turnYZ(vec2 v, float a) { return vec2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a)); }
`;
const kitPose = `bool kitHidden = false;
float kitTurn = 0.0;
float kitSquash = 1.0;
float kitNarrow = 1.0;
vec3 kitPivot = vec3(0.0);
vec3 kitShift = vec3(0.0);
if (part.y > 0.5) {
  int kind = int(gait.x + 0.5);
  int motion = int(part.x + 0.5);
  kitHidden = ((int(part.y + 0.5) >> kind) & 1) == 0;
  bool riding = kind == 5;
  float side = (motion == 2 || motion == 4) ? -1.0 : 1.0;
  if (motion == 2 || motion == 3) {
    kitPivot = vec3(0.0, 0.78, 0.0);
    kitTurn = side * gait.y * (kind == 3 ? 0.65 : 0.43);
    if (riding) { kitTurn = -0.75 + side * gait.y * 0.45; kitSquash = 0.74; kitShift = vec3(0.0, 0.14, -0.14); }
  } else if (motion == 4 || motion == 5) {
    kitPivot = vec3(0.0, 1.29, 0.0);
    kitTurn = -side * gait.y * (kind == 3 ? 0.65 : 0.4);
    if (riding) { kitTurn = -0.95; kitShift = vec3(0.0, -0.07, 0.2); }
  } else if (motion == 1 && riding) {
    kitPivot = vec3(0.0, 0.85, -0.1);
    kitTurn = 0.45;
  } else if (motion == 8 && riding) {
    kitNarrow = 0.3;
    kitPivot.y = 0.62;
    kitSquash = 0.35;
  } else if (motion == 6 || motion == 7) {
    kitPivot = vec3(0.0, 0.3, motion == 6 ? 0.5 : 0.12);
    kitTurn = (motion == 6 ? 1.0 : -1.0) * gait.y * 0.45;
  }
  if (kitTurn != 0.0) objectNormal.yz = turnYZ(objectNormal.yz, kitTurn);
}
`;
const kitPlace = `if (kitHidden) transformed = vec3(0.0);
else {
  transformed.x *= kitNarrow;
  if (kitSquash != 1.0) transformed.y = kitPivot.y + (transformed.y - kitPivot.y) * kitSquash;
  if (kitTurn != 0.0) transformed.yz = kitPivot.yz + turnYZ(transformed.yz - kitPivot.yz, kitTurn);
  transformed += kitShift;
}
`;

export function figureMaterial(instanced: boolean) {
  const pixels = new Uint8Array(columns.length * figureLooks.length * 4);
  figureLooks.forEach((look, row) => {
    columns.forEach((key, col) => {
      const swatch = key === 'fixed' ? '#ffffff' : look[key];
      const rgb = parseInt((swatch ?? '#ffffff').slice(1), 16);
      pixels.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, swatch ? 255 : 0], 4 * (row * columns.length + col));
    });
  });
  const map = new THREE.DataTexture(pixels, columns.length, figureLooks.length);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: .5 });
  if (instanced) {
    // The Lab changes the map offset for one model. City selects the same row
    // per instance so different outfits still share a single draw per batch.
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float lookOffset;\n' + kitHeader + shader.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y += lookOffset;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + kitPose)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + kitPlace);
    };
  }
  material.addEventListener('dispose', () => map.dispose());
  return material;
}
