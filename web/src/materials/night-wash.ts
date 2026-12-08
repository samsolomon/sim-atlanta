import { type MeshLambertMaterial, Vector4 } from 'three';

/**
 * A warm night wash where photographs show lit masonry or planting, with no scene lights. Each
 * vertex takes `aWash` of it; the surface keeps its own colour by day. One hook for every user, so
 * they share one shader program (first used on Auburn Avenue's churches).
 */
export function nightWash(material: MeshLambertMaterial, night: { value: number }) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uAuburnNight = night;
    shader.vertexShader = 'attribute float aWash; varying float vWash;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWash=aWash;');
    shader.fragmentShader = 'uniform float uAuburnNight; varying float vWash;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(.76,.32,.08) * vWash * uAuburnNight;');
  };
  return material;
}

/** Uplit tree crowns: leaf clumps inside `box` (min x, min z, max x, max z) warm from below at night.
 * An empty box lights nothing. */
type CrownBand = { box: { value: Vector4 }; base: { value: number } };
export type CrownWash = CrownBand & { raisedBed?: CrownBand };

export function crownWash(material: MeshLambertMaterial, wash: CrownWash, night: { value: number }) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      uCrownBox: wash.box, uCrownBase: wash.base, uCrownNight: night,
      uCrownBedBox: wash.raisedBed?.box ?? { value: new Vector4(1, 1, -1, -1) },
      uCrownBedBase: wash.raisedBed?.base ?? wash.base,
    });
    shader.vertexShader = 'varying vec3 vCrown;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
 vec4 crownAt = vec4(transformed, 1.);
 #ifdef USE_INSTANCING
 crownAt = instanceMatrix * crownAt;
 #endif
 vCrown = (modelMatrix * crownAt).xyz;`);
    shader.fragmentShader = 'uniform vec4 uCrownBox, uCrownBedBox; uniform float uCrownBase, uCrownBedBase, uCrownNight; varying vec3 vCrown;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 float crownIn = step(uCrownBox.x, vCrown.x) * step(vCrown.x, uCrownBox.z) * step(uCrownBox.y, vCrown.z) * step(vCrown.z, uCrownBox.w);
 float inBed = step(uCrownBedBox.x, vCrown.x) * step(vCrown.x, uCrownBedBox.z) * step(uCrownBedBox.y, vCrown.z) * step(vCrown.z, uCrownBedBox.w);
 float crownBase = mix(uCrownBase, uCrownBedBase, inBed);
 totalEmissiveRadiance += diffuseColor.rgb * vec3(.76,.32,.08) * crownIn * uCrownNight * .7 * clamp(1.1 - (vCrown.y - crownBase - 2.5) / 4.5, .2, 1.);`);
  };
  return material;
}

/** The same hook with nothing lit, for other leaf materials of this shape: left plain, they kept a
 * second program alive beside the crowns' one. */
export const unlitCrowns = (material: MeshLambertMaterial) =>
  crownWash(material, { box: { value: new Vector4() }, base: { value: 0 } }, { value: 0 });
