# Night-glow NaN guard (release 46)

`web/src/city/bloom-guard.ts` edits bloom's high-pass shader so a NaN or Inf texel reads as black. It follows the Armour block (`armour-black.md`).

- Verified in a production build in Chrome on the Studio (ANGLE Metal) with the pre-#949 ground code temporarily restored. Black pixels at the Armour camera, grade off: 814,917 without the guard, 1,197 with it. Not checked on other GPUs; if a driver drops `isnan`, test the exponent bits with `floatBitsToUint` instead.
- The bad pixel itself stays. Tilt-shift runs after bloom and can smear it a few pixels near the top or bottom edge, more in fog (not measured).
- High's glass panel blur reads the frame after bloom with no guard, so a bad pixel under a panel could show as a dark patch in its backing (inferred from the code, not tried).
- The East Portal vignette's bloom is not guarded.
- A three.js upgrade that changes the high-pass shader makes `guardBloom` throw, and `bloom-guard.test.ts` fail.
- Deploy: a normal web rebuild. No data or bake step beyond the release's usual one.
