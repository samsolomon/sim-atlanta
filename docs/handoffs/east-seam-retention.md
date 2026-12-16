# East walk heap retention after #991 · 2026-12-15

The Gulch worker owns `east-seam-retention` from `652089bd0`. The only code
change is the loop over adjacent east rows in `web/src/city/city.ts`.
Each pair still shares one undo action. Each row still gets its own
disposer, and either may unload first. The loop skips missing pairs and
pairs that did not change. Keep the seasonal ceilings as they are.

## What held S2

In fresh production Chrome visits, use the desktop High east walk
(`?view=city&q=high&t=2026-12-14T14:00:00-05:00&perf=run&motion=route:eastwalk&east=1&peak=1`).
After PERF_DONE, force GC and take a CDP heap snapshot. Both visits
reported R16 and S2 unloaded, with S1 and S3 still resident.

Before the change the resident S1 object `@2310859` retained its
`dispose` closure `@2310313`. The closure's context `@2310321` reached
`@2310511` and then `@7566087` through two V8 `previous` edges.
That outer scope held `added` (minified as `X`), Map `@2605097`.
Its table `@2605099` still paired `east-s2` with area `@2318823`.
The map survived because the nested `forEach` callback read `added`.
The direct loop reads it without that extra closure.

After the change the resident map `@494455` still contained S1 and S3.
No area map held S2. The count of objects with a `connectorBoard` fell
from 14 to 13. Snapshot ids are local to each recording.

## Reproduction

The Studio evidence is under
`~/Developer/ref/codex-batch/gulch-slab-on/retention/`. The heap snapshots
and the text exports stay off git. Compare the typed arrays in the street
bakes after decoding the headers. Only `code` and `print` change in the
headers. All 239 arrays per tier match byte for byte (5,795,264 Low and
9,736,208 High payload bytes with alignment).

The code fingerprint changes. Run `pnpm data:bake`, rebuild, compare the
share previews and redeploy for release. No new data download is needed.
The coordinator owns the merge.

On the same High walk in development, the probe intercepted the resident
map's `set` call and hashed each row's geometry attributes and indices
as the area mounted. Taking the hashes later can miss building buffers
after GPU upload. Names, order, typed-array formats, lengths and SHA-256
matched across 512 buffers and 80,380,997 bytes.

| Area | Buffers | Bytes |
| --- | ---: | ---: |
| R16 | 265 | 40,296,344 |
| S1 | 69 | 6,714,495 |
| S2 | 89 | 17,991,381 |
| S3 | 89 | 15,378,777 |

## Timed High east walk

Four pairs of production builds, each arm in a fresh Chrome process
under the timed Studio lock. The 30-second outside CPU means before
and after were 1.35% and 0.42%. The largest rolling mean in any pair
was 3.93%. Load averages were 1.63 and 1.36, with crawl CPU at zero.
All eight visits adopted their respective street bakes, started with the
full board, unloaded R16 and S2, and finished with S1 and S3 resident.

| Order | Main peak / after GC (MiB) | Fix peak / after GC (MiB) | Geometry peak both (MiB) |
| --- | ---: | ---: | ---: |
| Main, fix | 455 / 453 | 444 / 426 | 278.4 |
| Fix, main | 465 / 453 | 453 / 427 | 278.4 |
| Main, fix | 455 / 453 | 447 / 426 | 278.4 |
| Fix, main | 457 / 453 | 449 / 426 | 278.4 |
| Median | 456 / 453 | 448 / 426 | 278.4 |
