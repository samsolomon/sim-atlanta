import * as THREE from 'three';
import { createPrewarmer } from '../src/core/prewarm';

// Use separate materials for the real draw so a hit must come from the program
// cache. The two Lambert variants differ only in clipping.
function compare(limit: number) {
  const renderer = new THREE.WebGLRenderer();
  renderer.localClippingEnabled = true;
  const target = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const geometry = new THREE.BoxGeometry();
  const materials = [
    new THREE.MeshLambertMaterial(),
    new THREE.MeshLambertMaterial({ clippingPlanes: [new THREE.Plane(new THREE.Vector3(1,0,0))] }),
    new THREE.MeshBasicMaterial(),
  ];
  const meshes = materials.map(m => new THREE.Mesh(geometry, m));
  scene.add(new THREE.DirectionalLight(), ...meshes);
  const warmer = createPrewarmer(renderer, scene, camera, target.texture.type);
  const keys = () => new Set(renderer.info.programs!.map(p => p.cacheKey));
  const steps: number[] = [];
  while (steps.length < limit) {
    const count = keys().size;
    if (!warmer.paperStep()) break;
    steps.push(keys().size - count);
  }
  warmer.finishPaper();
  const before = keys();
  for (const mesh of meshes) mesh.material = mesh.material.clone();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const drawn = new Set(meshes.map(o => renderer.properties.get(o.material).currentProgram.cacheKey));
  const hits = [...drawn].filter(k => before.has(k)).length;
  warmer.dispose();
  geometry.dispose();
  for (const m of [...materials, ...meshes.map(o => o.material)]) m.dispose();
  target.dispose();
  renderer.dispose();
  return { steps, hits, misses: drawn.size - hits };
}

export function probe() {
  const { hits, misses } = compare(1);
  return { ...compare(10), cancelled: { hits, misses } };
}
