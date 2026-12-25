# Strip asset contract · 2026-12-25

Tile worker, branch `i285-strip-assets`, based on `0d30062bc`. Step 1 only. The flag stays off. The coordinator owns the review and any future enablement. No City import, Worker handler, shader, texture, budget or default deployment change.

## Build a candidate outside the site

Use Node 24. LOOK holds look.json and tiles/ from the tile bake. STRIP holds strip.json and strip/ from the matching strip bake. Use the corresponding City data. OUT must be new. Keep PIN outside OUT. The packager writes only to the staging tree and prints the pair of index references to stdout.

    node --test tools/strip-assets.test.mjs
    node tools/strip-assets.mjs "$LOOK" "$STRIP" web/public/data "$OUT" > "$PIN"

The application that eventually consumes the pair must pin it as a unit. Never put a mutable pointer under the immutable prefix. Stage all referenced packets first, preserve old hashes across rollback and merge the generated header rule with any future site rules. Both indices must have the same input release. Output is reproducible with the same inputs and compressor. Missing files, mismatched backing or invalid ranges abort before rename.

- Fetch the pinned look and strip indices together on strip start. The old 825,663 B look becomes 48,279 B JSON, 14,026 B transferred. The strip index is 118,804 B JSON, 40,543 B transferred. Hot alternatives, L1–4 and the reservation audit stay offline.
- Reuse City's already fetched board, east and south placeholder bytes. Compare after inflation because gzip metadata differs. Pass each original decoded buffer to readStyles before applying the matching paint. Fetch only for active groups, board 6,424 B, east 22,992 B and south 404 B. All three together add 29,820 B. If a group is absent, leave ordinary City backing in place.
- L6/L5 and compact tiles retain their existing gzip payloads for the tile decoder. PNG stays encoded. Other packets use bake-time gzip level 6 when smaller. The optional wire reference identifies the stored body. Verify before DecompressionStream, then verify the original layout bytes. Overview offsets still use the original hash. Do not set HTTP Content-Encoding on these packets.
- The standalone reader calls the publication callback only after all siblings verify and the signal is still live. A 404, truncation or stale hash rejects the group. Keep the existing far form until the renderer has prepared and mounted the replacement. Later integration still needs a scene ownership guard, request deadlines, reservation for simultaneous input and decoded storage, and cancellation tests on a real scene. This step tests the handoff boundary without changing City.

## Measurements

Low day arrival request list from the cold east-s1 to Lenox study, 55 packet bodies. One local Chrome with fresh HTTP responses per option, six concurrent fetches per batch, five repetitions at each CPU rate. Compare only the additional codec, leaving existing PNG and tile-gzip consumers unchanged. HTTP gzip used a static JSON base64 string and a precomputed Content-Encoding response on loopback. Browser-native HTTP inflation is included in elapsed time. The local server simulates successful compression, which deployment cannot guarantee. Decode is the median sum of post-fetch decode durations, including overlapping awaits. Elapsed is median wall time through SHA-256 checks. Gap is worst animation-frame interval over five trials. All times in ms.

| Delivery | Body B | Decode 1× / 6× | Elapsed 1× / 6× | Gap 1× / 6× |
|---|---:|---:|---:|---:|
| Existing | 5,361,826 | 0 / 0 | 26.6 / 41.0 | 23.9 / 25.8 |
| HTTP gzip JSON | 3,374,119 | 2.7 / 10.3 | 32.6 / 52.8 | 24.8 / 28.5 |
| Baked gzip | 3,223,120 | 53.9 / 298.6 | 34.6 / 99.3 | 36.5 / 34.3 |

Baked gzip makes transfer predictable irrespective of MIME negotiation. It costs extra decode time. The longest individual decode was 5.5 / 29.1 ms versus 0.4 / 4.9 ms for JSON. None of the three options recorded a Long Tasks API entry of at least 50 ms. Revisit on device if decode holds up first sharp detail.

A second replay ran the staged reader, including both indices, all style shards and the other 54 arrival bodies. Total 59 requests, **3,277,191 B**, excluding pre-existing City traffic, headers and the pin. Median elapsed 35.4 / 116.0 ms, worst gap 23.0 / 28.3 ms and no recorded long task. This is a packet replay, without City rendering or device network latency. All 416 hashed bodies were read back and checked. Repeated staging matched byte for byte.

## Release checks

- Verified [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) and [static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/) on 2026-12-25. Workers Free allows 20,000 files per version and 25 MiB per file. The project keeps its 17,000 file guard. The staged tree has 416 assets totalling 53,573,268 B, largest 2,826,570 B, plus 65 B of _headers configuration. R76's 492 packaged files plus these assets would be 908 files before any future chunks or rollback set. Count the real union before release.
- Wrangler serves static assets first outside /api/*. The site currently has no public _headers. The staged rule sets one year public immutable caching only under /strip/v1/* with SHA-256 filenames. Verify deployed headers and absence of unexpected response encoding in staging. No per-request server processing is needed.
- Paired off builds ran pnpm --filter web build:app before share generation on identical local data. All 204 relative paths and SHA-256 hashes matched, with transport ec1fd6d0d6f3d546 on both. No strip packet, look.json, header rule or extra JS shipped. Pinned east-s1 day, seeded radio, cache off, 16 seconds, 384 × 692 at DPR 2.8125. Both arms had the same 93 successful request paths and sizes per tier, 17,998,930 B Low and 18,861,760 B High.
- No new bake or A16 gate is triggered by the offline tool itself. Moving code into web/src changes the transport fingerprint and requires pnpm data:bake, pnpm build and the A16 gate. Flag-on approval, actual startup scheduling and end-to-end fault checks wait for the runtime port.
- #1221 remains the visual baseline. Its compact fragments and coverage paint are carried through unchanged. Far-tree calibration, pale-area review, the S10/S11 1.5 texel/m choice and its extra 23.7 MiB with mipmaps, matched night sheets and the A16 tile comparison are separate acceptance work. Transfer savings do not repay texture memory.
