import { Color, type MeshLambertMaterial } from 'three';
import { WHITE_ALBEDO, WHITE_MODEL } from '../white-model';

// Borrow the top of the existing plinth. A faint 100 m grid gives the eye
// a reference while panning over paper, without another mesh or texture.
export function loadingGround(material: MeshLambertMaterial, seam: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.paper = { value: new Color(WHITE_MODEL).multiplyScalar(WHITE_ALBEDO) };
    shader.uniforms.seam = { value: seam };
    shader.vertexShader = 'varying vec2 boardXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nboardXZ = position.xz;');
    shader.fragmentShader = 'varying vec2 boardXZ; uniform vec3 paper; uniform float seam;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 cell = boardXZ / 100.0;
        vec2 edge = abs(fract(cell + 0.5) - 0.5) / max(fwidth(cell), vec2(0.00001));
        if (boardXZ.y < seam) {
          diffuseColor.rgb = paper * mix(0.78, 1.0, smoothstep(0.0, 1.2, min(edge.x, edge.y)));
        }`);
  };
}
