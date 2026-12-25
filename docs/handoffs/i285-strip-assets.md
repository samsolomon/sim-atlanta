# Strip asset contract · 2026-12-25

Tile worker, branch `i285-strip-assets`, based on `0d30062bc`. Step 1 only. The flag stays off. The coordinator owns the review and any future enablement. No City import, Worker handler, shader, texture, budget or default deployment change.

## Build a candidate outside the site

Use Node 24. LOOK holds look.json and tiles/ from the tile bake. STRIP holds strip.json and strip/ from the matching strip bake. Use the corresponding City data. OUT must be new. Keep PIN outside OUT. The packager writes only to the staging tree and prints the pair of index references to stdout.

    node --test tools/strip-assets.test.mjs
    node tools/strip-assets.mjs "$LOOK" "$STRIP" web/public/data "$OUT" > "$PIN"

The application that eventually consumes the pair must pin it as a unit. Never put a mutable pointer under the immutable prefix. Stage all referenced packets first and merge the generated header rule with any future site rules. Both indices must have the same input release. Output is reproducible with the same inputs. Missing files, mismatched backing or invalid ranges abort before rename.

- Fetch the pinned look and strip indices together on strip start. The old 825,663 B look becomes 48,555 B JSON, 13,905 B at gzip level 6. The strip index is 121,080 B JSON, 40,399 B at gzip level 6. Hot alternatives, L1–4 and the reservation audit stay offline.
- Reuse City's already fetched board, east and south placeholder bytes. Compare after inflation because gzip metadata differs. Pass each original decoded buffer to readStyles before applying the matching paint. At gzip level 6, fetch only for active groups, board 6,424 B, east 22,992 B and south 404 B. All three together add 29,820 B. If a group is absent, leave ordinary City backing in place.
- The A16 decision is path A. Native JSON indices and style shards and base64 JSON geometry, shared indices and overview use SHA-256 filenames ending in `.json`. L6/L5 and compact tiles retain existing gzip payloads in `.bin` for their tile decoder. Paint stays `.png`. No custom Content-Type or Content-Encoding. The browser handles negotiated HTTP compression. Verify the static body returned by fetch, then verify unpacked geometry against its original layout hash. Overview offsets still use that original hash.
- The standalone reader calls the publication callback only after all siblings verify and the signal is still live. A 404, truncation or stale hash rejects the group. Keep the existing far form until the renderer has prepared and mounted the replacement. Later integration still needs a scene ownership guard, request deadlines, reservation for simultaneous input and decoded storage, and cancellation tests on a real scene. This step tests the handoff boundary without changing City.

## Measurements

Low day arrival request list from the cold east-s1 to Lenox study, 55 packet bodies. One local Chrome with fresh HTTP responses per option, six concurrent fetches per batch, five repetitions at each CPU rate. Compare only the additional codec, leaving existing PNG and tile-gzip consumers unchanged. HTTP gzip used a static JSON base64 string and a precomputed Content-Encoding response on loopback. Browser-native HTTP inflation is included in elapsed time. The local server simulates successful compression, which deployment cannot guarantee. Decode is the median sum of post-fetch decode durations, including overlapping awaits. Elapsed is median wall time through SHA-256 checks. Gap is worst animation-frame interval over five trials. All times in ms.

| Delivery | Body B | Decode 1× / 6× | Elapsed 1× / 6× | Gap 1× / 6× |
|---|---:|---:|---:|---:|
| Existing | 5,361,826 | 0 / 0 | 26.6 / 41.0 | 23.9 / 25.8 |
| HTTP gzip JSON | 3,374,119 | 2.7 / 10.3 | 32.6 / 52.8 | 24.8 / 28.5 |
| Baked gzip | 3,223,120 | 53.9 / 298.6 | 34.6 / 99.3 | 36.5 / 34.3 |

Path A removes the additional bake-time gzip and DecompressionStream path. The old wire-hash mismatch diagnostic no longer applies. Test the actual host before release with gzip, zstd and identity requests. Confirm JSON MIME, cache lifetime, and identical decoded hashes. Check that PNG and tile bytes reach the consumer intact. Negotiated zstd sizes for these packets are unknown.

The revised packet replay ran 59 requests (two indices, three style shards and 54 other arrival bodies), **6,859,123 B** before HTTP compression and **3,416,885 B** with simulated gzip level 6. Median elapsed 32.0 / 64.6 ms, worst gap 23.2 / 28.5 ms at 1× / 6×. No recorded long task. This excludes City traffic, pin, headers, rendering and device network latency. All 416 staged bodies passed reader verification.

### Evidence

The measurements come from local report scripts, separate from the committed fixture tests. The original `bench.mjs` produced the 55-body comparison table. The original `replay.mjs` and staged tree measured the retired baked-gzip proposal (look 48,279 / 14,026 B, strip 118,804 / 40,543 B, three style bodies 6,424 / 22,992 / 404 B, 3,277,191 B replay, 416 files totalling 53,573,268 B, largest 2,826,570 B). The updated `path-a/replay.mjs` measured the revised indices, styles and 59-request replay, verified the stored-body filename hashes, counted 416 files and checked the largest against 25 MiB. The paired `off.sh` and `seed.mjs` checks supplied the transport fingerprint, build hashes and startup request lists below. The Node tests use a reduced 23-file fixture with distinct contents, repeat staging across a clock change, check every hashed name and packet kind, test the 600-component overrun and simulate a missing old release.

## Deployment

Each deploy ships only its own assets. If an old tab requests a missing packet, it falls back to the far view. Reloading restores detail from the current release.

- Verified [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) and [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) on 2026-12-25. Workers Free allows 20,000 files per version and 25 MiB per file. The project keeps its 17,000 file guard. The staged tree has 416 assets totalling 128,110,998 B, largest 4,671,138 B, plus 65 B of _headers configuration. R76's 492 packaged files plus these assets would be 908 files before any future chunks. Count the real union before release.
- Wrangler serves static assets first outside /api/*. The site currently has no public _headers. The staged rule sets one year public immutable caching only under /strip/v1/* with SHA-256 filenames. Verify deployed headers and decoded bytes under each negotiated encoding in staging. No per-request server processing is needed.
- Paired off builds ran pnpm --filter web build:app before share generation on identical local data. All 204 relative paths and SHA-256 hashes matched, with transport ec1fd6d0d6f3d546 on both. No strip packet, look.json, header rule or extra JS shipped. Pinned east-s1 day, seeded radio, cache off, 16 seconds, 384 × 692 at DPR 2.8125. Both arms had the same 93 successful request paths and sizes per tier, 17,998,930 B Low and 18,861,760 B High.
- No new bake or A16 gate is triggered by the offline tool itself. Moving code into web/src changes the transport fingerprint and requires pnpm data:bake, pnpm build and the A16 gate. Flag-on approval, actual startup scheduling and end-to-end fault checks wait for the runtime port.
- #1221 remains the visual baseline. Its compact fragments and coverage paint are carried through unchanged. Far-tree calibration, pale-area review, the S10/S11 1.5 texel/m choice and its extra 23.7 MiB with mipmaps, matched night sheets and the A16 tile comparison are separate acceptance work. Transfer savings do not repay texture memory.
