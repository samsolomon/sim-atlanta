# Tile admission experiment · #1157 and #1076

Studio lead owns integration. Stacked on draft #1221 at `add838a82`.
Keep off by default. Nothing here opens the strip or changes the production bundle.

Run the [comparison bake and build](i285-tile-2.md#reproduce) from an empty
scratch directory. With the listener verified and under the timed Studio lock,
run the following from the repository root.

```sh
node web/scripts/tiles/cuts.mjs "$I285_TILES/cuts" http://127.0.0.1:5522
```

Each tier starts at Cherokee and backs out to 3 and 10 km. The control,
one Worker and two Workers all use existing City materials. No forced uploads.
The runner records nine stable samples, takes a PNG, collects renderer calls by
pass and category with `captureDraws`, and closes each disposable Chrome by PID.
The experiment keeps the existing visitor paths unchanged. Never serve these
comparison files as release assets.

L6 finishes before L5 and detail. The upper packets remain CPU data here.
A projected cut ranks the row fragments. Their shared strip compacts the
visible index ranges while keeping the original wall layout, landmark masks
and complete join indices. On a denied detail request City retains the
coarse form. Details can be softened only when that parent is available.
The diagnostic `window.tileAudit` records the proposed cut, held forms, pending
count, omitted triangles, rejected bytes, reason and first City colour from
navigation. First colour measures the existing City reveal. It does not mean
all detail is present.

The tile limits cover the experiment's selection. Account for both copies
while the row is built, CPU arrays, GPU upload, RGBA8 mips and the coarse
parents. Worker JSON costs use four times the uncompressed size. Reserve
allowances for agents, post passes and shadows. These allowances are estimates.
They do not replace measured scene, heap, draw or device gates. The existing
City renderer still owns mounted near areas, vehicles and landmark lighting.

## Flag-off measurements

The normal Vite output matched the main control byte for byte. The PNG pairs
differed above 24 in 4,260 default, 84 traffic and 999 Christmas pixels.
These are separate browser launches. Draws, triangles and programs matched
within each pair, at 161 / 4,428,698 / 97, 80 / 1,624,113 / 97 and
77 / 1,526,313 / 82 respectively. No new shipped files.

High east walk in MiB | Main peak | Head peak | Main after GC | Head after GC
---|---:|---:|---:|---:
1 | 454 | 440 | 424 | 423
2 | 446 | 455 | 424 | 424
3 | 454 | 449 | 424 | 423
Median | 454 | 449 | 424 | 423

Every High pair settled with 97 programs, 85 calls and 3,198,453 triangles.
Low walk after GC was 336 / 329 / 329 MiB in December, April and July.
Low seams measured 169.3 / 198.2 MiB geometry and 322 / 356 MiB heap
(settled and peak). These are controls for the unchanged production build.

## Comparison observations

[Matched cuts](../log/i285-tile-pr3/cuts.jpg) and [pass and category counts](../log/i285-tile-pr3/counts.md).
One and two Workers returned the same counts on both tiers. First colour
ranged from 1.16 to 1.28 seconds, a single trial per configuration.
No candidate introduced a program. The first Low run discarded a stale
9,751,408 byte S9 reservation and recovered detail at the next stop.

All whole-frame counts at 3 and 10 km were within 1.3% of control. The
untagged group fell from 44,798 to 22,331 triangles at 10 km as the index
filter skipped 46,601 triangles in the detailed geometry. This exceeds
20% in that group. At 3 km the sharp maps still add two draws. The white
placeholders are shared with the control. Do not roll out on this evidence.

The first review found two recovery defects. Keep tree dots on the coarse
map and give denied or softened detail another chance when visible. The
old program counter also attributed unrelated compiles during downloads to
S11. Track the actual draw callbacks and compare with City. The traffic
update refreshes the camera matrix before culling.
