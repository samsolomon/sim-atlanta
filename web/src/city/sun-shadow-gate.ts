import type { Camera, DirectionalLight, WebGLRenderer } from 'three';
import type { ShadowInstances } from './shadow-instances';

/** Gate the actual depth pass, including requests made by prewarm and diagnostics. */
export function gateSunShadows(
  shadowMap: WebGLRenderer['shadowMap'], sun: DirectionalLight, view: Camera, onUpdate: () => void,
  /** Draws the visitor's pass with fewer casters (shadow-instances.ts). The warm-up's own cameras need each batch itself, and so
   * would another light, as the stand-ins hold what is in the sun's box. */
  instances?: Pick<ShadowInstances, 'during'>,
) {
  const render = shadowMap.render;
  let refreshedOnce = false;
  let refreshSun = false;

  shadowMap.render = function (lights, scene, camera) {
    if (!lights.includes(sun)) {
      render.call(this, lights, scene, camera);
      return;
    }

    const visitor = camera === view && shadowMap.enabled;
    // Allow the requested boot pass to allocate the map and compile visible casters.
    // The comparison build can still defer it by leaving needsUpdate cleared.
    const boot = !refreshedOnce && visitor && (shadowMap.autoUpdate || shadowMap.needsUpdate);
    if (sun.intensity === 0) {
      refreshSun = true;
      if (!boot) {
        // Keep the light and its map attached so the material program keys stay stable.
        if (lights.length > 1) render.call(this, lights.filter(light => light !== sun), scene, camera);
        return;
      }
    } else if (visitor && refreshedOnce && refreshSun) {
      // A scratch render must not consume the refresh for the visitor's camera.
      shadowMap.needsUpdate = true;
    }

    if (visitor && (shadowMap.autoUpdate || shadowMap.needsUpdate)) {
      refreshedOnce = true;
      refreshSun = sun.intensity === 0;
      onUpdate();
    }
    if (instances && visitor && lights.length === 1 && sun.intensity > 0 && (shadowMap.autoUpdate || shadowMap.needsUpdate))
      instances.during(scene, camera.layers, () => render.call(this, lights, scene, camera));
    else render.call(this, lights, scene, camera);
  };
}
