# Private strip runtime · step 2 · 27 December 2026

Codex owns integration. Refs #1259 #1255 #1157 #1076. The public switch remains off. This records the isolated step 2 runtime. For the stacked City integration see [port-camera](port-camera.md).

## Boundary for the next builder

The v1 bytes and pin are unchanged. Use [the asset handoff](i285-strip-assets.md) and tools/strip-assets.mjs. The pair is a schema 1 object with look and strip references, each with hash and bytes. The release must equal the strip's prior. One StripRuntime owns one copied pin, Selection and scene lifetime. Use a fresh runtime for a fresh scene. Never refresh one index separately. Keep the pin outside the immutable prefix. A missing immutable object expires the reader. Leave the last drawable group in place until reload.

Only the existing v1 geometry fits this reader. The 36 rows retain 800 m cells with a 500 m east edge. Position and UV are normalized Uint16, normal is normalized Int8, color is normalized Uint8, aStyle is raw Int8, aBase is raw Int16. Triangle indices are unsigned 16 or 32 bits. Shared land indices are unsigned 16. The overview addresses decoded layout hashes. Each embedded slice is verified independently. No road-specific field or new material was added.

The caller supplies a root, borrowed mass material, private paint slots from its existing pool and an asynchronous detached upload. Copy each bitmap before returning its slot and release it on disposal. Keep every slot private until publication. Base installs the parent set. Select installs a whole nearby or overview group, leaving the previous group on failure. A superseding move cancels unfinished children. If still draining, retry after release. Layer returns transferred compact or upper arrays for the host's existing batches. Styles checks the original inflated placeholder buffer. Keep host and near costs on the same selection ledger. The step 3 host must account for its own baseline and simultaneous replacements. Passing the standalone smoke does not certify that overlap.

## Reproduce

Use Node 24, matching City data and the two archive roots described in the asset handoff. Use an empty private output directory. **Run pnpm data:bake and rebuild** because the downtown transport fingerprint covers web/src. Register heavy commands under the Studio lock with a timeout.

    pnpm data:bake
    pnpm build
    node --test tools/strip-assets.test.mjs
    pnpm --filter web exec vitest run src/city/tiles
    node tools/strip-assets.mjs "$LOOK" "$STRIP" web/public/data "$OUT/staged" > "$OUT/pin.json"
    cp "$OUT/pin.json" "$OUT/staged/pin.json"
    CITY_STRIP_ROOT="$OUT/staged" pnpm --filter web exec vite build --config scripts/tiles/candidate.config.ts --mode runtime-test --outDir "$OUT/candidate"
    node web/scripts/tiles/runtime-smoke.mjs "$OUT/candidate" "$OUT/staged" "$OUT/pin.json"

The Low and High smoke renders detached geometry with plain test materials in private Chrome. It checks PNG decoding, one and four nearby leaves, overview, both upper levels, all eleven compact groups, all three backing checks and zero remaining renderer geometries and charges after teardown. No visitor-facing visual result is claimed. The four-leaf retained ledger was 26,311,180 B / 293,778 triangles / 44 draws Low and 43,065,880 B / 325,120 / 44 High. These are reservations, not measured heap or GPU totals.

For either the study strip.config.ts or the private candidate, append `&stripTrace=1` before navigation. Read window.stripTrace, sorted numerically by the first field since observer events arrive in batches. Times are page milliseconds. The array stops at 60,000 entries. Slice fields are effective deadline allowance, elapsed work, completion and row (or shared). Count rows in the build interval. Resource-end includes the path and start. Longtask includes duration where supported. For an east jump or a retry, align dispatch with the harness and successive east-s1 far requests, publication and visibility. For a direct return follow refusal, drain, reservation, decoded, turn, build, ticket and mounted. Keep the clean cost arm free of recording. The 8 ms maximum, camera scheduling and 10 s gate are unchanged.

The ordinary build has no entry, trace module or requests for the strip. Compare build:app and share HTML with matching transport input and fingerprint. Independent pnpm build runs also regenerate 35 nondeterministic JPEG previews. Compare transport after inflation, allowing only code and print to change. Use a fixed random seed for request comparisons because the radio chooses a cover at startup. Timed scene budgets and the A16 are step 4 work.
