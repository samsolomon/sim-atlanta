import type { Camera, DirectionalLight, WebGLRenderer } from 'three';

/** Gate the actual depth pass, including requests made by prewarm and diagnostics. */
export function gateSunShadows(
  shadowMap: WebGLRenderer['shadowMap'], sun: DirectionalLight, view: Camera, onUpdate: () => void,
) {
  const render = shadowMap.render;
  let refreshSun = false;

  shadowMap.render = function (lights, scene, camera) {
    if (!lights.includes(sun)) {
      render.call(this, lights, scene, camera);
      return;
    }

    if (sun.intensity === 0) {
      refreshSun = true;
      // Keep the light and its map attached so the material program keys stay stable.
      if (lights.length > 1) render.call(this, lights.filter(light => light !== sun), scene, camera);
      return;
    }

    // A scratch render must not consume the refresh for the visitor's camera.
    if (camera === view && shadowMap.enabled) {
      if (refreshSun) {
        shadowMap.needsUpdate = true;
        refreshSun = false;
      }
      if (shadowMap.autoUpdate || shadowMap.needsUpdate) onUpdate();
    }
    render.call(this, lights, scene, camera);
  };
}
