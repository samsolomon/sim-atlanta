/**
 * City's one sun shadow covers a box that follows the camera's target. At a low sun its sides ran
 * down wide views as two lines, darker between them (Sam, 2026-11-30). The strength now fades toward
 * the box's edges on both tiers, and on High the box also grows with the orbit distance.
 */
import { ShaderChunk } from 'three';

/**
 * City's sun carries this as `shadow.radius`, which asks the shader for the edge fade. Only the sign
 * is new: PCF (Low) samples the same points for a radius of -1 as for 1, PCF soft (High) ignores the
 * radius, and every other light's positive radius draws as before.
 */
export const EDGE_FADE_RADIUS = -1;

/** The end of three's `getShadow` (the directional and spot lookup), which the fade goes in front of. */
export const SHADOW_RETURN = 'return mix( 1.0, shadow, shadowIntensity );';

const FADE = `if ( shadowRadius < 0.0 ) {
			vec2 boxEdge = abs( shadowCoord.xy - 0.5 ) * 2.0;
			shadowIntensity *= ( 1.0 - smoothstep( 0.7, 1.0, max( boxEdge.x, boxEdge.y ) ) )
				* smoothstep( 0.0, 0.15, shadowCoord.z ) * ( 1.0 - smoothstep( 0.85, 1.0, shadowCoord.z ) );
		}
		`;

/** Put the fade in three's shadow chunk. Call before City compiles a lit material; repeats are no-ops. */
export function installShadowEdgeFade(): void {
  const chunk = ShaderChunk.shadowmap_pars_fragment;
  if (!chunk.includes(FADE)) ShaderChunk.shadowmap_pars_fragment = chunk.replace(SHADOW_RETURN, FADE + SHADOW_RETURN);
}

/** Half-width of the shadow box, metres. */
export const LOW_REACH_M = 520;
const NEAR_REACH_M = 700, WIDE_REACH_M = 1500;
/** The orbit distances (m) at which High's box starts to grow and reaches its widest. */
const NEAR_ORBIT_M = 1400, WIDE_ORBIT_M = 3000;
/** The box changes in steps, since each change redraws the shadow map and resizes its texels. */
const STEP_M = 200;

/**
 * The half-width to use now, given the one in use. Low keeps one size, to protect phone frame rates.
 * High grows it from 700 m close up to 1500 m on wide views, and only moves a step once the orbit
 * is well past the halfway point, so a zoom resting between steps does not flip it. With the sun
 * down there are no cast shadows to extend, and the box stays small.
 */
export function shadowReach(orbitM: number, sunElev: number, low: boolean, current: number): number {
  if (low) return LOW_REACH_M;
  if (sunElev <= -1) return NEAR_REACH_M;
  const grow = Math.min(1, Math.max(0, (orbitM - NEAR_ORBIT_M) / (WIDE_ORBIT_M - NEAR_ORBIT_M)));
  const wanted = NEAR_REACH_M + (WIDE_REACH_M - NEAR_REACH_M) * grow;
  if (Math.abs(wanted - current) <= STEP_M * 0.65 && wanted > NEAR_REACH_M && wanted < WIDE_REACH_M) return current;
  return NEAR_REACH_M + Math.round((wanted - NEAR_REACH_M) / STEP_M) * STEP_M;
}
