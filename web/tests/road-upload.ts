import * as THREE from 'three';
import { StripRoad, type RoadPacket } from '../src/city/tiles/strip-road';
import type { Row } from '../src/city/tiles/packets';

// Run inside Chrome with a real renderer. Two squares of road: a sharp list covers each square, a far list half of it.
const squares = ['0/41/27', '0/41/28'], n = 8;
const at = squares.map(key => { const [, i, j] = key.split('/').map(Number); return [800 * i - 30600, 800 * j - 32100]; });
const rows = squares.map((key, k) => ({ key, coverage: [at[k][0], at[k][1], at[k][0] + 800, at[k][1] + 800] }) as Row);
const spec: RoadPacket = { hash: '', bytes: 18 * n + 2 * 9 * 2, vertices: n, runs: squares.map(key => ({ key, near: 6, far: 3 })) };
function packet() {
  const data = new ArrayBuffer(spec.bytes);
  new Float32Array(data, 0, 3 * n).set(at.flatMap(([x, z]) => [x, 0, z, x, 0, z + 800, x + 800, 0, z + 800, x + 800, 0, z]));
  new Int8Array(data, 12 * n, 3 * n).set(Array.from({ length: n }, () => [0, 127, 0]).flat());
  new Uint8Array(data, 15 * n, 3 * n).fill(200);
  new Uint16Array(data, 18 * n).set([0, 1, 2, 0, 2, 3, 0, 1, 2, 4, 5, 6, 4, 6, 7, 4, 5, 6]);
  return data;
}

export async function probe() {
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setSize(200, 200);
  const scene = new THREE.Scene(), [x, z] = at[0];
  const camera = new THREE.OrthographicCamera(-900, 900, 900, -900, 1, 3000);
  camera.position.set(x + 400, 1000, z + 800);
  camera.up.set(0, 0, -1);
  camera.lookAt(x + 400, 0, z + 800);
  const road = new StripRoad(spec, packet(), rows, new THREE.MeshBasicMaterial({ vertexColors: true }));
  scene.add(road.mesh);
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context');
  if (!ext) throw Error('WEBGL_lose_context unavailable');
  const next = (name: string) => new Promise<void>(resolve => renderer.domElement.addEventListener(name, () => resolve(), { once: true }));
  const look = () => {
    renderer.render(scene, camera);
    const pixels = new Uint8Array(200 * 200 * 4);
    gl.readPixels(0, 0, 200, 200, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let lit = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 50) lit++;
    return { lit, error: gl.getError(), kept: Object.values(road.mesh.geometry.attributes).reduce((sum, a) => sum + a.array.byteLength, 0) };
  };
  const near = () => road.update(x + 400, z + 800, 300), far = () => road.update(x + 400, z + 800, 2000);
  try {
    const first = look();
    near(); const sharp = look();
    far(); const again = look();
    const lost = next('webglcontextlost');
    ext.loseContext();
    await lost;
    road.lost();
    const restored = next('webglcontextrestored');
    await new Promise(resolve => setTimeout(resolve, 100));
    ext.restoreContext();
    await restored;
    const empty = look();
    road.restore(packet());
    const back = look();
    near();
    return { first, sharp, again, empty, back, sharpBack: look() };
  } finally { road.mesh.geometry.dispose(); renderer.dispose(); }
}
