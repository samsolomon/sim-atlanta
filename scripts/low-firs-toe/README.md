# Reproduce the toe study

Run from the repository root on `samsolomon/low-firs-toe-exp`. The capture runner expects Node with WebSocket support, pnpm dependencies in each checkout, native Chrome and valid release data in each checkout's `web/public/data`. Stage the R73 and R72 release data from their respective `web/dist/data` directories. The two downtown bakes have different code fingerprints. Each capture requires the appropriate bake to be adopted.

```sh
git worktree add --detach .r72 b9d194e6b
pnpm install --frozen-lockfile
(cd .r72 && pnpm install --frozen-lockfile)
# Stage release data here before running either capture.
node scripts/low-firs-toe/capture.mjs r73 5491 stock sparse range night merge controls
node scripts/low-firs-toe/capture.mjs r72 5492 stock
TOE_LOCATION=ansley TOE_ONLY=phone node scripts/low-firs-toe/capture.mjs r73 5493 stock sparse range night merge
TOE_LOCATION=ansley TOE_ONLY=phone node scripts/low-firs-toe/capture.mjs r72 5494 stock
python3 scripts/low-firs-toe/sheets.py .toe/out docs/log/low-firs-toe --ansley
git worktree remove .r72
```

The sheet script requires Pillow. The capture writes raw PNG and JSON evidence to `.toe/out` by default. Choose an empty port from 5490 through 5499. Each runner verifies its own Vite listener and closes the Chrome instance it started. The probe loads through a temporary Vite config and leaves application source files untouched.

The night and range switches are fixed-camera prototypes. Night skips emitting the spiral geometry when the scene is fully day at tile build. Range tests the distance from the eye to the centre of each fir crown at tile build. A production implementation would need to update an already-resident tile when those conditions change. The separate batch uses the same facade material and one mesh for all spirals in each tile. The stock version already batches the spiral geometry into the underlying building mesh.
