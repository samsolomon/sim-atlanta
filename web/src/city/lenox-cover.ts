import type { WebGLProgramParametersWithUniforms } from 'three';

// The two walks terminate the modelled rails. Follow still uses continuous
// truck poses under the scenic cover. Taller stock must not pierce the road.
const dx = .933, dz = -.36, x0 = 3088, z0 = -10128;
export const westWalk = -13.5, eastWalk = 12;
type Point = { x: number; z: number };
export const lenoxAcross = (x: number, z: number) => dx*(x-x0) + dz*(z-z0);

export function crossesLenox(a: Point, b = a) {
  if (a.z > -10000 && b.z > -10000) return false;
  const u = lenoxAcross(a.x,a.z), v = lenoxAcross(b.x,b.z);
  return Math.min(u,v) < eastWalk && Math.max(u,v) > westWalk;
}

// One patch for all City freight (including the shared boot templates).
// Clipping each fragment also handles long cars spanning both mouths in
// one draw without another instance batch, material or program variant.
export function clipLenox(shader: WebGLProgramParametersWithUniforms) {
  const varying = 'varying float vLenox;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
    vec4 stock = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      stock = instanceMatrix * stock;
    #endif
    vec2 worldXZ = (modelMatrix * stock).xz;
    vLenox = dot(worldXZ - vec2(${x0}.0, ${z0}.0), vec2(${dx}, ${dz}));
    #include <project_vertex>`);
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
    #include <clipping_planes_fragment>
    if (vLenox > ${westWalk} && vLenox < ${eastWalk}.0) discard;`);
}
