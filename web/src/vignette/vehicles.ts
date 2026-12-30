import * as THREE from 'three';

declare const __CITY_STRIP__: boolean;

/** Plain van colours for the occasional non-white semi van, indexed from 1 (0 is white). */
export const VAN_PAINT = ['#2d4f7c', '#8e2a26', '#3f6b4a'];
/** About one semi van in seven is a plain colour; the choice rides on the slot's own draw. */
export function vanPaintIndex(threshold: number) {
  const u = (threshold * 977) % 1;
  return u < 0.86 ? 0 : 1 + Math.min(VAN_PAINT.length - 1, Math.floor(((u - 0.86) / 0.14) * VAN_PAINT.length));
}
const glslColor = (hex: string) => {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

/**
 * Shared vehicle material: paint from the instance colour, fixed glass/tyres/trim, and head
 * and tail lights that glow by `night` (road cars can light their own brakes).
 * Vertex kinds are paint (0), headlight (1), taillight (2), glass (3), fixed colour (4),
 * amber marker (5) and the City semi's trailer paint (6).
 */
export function vehicleMaterial(night: { value: number }, brakes = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shaderKey = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => shaderKey() + (brakes ? '-brakes' : '');
  m.onBeforeCompile = (sh) => {
    if (brakes) {
      // braking = lamp (0 or 1) + 2 × index, so per-instance variants need no attribute of their own: the
      // semi's van paint, or a pickup's alternate trim. A geometry with `aAlt` (rgb, kind + 10; see
      // packFaces) takes those colours and kinds when its index is set. Geometries without it read the
      // attribute's default (w 0 or 1), which the w > 9.5 guard ignores.
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float braking; attribute vec4 aAlt; varying float vBrake; varying float vVan;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBrake = mod(braking, 2.0); vVan = floor(braking * 0.5 + 0.25);\nif (vVan > 0.5 && aAlt.w > 9.5) { vKind = aAlt.w - 10.0; vRaw = aAlt.rgb; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBrake; varying float vVan;')
        .replace('#include <alphamap_fragment>', `if (vKind > 5.5 && vVan > 0.5) diffuseColor.rgb = vVan < 1.5 ? ${glslColor(VAN_PAINT[0])} : vVan < 2.5 ? ${glslColor(VAN_PAINT[1])} : ${glslColor(VAN_PAINT[2])};\n#include <alphamap_fragment>`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vKind > 1.5 && vKind < 2.5) totalEmissiveRadiance += vec3(3.6, 0.06, 0.01) * vBrake;');
    }
    sh.uniforms.uNight = night;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind;\nvarying float vKind;\nvarying vec3 vRaw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;\nvRaw = color.rgb;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vKind;\nvarying vec3 vRaw;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (vKind > 0.5 && vKind < 1.5) diffuseColor.rgb = vec3(1.0, 0.96, 0.82);
        else if (vKind > 1.5 && vKind < 2.5) diffuseColor.rgb = vec3(0.85, 0.08, 0.06);
        else if (vKind > 2.5) diffuseColor.rgb = vRaw;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (vKind > 0.5 && vKind < 2.5) totalEmissiveRadiance += diffuseColor.rgb * (0.12 + 1.6 * uNight);
        if (vKind > 4.5 && vKind < 5.5) totalEmissiveRadiance += diffuseColor.rgb * 1.6 * uNight;
        if (vKind > 2.5 && vKind < 3.5) totalEmissiveRadiance += vec3(0.0, 0.01, 0.02);`,
      );
  };
  return m;
}

/**
 * Let each instance fade by its `tripOpacity` attribute (an unset one reads 0 and hides the car).
 * The program key holds this patch's source, so road traffic and parked cars (city/parked-cars.ts)
 * must both patch here to share one program.
 */
export function fadeByTrip(material: THREE.Material, streetEdge = -1e8, freeway = false) {
  // Alpha hashing retains depth writing and avoids transparent instance sorting.
  material.alphaHash = true;
  const kit = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    kit(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tripOpacity; varying float vTripOpacity;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTripOpacity = tripOpacity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTripOpacity;')
      .replace('#include <alphahash_fragment>', 'diffuseColor.a *= vTripOpacity;\n#include <alphahash_fragment>');
    // Road and parked batches must share a program. Only an active street
    // layer overrides the sentinel. Negative opacity marks strip arterials in shared batches.
    if (typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__) {
      shader.uniforms.uFreeway = { value: freeway };
      shader.uniforms.uStreetEdge = { value: streetEdge };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uStreetEdge; varying float vHostCar; varying vec2 vStreetXZ;')
        .replace('vTripOpacity = tripOpacity;', 'vTripOpacity = abs(tripOpacity);\nvHostCar = step(uStreetEdge, instanceMatrix[3].z);\n' +
          'if (instanceMatrix[3].x < 1800.0 && instanceMatrix[3].z >= -6500.0) vHostCar = 1.0;\n' +
          'if (tripOpacity < 0.0) vHostCar = -1.0;\n' +
          'vStreetXZ = (instanceMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform bool uFreeway; varying float vHostCar; varying vec2 vStreetXZ;')
        // The same screen pixel must pass or fail on every face. Otherwise
        // the dark interior shows through holes in the roof. Keep survivors
        // opaque and tag them in the half-float target for the ink pass.
        .replace('diffuseColor.a *= vTripOpacity;', `
          bool handover = uFreeway && vHostCar >= 0.0 && vStreetXZ.x >= 1790.0 && vStreetXZ.y < -6330.0 && vTripOpacity < 0.999;
          if (handover) {
            float threshold = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
            if (vTripOpacity <= threshold) discard;
          } else diffuseColor.a *= vTripOpacity;`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (handover) gl_FragColor.a = -1.0;')
        .replace('#include <clipping_planes_fragment>', 'if (vHostCar > 0.5) {\n#include <clipping_planes_fragment>\n}' +
          ' else if (vStreetXZ.x > 3500.0 || vStreetXZ.y < -11300.0) discard;');
    }
  };
}

export const PAINT = ['#f4f2ee', '#f4f2ee', '#e9e9e7', '#2b2d31', '#1c1d20', '#8a9097', '#b8bcc0', '#a3322b', '#2d4f7c', '#5b7fa6', '#d9c9a3', '#3f6b4a', '#7a2f35'];
export const FLEET = ['#f4f2ee', '#d8dde2', '#b03a2e', '#2f5b8c', '#e2b23c', '#3d6b47'];
