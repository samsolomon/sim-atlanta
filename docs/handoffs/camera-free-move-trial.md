# Free camera trial · 30 December 2026

Refs #1460. Startup worker on `samsolomon/camera-free-move`, based on `f9fddb398`. Coordinator owns review and the post-Buckhead phone gate. No change to the opening build. No Claude review before Wednesday 11:00.

## Try it

`CITY_FREE_CAMERA=1 pnpm dev` enables the trial. Restart without that variable to restore the current camera. There is no public URL switch. Try `/?view=city&clean&q=high&cam=1600,-6200,60,55,500&t=2026-12-29T14:00:00-05:00&speed=0`.

The camera projects onto enabled board rectangles. Selection, shadows, vehicles, the plinth and the streaming budget keep their existing coverage rules. A stopped pan continues to request the next parent. A late mount only adjusts height. When detail fails the existing notice offers Retry and the user can keep panning. If white also fails, the camera holds its last ground height over a potentially blank area. Drive and the Brookwood inspection shot keep their own placement.

The temporary markers in `city.ts` and `square-mosaic.ts` let the default Vite loader and street-bake fingerprint use identical source. Use the flag consistently for the enabled street bakes, strip proofs and build. Rebuild the bakes before shipping an enabled candidate. When retiring the flag, remove the markers and source filter together and consolidate the camera branches. No new server requests beyond normal map assets.

## Before enabling

The residency owner has no prerequisite for this branch. After the opening, verify the combined strip driver's return from East S1 to R16 when the target has already crossed and there is no pending camera jump. Confirm far coverage until near mount, bounded residency, and no eviction loop on a quick reversal. Check Summerhill and S11 too. Run A16 Join and South Follow including takeover, measuring boundary crossing separately from detail arrival, frame gaps and peak memory. No phone access or timed lock was used here.

## Build log draft

A white model can do more than fill a hole in a map. At Piedmont Heights the white ground put us at −59.95 metres relative to the scene origin. Detail put us at −57.60. Moving the eye and target up 2.35 metres together kept the same view and 500 metre orbit. Both graphics tiers made the round trips from R16 to East S1 and from Summerhill to S11. The Baker and Capitol drive cameras kept moving.

[High, before R16 mounted](../log/free-camera/r16-white.jpg) at the camera above.

## Verification at f7fd34fe0

Both `pnpm --filter web build:app` runs passed with TypeScript. The enabled build warned that the staged transport bakes were stale, as expected from its changed sources. The default build used the original bakes.

- Compared main and the default build with the same staged public data. All 207 Vite app files were independently built and identical by recursive byte comparison. Main also ran the share renderer. For the complete comparison I kept those 35 moving-scene JPEGs fixed and regenerated the 253 share pages with `writeSharePages`. All 495 files matched. SHA-256 of sorted relative filenames, each followed by a NUL and the raw SHA-256 of its content, was `647ee0aab149f994febc17457eb586bfc5c7470ecb7ed832d3e5071fde786f8b` for both directories. Independent JPEG renders were outside this comparison.
- With `CITY_FREE_CAMERA=1`, 158 unit and contract checks plus seven Chrome cases passed. With the flag off, 155 plus seven passed and the three feature-only unit checks skipped. Unit filters were `src/city/square-mosaic`, `src/city/placeholder.test.ts`, `src/city/stream/`, `src/city/strip-camera.test.ts` and `tests/build-flags.test.ts`.
- Chrome covered `camera-input`, `follow-north`, `link-target-tap`, `board-exterior` and `train-edge`. The enabled test held back the Summerhill height field and its white file separately. It also failed R16, retried, moved 100 m and verified the late mount left the new target alone. Follow crossed before the train's row mounted. Both a tap and an Auto graphics downgrade preserved the Brookwood link.
