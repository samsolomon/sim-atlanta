import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { foldShadowClipPrograms } from './shadow-clip';

it('pads only stock unclipped BackSide shadow depth, keeping the draw and source material intact', () => {
  const draw = vi.fn<THREE.WebGLRenderer['renderBufferDirect']>();
  const renderer = {
    localClippingEnabled: true,
    renderBufferDirect: draw,
  } as unknown as THREE.WebGLRenderer;
  const restore = foldShadowClipPrograms(renderer);
  const camera = new THREE.PerspectiveCamera();
  const scene = new THREE.Scene();
  const shadowScene = null as unknown as THREE.Scene; // Three passes null for the depth draw.
  const mesh = new THREE.Mesh();
  const depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide, depthPacking: THREE.RGBADepthPacking });
  const depthDraw = () => renderer.renderBufferDirect(camera, shadowScene, mesh.geometry, depth, mesh, null);

  depthDraw();
  const padded = draw.mock.calls[0][3];
  expect(draw.mock.calls[0]).toEqual([camera, null, mesh.geometry, padded, mesh, null]);
  expect(padded.side).toBe(THREE.BackSide);
  expect(padded.clipShadows).toBe(true);
  expect(padded.clippingPlanes).toHaveLength(4);
  expect(padded.clippingPlanes!.every(plane => plane.distanceToPoint(new THREE.Vector3(0, -1000, 0)) > 0)).toBe(true);
  expect(depth.clippingPlanes).toBeNull();

  renderer.renderBufferDirect(camera, scene, mesh.geometry, depth, mesh, null);
  expect(draw.mock.lastCall?.[3]).toBe(depth);
  mesh.customDepthMaterial = depth;
  depthDraw();
  expect(draw.mock.lastCall?.[3]).toBe(depth);
  mesh.customDepthMaterial = undefined;
  depth.clipShadows = true;
  depth.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)];
  depthDraw();
  expect(draw.mock.lastCall?.[3]).toBe(depth);

  const dispose = vi.spyOn(padded, 'dispose');
  restore();
  expect(renderer.renderBufferDirect).toBe(draw);
  expect(dispose).toHaveBeenCalledOnce();
});
