import { BackSide, Mesh, MeshDepthMaterial, RGBADepthPacking, type Material, type WebGLRenderer } from 'three';
import { neverClip } from '../core/clip-planes';

/** Share City's four-plane PCF depth programs without changing the caster's color pass or culling. */
export function foldShadowClipPrograms(renderer: WebGLRenderer): () => void {
  const planes = neverClip(4);
  // Match Three's ownership of clipped depth materials. In particular, the boot placeholder
  // and temporary near worlds can release their depth programs when their source is disposed.
  const paddedBySource = new Map<Material, { depth: MeshDepthMaterial; dispose: () => void }>();
  function depthFor(source: Material) {
    const cached = paddedBySource.get(source);
    if (cached) return cached.depth;
    const depth = new MeshDepthMaterial({
      side: BackSide, depthPacking: RGBADepthPacking, clipShadows: true, clippingPlanes: planes,
    });
    const dispose = () => {
      source.removeEventListener('dispose', dispose);
      paddedBySource.delete(source);
      depth.dispose();
    };
    source.addEventListener('dispose', dispose);
    paddedBySource.set(source, { depth, dispose });
    return depth;
  }
  const draw = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    // Three passes a null scene to renderBufferDirect from WebGLShadowMap. Share only its stock
    // solid BackSide depth draws. Real clip planes and custom depth materials keep their path.
    if (scene === null && material instanceof MeshDepthMaterial && material.side === BackSide
      && material.depthPacking === RGBADepthPacking && renderer.localClippingEnabled
      && object instanceof Mesh && !object.customDepthMaterial && !material.wireframe
      && !material.map && !material.alphaMap && !material.displacementMap && material.alphaTest === 0
      && (!material.clipShadows || !material.clippingPlanes?.length)) {
      const source = Array.isArray(object.material) ? object.material[group.materialIndex] : object.material;
      material = depthFor(source);
    }
    draw.call(this, camera, scene, geometry, material, object, group);
  };
  return () => {
    renderer.renderBufferDirect = draw;
    for (const { dispose } of paddedBySource.values()) dispose();
  };
}
