import * as THREE from 'three';
import { BOX_GLSL, boxUniforms, HEIGHT_MIN, HEIGHT_PER_WIDTH, setBox } from '../vignette/weather-box';

/** The unsized box, m: its width, and the most its height reaches (city/depth-range.ts counts on it). */
const BOX = 2400, HEIGHT = 500;

/** Slow drifting flakes, held in the world around the view, with no per-frame geometry uploads. */
export class Snow {
  readonly mesh: THREE.Points;
  private material: THREE.ShaderMaterial;
  constructor(count: number) {
    const points = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) points.set([(Math.random() - 0.5) * BOX, Math.random() * HEIGHT, (Math.random() - 0.5) * BOX], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uDpr: { value: 1 }, ...boxUniforms(BOX) },
      vertexShader: /* glsl */ `
        uniform float uTime, uAmount, uDpr;
        uniform vec3 uCenter;
        varying float vAlpha;
        ${BOX_GLSL}
        void main() {
          float seed = fract(sin(position.x * 12.9898 + position.z * 78.233) * 43758.5453);
          vec2 scale = weatherScale(fract(sin(position.x * 39.346 + position.z * 11.135) * 24634.6345));
          float width = uBox * scale.x, height = min(${HEIGHT}.0, max(${HEIGHT_MIN}.0, ${HEIGHT_PER_WIDTH} * width)), floorY = uCenter.y - 10.0;
          vec2 sway = vec2(sin(uTime * 0.4 + position.z) * 5.0, cos(uTime * 0.3 + position.x) * 4.0);
          vec3 p;
          p.xz = weatherWrap(position.xz * scale.x + sway, uCenter.xz, width);
          p.y = floorY + mod(position.y * (height / ${HEIGHT}.0) - uTime * (5.0 + seed * 4.0) - floorY, height);
          vAlpha = step(seed, uAmount) * 0.8 * scale.y * weatherRim(p.xz, uCenter.xz, width);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.5 + seed * 1.5) * uDpr;
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float a = (1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5))) * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(0.94, 0.96, 1.0, a);
        }`,
    });
    this.mesh = new THREE.Points(geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  /** `distance`: the orbit distance, which sizes the box (weather-box.ts). */
  update(time: number, center: THREE.Vector3, amount: number, dpr: number, distance: number) {
    setBox(this.material.uniforms, distance);
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uCenter.value.copy(center);
    this.material.uniforms.uAmount.value = amount;
    this.material.uniforms.uDpr.value = dpr;
    this.mesh.visible = amount > 0.01;
  }
}
