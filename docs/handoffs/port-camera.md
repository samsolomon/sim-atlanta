# City strip camera · 27 December 2026

Codex owns the stacked candidate on samsolomon/port-camera from 98e2e9472. Refs #1259 #1255 #1157 #1076. The coordinator owns publication. Retarget after the runtime base merges. The public switch stays off. **Run pnpm data:bake and rebuild** for the transport fingerprint. No packet format, service, hosting or build-cap change.

## What the camera sees

[Low 2,200 m](../log/port-camera/low-2200.webp) · [1,600](../log/port-camera/low-1600.webp) · [800](../log/port-camera/low-800.webp) · [540](../log/port-camera/low-540.webp)
[High 2,200 m](../log/port-camera/high-2200.webp) · [1,600](../log/port-camera/high-1600.webp) · [800](../log/port-camera/high-800.webp) · [540](../log/port-camera/high-540.webp)

Both tiers look north at (1000, −6450), tilt 53°, day, on the Studio. No surveyed roads or new station service are included. The cover is intentionally coarser than the nearby scene. The private build uses the paired v1 mask for Map and City, the row height for the target, and a 12,800 m full-board span. It waits for one checked cover group before accepting strip destinations. If loading fails the scene keeps the old bounds and a northern link opens on Map at its destination. No late callback moves controls. The existing observer selects detail and yields R16 north of the join. An explicit return outranks that yield. City still owns the build queue, Follow, reversal and ordinary opening order.

One standby draw per leaf combines the existing skyline and sampled 192 px paint. The six southern cells use the overlap study's 10 m grid with 5 m borders, using v1 terrain. The other 30 use v1 coarse positions. No texture is created for these draws. All parents remain pinned, including hidden ones. A complete replacement hides just its own leaves. Dropping detail restores its backing synchronously. A fixed pin covers more destinations than the seven-leaf study and costs more at startup. Check transfer, startup, actual heap and GPU counters in step 4 before considering a release.

## Prices and evidence

The ledger prices CPU and GPU geometry, transient packet and image work, placeholder geometry, four east forms, their common map and the study allowances. City owns the existing stationary core. Near R16 reserves 53/118 MiB, 800k/1.6M triangles and 110 draws through both checks. East S1 may yield to a published far form or to its placeholder after the first failed retry or the existing 15 s escape. A reversal cancels permission. Camera-test mode records no history in City itself beyond the opt-in timing marks. The Studio harness samples projected ground from the real meshes. Camera-test controls and the projection entry are excluded from regular candidate builds.

The initial denser-cover run on the Studio recorded 3,002 sampled frames across seven trusted drags, Face north, two Back actions and the direct round trip. It restored (1000, −6400) to within a metre. No projected leaf was missing or duplicated, no visible standby was lost and bare share stayed zero. The Low history run peaked at 101,174,434 B, 1,487,191 triangles and 205 draws. High stopped views plus the return peaked at 215,615,066 B, 2,297,202 triangles and 204 draws. These are sampled selection charges. The renderer reported 97 programs at the four stopped High poses. This does not qualify full-scene or phone budgets. The 10 s phone return gate is unchanged.

## Reproduce locally

Use the [runtime inputs](port-runtime.md) and absolute paths. The pin stays outside the immutable prefix. Serve a disposable copy of the camera build at loopback with the staged strip directory alongside its index.html. Keep camera-test local. Use a fresh output directory for each run.

    pnpm data:bake
    pnpm build
    node tools/strip-assets.mjs "$LOOK" "$STRIP" web/public/data "$OUT/staged" > "$OUT/pin.json"
    cp "$OUT/pin.json" "$OUT/staged/pin.json"
    export CITY_STRIP_ROOT="$OUT/staged"
    pnpm --filter web exec vite build --config scripts/tiles/candidate.config.ts --mode camera-test --outDir "$OUT/camera"
    cp -R "$OUT/staged/strip" "$OUT/camera/"
    pnpm --filter web exec vitest run src/city/tiles tests/build-flags.test.ts scripts/tiles/replacement.test.mjs
    node web/scripts/tiles/port-camera.mjs "$ORIGIN" "$OUT/camera" "$OUT/results" low history

Run each mode separately with a 130 s timeout. Use shots and share at both tiers, plus history, follow, once, always and reverse on Low. Run missing and summerhill on Low to check a blocked strip link on Map and a partial backing over the still-mounted row during the dissolve. The reverse row remains in S1 and can project zero strip leaves. The harness asserts targets within one metre, moving bare at most 5%, settled zero, no lost standbys or holes, and selection ceilings. Inspect the saved trace for dispatch through mount. Use the Studio lock for each heavy job. Timed perf, the A16 kit, matched deployment and rollback qualification belong to step 4.
