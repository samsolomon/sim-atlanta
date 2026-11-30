/**
 * City's one sun shadow covers a box that follows the camera's target. At a low sun its sides ran
 * down wide views as two lines, darker between them (Sam, 2026-11-30). The strength now fades toward
 * the box's edges on both tiers, and on High the shadows also reach farther as the orbit grows.
 */
import { ShaderChunk, type DirectionalLightShadow } from 'three';

/**
 * City's sun carries `shadow.radius` negative, which asks the shader for the edge fade, and its size
 * says how much of the box the fade spans (1 = all of it). Only City does this: PCF (Low, always -1)
 * samples the same points for a radius of -1 as for 1, PCF soft (High) ignores the radius, and
 * every other light's positive radius draws as before.
 */
export const EDGE_FADE_RADIUS = -1;

/** The end of three's `getShadow` (the directional and spot lookup), which the fade goes in front of. */
export const SHADOW_RETURN = 'return mix( 1.0, shadow, shadowIntensity );';

const FADE = `if ( shadowRadius < 0.0 ) {
			vec2 boxEdge = abs( shadowCoord.xy - 0.5 ) * 2.0 / - shadowRadius;
			shadowIntensity *= ( 1.0 - smoothstep( 0.7, 1.0, max( boxEdge.x, boxEdge.y ) ) )
				* smoothstep( 0.0, 0.15, shadowCoord.z ) * ( 1.0 - smoothstep( 0.85, 1.0, shadowCoord.z ) );
		}
		`;

/** Put the fade in three's shadow chunk. Call before City compiles a lit material; repeats are no-ops. */
export function installShadowEdgeFade(): void {
  const chunk = ShaderChunk.shadowmap_pars_fragment;
  if (!chunk.includes(FADE)) ShaderChunk.shadowmap_pars_fragment = chunk.replace(SHADOW_RETURN, FADE + SHADOW_RETURN);
}

/** Half-widths, metres. */
export const LOW_REACH_M = 520, NEAR_REACH_M = 700;
const WIDE_REACH_M = 1500;
/** The sun elevation (degrees) below which City's sun casts nothing: its amber twilight light starts
 * here, so the box must not shrink sooner or a lit view would snap. */
const SUN_OUT_DEG = -3;
/** The orbit distances (m) at which High's shadows start to reach farther and reach farthest. */
const NEAR_ORBIT_M = 1400, WIDE_ORBIT_M = 3000;
/** The drawn box changes in steps, since each change redraws the shadow map and resizes its texels. */
const STEP_M = 200, SLACK_M = 50;

/**
 * How far from the box's centre shadows should reach now. Low keeps one size, to protect phone frame
 * rates. High grows smoothly from 700 m close up to 1500 m on wide views, so a zoom never changes a
 * shadow's strength in a jump. With the sun down there are no cast shadows to extend.
 */
export function shadowReach(orbitM: number, sunElev: number, low: boolean): number {
  if (low) return LOW_REACH_M;
  if (sunElev <= SUN_OUT_DEG) return NEAR_REACH_M;
  const grow = Math.min(1, Math.max(0, (orbitM - NEAR_ORBIT_M) / (WIDE_ORBIT_M - NEAR_ORBIT_M)));
  return NEAR_REACH_M + (WIDE_REACH_M - NEAR_REACH_M) * grow;
}

/** The half-width to draw, given the reach wanted and the box in use: never smaller than the reach,
 * and one with room to spare is kept until it is a step and a little more too wide. */
function boxFor(reach: number, current: number): number {
  if (reach > NEAR_REACH_M && reach <= current && current - reach < STEP_M + SLACK_M) return current;
  return NEAR_REACH_M + Math.ceil((reach - NEAR_REACH_M) / STEP_M) * STEP_M;
}

/**
 * Fit the sun's shadow to this frame: the drawn box (returned; redraw the map when it changes) and
 * the fade's span inside it. `box` is the half-width in use.
 */
export function stepShadowBox(shadow: DirectionalLightShadow, orbitM: number, sunElev: number, low: boolean, box: number): number {
  const reach = shadowReach(orbitM, sunElev, low);
  const next = low ? LOW_REACH_M : boxFor(reach, box);
  const camera = shadow.camera;
  if (camera.right !== next) {
    camera.left = camera.bottom = -next;
    camera.right = camera.top = next;
    camera.updateProjectionMatrix();
  }
  shadow.radius = EDGE_FADE_RADIUS * (reach / next);
  return next;
}
