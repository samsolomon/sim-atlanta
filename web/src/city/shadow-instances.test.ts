import { expect, it } from 'vitest';
import { BoxGeometry, ConeGeometry, DirectionalLight, InstancedMesh, Layers, Plane, Matrix4, MeshDepthMaterial, MeshLambertMaterial, Object3D, Scene, Vector3, type BufferGeometry } from 'three';
import { ShadowInstances } from './shadow-instances';

/** The sun over (1000, 0, -500), its box 200 m each way. */
function setup() {
  const sun = new DirectionalLight(), scene = new Scene(), c = sun.shadow.camera;
  c.left = c.bottom = -200; c.right = c.top = 200; c.near = 1; c.far = 3000; c.updateProjectionMatrix();
  sun.position.set(1400, 900, -200); sun.target.position.set(1000, 0, -500);
  const instances = new ShadowInstances(sun, 2);
  scene.add(sun, sun.target, instances.group);
  return { sun, scene, instances };
}
const batch = (at: number[][], geometry: BufferGeometry = new BoxGeometry(4, 10, 4), material = new MeshLambertMaterial()) => {
  const mesh = new InstancedMesh(geometry, material, at.length);
  at.forEach(([x, z], i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, z)));
  mesh.castShadow = true;
  return mesh;
};
/** What the pass would draw: every visible caster's count and places. */
function cast(scene: Scene, instances: ShadowInstances) {
  scene.updateMatrixWorld(true);
  const out: { mesh: InstancedMesh; at: number[][] }[] = [];
  instances.during(scene, new Layers(), () => scene.traverseVisible(o => {
    const mesh = o as InstancedMesh;
    if (!mesh.isInstancedMesh || !mesh.castShadow) return;
    out.push({ mesh, at: Array.from({ length: mesh.count }, (_, i) => { const m = new Matrix4(); mesh.getMatrixAt(i, m); const p = new Vector3().setFromMatrixPosition(m.premultiply(mesh.matrixWorld)); return [p.x, p.z]; }) });
  }));
  return out;
}

it('casts only the instances in the shadow box, from every row in one batch', () => {
  const { scene, instances } = setup();
  const box = new BoxGeometry(4, 10, 4), a = batch([[1000, -500], [5000, -500], [1050, -450]], box), b = batch([[990, -510], [-4000, 0]], box), c = batch([[9000, 9000], [9100, 9000]]);
  const moved = batch([[0, 0], [-4000, 0]]);
  moved.position.set(980.1, 0, -520.3);
  scene.add(a, b, c, moved);
  const drawn = cast(scene, instances);
  expect(drawn.map(d => d.mesh.count)).toEqual([3, 1]);
  expect(drawn[0].at).toEqual([[1000, -500], [1050, -450], [990, -510]]);
  // To the bit, or the shadow map would differ in places.
  expect([...drawn[1].mesh.matrixWorld.elements]).toEqual([...moved.matrixWorld.elements]);
  expect([...drawn[1].mesh.instanceMatrix.array.slice(0, 16)]).toEqual([...moved.instanceMatrix.array.slice(0, 16)]);
  // The board itself is as it was, and the stand-ins are out of every other pass.
  for (const mesh of [a, b, c, moved]) expect([mesh.castShadow, mesh.count, mesh.visible]).toEqual([true, mesh === a ? 3 : 2, true]);
  expect(instances.group.visible).toBe(false);
});
it('keeps an instance whose crown reaches into the box', () => {
  const { scene, instances, sun } = setup(), step = new Vector3();
  scene.updateMatrixWorld(true); sun.shadow.updateMatrices(sun);
  const right = step.setFromMatrixColumn(sun.shadow.camera.matrixWorld, 0);
  const at = (d: number) => [1000 + right.x * d, -500 + right.z * d];
  scene.add(batch([at(205), at(190), at(215)]));
  expect(cast(scene, instances)[0].at).toHaveLength(2);
});
it('keeps different shapes and clipped materials apart, and leaves special casters alone', () => {
  const { scene, instances } = setup(), near = [[1000, -500], [1001, -500]];
  const box = new BoxGeometry(4, 10, 4), clipped = new MeshLambertMaterial({ clipShadows: true, clippingPlanes: [new Plane(new Vector3(1, 0, 0), 0)] });
  const own = batch(near); own.customDepthMaterial = new MeshDepthMaterial();
  const hidden = new Object3D(); hidden.visible = false; hidden.add(batch(near));
  const quiet = batch(near); quiet.castShadow = false;
  scene.add(batch(near, box), batch(near, box), batch(near, new ConeGeometry(3, 9, 5)), batch(near, box, clipped), own, hidden, quiet);
  const drawn = cast(scene, instances);
  expect(drawn.map(d => d.at.length).sort()).toEqual([2, 2, 2, 4]);
  expect(drawn.some(d => d.mesh === own)).toBe(true);
  expect(own.castShadow).toBe(true); expect(quiet.castShadow).toBe(false);
});
it('grows, follows the sun, and drops a shape whose rows have gone', () => {
  const { scene, instances, sun } = setup();
  const many = batch(Array.from({ length: 700 }, (_, i) => [1000 + i % 20, -500 + i / 20]));
  scene.add(many);
  expect(cast(scene, instances)[0].at).toHaveLength(700);
  sun.position.x += 4000; sun.target.position.x += 4000;
  expect(cast(scene, instances)).toHaveLength(0);
  scene.remove(many);
  cast(scene, instances);
  expect(instances.group.children).toHaveLength(0);
});
it('restores the board when the pass throws', () => {
  const { scene, instances } = setup(), mesh = batch([[1000, -500], [1000, -500]]);
  scene.add(mesh); scene.updateMatrixWorld(true);
  expect(() => instances.during(scene, new Layers(), () => { throw new Error('lost'); })).toThrow('lost');
  expect(mesh.castShadow).toBe(true); expect(instances.group.visible).toBe(false);
});
it('leaves another scene to draw as it is, and keeps its own stand-ins', () => {
  const { scene, instances } = setup(), other = new Scene(), mesh = batch([[1000, -500], [9000, 0]]);
  scene.add(batch([[1000, -500], [9000, 0]])); cast(scene, instances);
  const [kept] = instances.group.children;
  other.add(mesh);
  expect(cast(other, instances)[0].mesh).toBe(mesh);
  expect(instances.group.children).toEqual([kept]);
});
