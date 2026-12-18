import * as THREE from 'three';
import { houseLod, watchHouseContext } from '../src/city/house-lod';
import { pickVehicle } from '../src/city/pick';
import { geometryBytes } from '../src/core/geometry-bytes';
import { geometryHash } from '../src/core/geometry-hash';

// Run inside Chrome with an actual renderer and a single reproducible house. A bus along
// the x axis is entirely behind its walls, then exposed by clipping the building away.
export async function probe() {
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(256, 256);
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
  camera.position.set(0, 2, 25);
  camera.updateMatrixWorld();
  const lod = houseLod({
    houses: [{ id: 'house', cls: 'house', floors: 2, h: 8, rings: [[[-6,-5],[6,-5],[6,5],[-6,5]]] }],
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, ground: () => 0, foundation: () => 0,
    near: () => undefined, far: () => undefined, roofUnits: 0, force: 'near',
  });
  scene.add(lod.group, new THREE.AmbientLight(0xffffff, 1));
  const canvas = renderer.domElement, stop = watchHouseContext(canvas, scene);
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) throw Error('WEBGL_lose_context unavailable');
  const tile = lod.tiles[0];
  const next = (name: string) => new Promise<void>(resolve => canvas.addEventListener(name, () => resolve(), { once: true }));
  const bus = [{ id: 'behind', x: 0, y: 0, z: -12, a: Math.PI / 2 }];
  const inspect = () => {
    tile.update(camera);
    const world = tile.nearWorld!;
    const house = world.group.children.find(o => o.userData.building) as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const g = house.geometry;
    const bytes = geometryBytes(house), hash = geometryHash(g);
    const sizes = () => ['aStyle','color','aBase'].map(key => g.getAttribute(key).array.byteLength);
    const before = sizes();
    renderer.render(scene, camera);
    renderer.render(scene, camera);
    const pixel = new Uint8Array(4);
    gl.readPixels(128, 128, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const pick = () => pickVehicle(128, 128, 256, 256, camera, new THREE.Group(), bus, [], [house]);
    const blocked = pick();
    house.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1,0,0), -10)];
    const exposed = pick();
    return { before, after: sizes(), blocked, exposed, pixel: [...pixel], error: gl.getError(),
      bytes, bytesAfter: geometryBytes(house), hash, hashAfter: geometryHash(g) };
  };
  try {
    const first = inspect();
    const lost = next('webglcontextlost');
    ext.loseContext();
    await lost;
    const invalidated = tile.nearWorld === null && tile.farWorld.group.visible;
    const restored = next('webglcontextrestored');
    await new Promise(resolve => setTimeout(resolve, 100));
    ext.restoreContext();
    await restored;
    return { first, invalidated, second: inspect() };
  } finally {
    stop();
    lod.dispose();
    renderer.dispose();
  }
}
