/**
 * Lightning's distant bolt: line segments drawn with a copy of the rain's material (same shader
 * source, so no new program; its own uniforms). Held still (uTime 0), every vertex kept.
 */
import * as THREE from 'three';

const TRUNK = 14, BRANCH = 5, STRANDS = 3;
const SEGMENTS = (TRUNK + 2 * BRANCH) * STRANDS;
/** Screen points (NDC) a bolt may strike: the far, upper part of the view. */
const LOW_Y = -0.05, HIGH_Y = 0.25, HALF_X = 0.7;
/** Along a ray to the horizon, the furthest a bolt strikes: this, or 4 camera heights from high up. */
const MAX_FAR_M = 6000;
/** Screen points tried for one over the board: from far out it covers only part of the view. */
const TRIES = 40;

export class Bolt {
  readonly mesh: THREE.LineSegments;
  private material: THREE.ShaderMaterial;
  private position = new THREE.BufferAttribute(new Float32Array(SEGMENTS * 2 * 3), 3);
  private random: () => number;

  constructor(rain: THREE.ShaderMaterial, random: () => number = Math.random) {
    this.random = random;
    this.material = rain.clone();
    const u = this.material.uniforms;
    u.uTime.value = 0;
    u.uH.value = 1e5; // the shader wraps y at this height, far above any bolt
    u.uAmount.value = 1;
    // A bolt stores world x and z and heights above its ground: one box far wider than the board,
    // never sized by zoom, and heights counted from the ground rather than held in the world.
    u.uBox.value = 2 ** 19;
    u.uZoom.value = 0;
    u.uLod.value = 0;
    u.uAnchorY.value = 0;
    u.uColor.value.setRGB(2.4, 2.6, 3.2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.position);
    g.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(SEGMENTS * 2).fill(1), 1));
    this.mesh = new THREE.LineSegments(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }

  /**
   * A new shape, striking the ground (height `groundY`) somewhere far in this view, on the board and
   * never on the studio table beside it (Sam, 2026-12-16). Returns the strike point, or null where no
   * board is in the far part of the view: that flash has no bolt.
   */
  strike(camera: THREE.PerspectiveCamera, groundY: number, viewHeightPx: number, onBoard: (x: number, z: number) => boolean): THREE.Vector3 | null {
    const r = this.random;
    const foot = new THREE.Vector3();
    let found = false;
    for (let i = 0; i < TRIES && !found; i++) {
      foot.set((r() * 2 - 1) * HALF_X, LOW_Y + (HIGH_Y - LOW_Y) * r(), 0.5).unproject(camera).sub(camera.position);
      // Along that ray to the ground, or out to the limit where the ray runs to the horizon.
      const flat = Math.hypot(foot.x, foot.z);
      const toGround = foot.y < 0 ? (groundY - camera.position.y) / foot.y : Infinity;
      const limit = Math.max(MAX_FAR_M, 4 * (camera.position.y - groundY));
      foot.multiplyScalar(Math.min(toGround, limit / Math.max(flat, 1e-6))).add(camera.position);
      foot.y = groundY;
      // A point by the far plane is passed over, not pulled in: a pulled-in one lands off its screen point.
      found = camera.position.distanceTo(foot) < 0.95 * camera.far && onBoard(foot.x, foot.z);
    }
    if (!found) return null;
    const dist = camera.position.distanceTo(foot);
    /** Tall enough to come in from the top of the view, short enough that its zigzag shows. */
    const height = 0.3 * dist;
    /** One screen pixel at the bolt, m. */
    const px = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, viewHeightPx);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const trunk: THREE.Vector3[] = [];
    let x = 0, z = 0;
    for (let i = 0; i <= TRUNK; i++) {
      trunk.push(new THREE.Vector3(foot.x + x, foot.y + (height * i) / TRUNK, foot.z + z));
      x += (r() - 0.5) * height * 0.14;
      z += (r() - 0.5) * height * 0.14;
    }
    const segments: [THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 0; i < TRUNK; i++) segments.push([trunk[i], trunk[i + 1]]);
    for (let b = 0; b < 2; b++) {
      let from = trunk[4 + Math.floor(r() * (TRUNK - 5))];
      const side = r() < 0.5 ? -1 : 1;
      for (let i = 0; i < BRANCH; i++) {
        const to = from.clone().addScaledVector(right, side * height * (0.02 + 0.04 * r()));
        to.y -= height * (0.02 + 0.03 * r());
        segments.push([from, to]);
        from = to;
      }
    }
    let n = 0;
    for (let s = 0; s < STRANDS; s++) {
      const offset = (s - (STRANDS - 1) / 2) * px;
      for (const [a, c] of segments)
        // Heights from the ground up: the shader wraps a negative y to the top of its box.
        for (const p of [a, c]) this.position.setXYZ(n++, p.x + right.x * offset, p.y - groundY, p.z + right.z * offset);
    }
    // The shader drops every vertex 10 m (rain starts below the camera's target).
    this.material.uniforms.uCenter.value.set(0, groundY + 10, 0);
    this.position.needsUpdate = true;
    return foot;
  }
}
