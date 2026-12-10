# Armour Yard black rectangle (release 45)

**Cause.** `terrain/surface-build.ts` draws each yield skirt in both windings. A triangular skirt (one end of the step doesn't drop) shares its three vertices between the two faces, so a vertex only they use sums to a (0, 0, 0) normal. three's vertex shader normalises it to NaN. At Armour the trigger is the rail cutting bed (`terrain/cutting.ts`) at about x 1197.9, z −6168.4: a 3 cm skirt, triangle 140650 of the High north ground, one pixel at (678, 357). High's bloom spreads that pixel into the block; `&nopass=bloom` removes it, the other passes don't.

**Since.** Latent since two-winding skirts arrived (028a9b110, 2026-11-22). Visible at this camera in releases 43 and 44; older releases were not checked.

**Fix.** One helper, `unitNormal`, gives a cancelled sum (0, 1, 0). It serves the full, sliced and local-carve builds, and the sync far mesh now uses `vertexNormals` instead of `computeVertexNormals`. Test: `terrain/ground-normals.test.ts`.

**Deploy.** `web/src/terrain` changed, so run `pnpm data:bake` and rebuild.

**Not done.** NaN from a zero normal on a non-ground mesh would do the same. The 92 frames showed none, but nothing guards other meshes.

Stills: `docs/log/armour-black/`.
