# Low R16 release proof

A production build using `web/scripts/tiles/candidate.config.ts` requires the exact measured Low R16 proof for the data it will ship. A missing proof, changed input or fingerprint, or mismatched measurement stops the build before bundling. Run `pnpm data:bake` with the release data and build flags, then retry. If a fresh measurement still differs, inspect the bake before staging the release. The admission limits are unchanged.

Development strip builds warn and keep the original reservation. A fresh worktree must generate data with `pnpm data` before building a production strip. The normal strip-off app build has no R16 proof requirement, and the candidate regression test creates its own data in a temp directory.

`pnpm test:release` verifies the staged proof after CI regenerates the data and bakes it. The release staging check on the built driver remains a separate check that the packed default made it into the bundle.
