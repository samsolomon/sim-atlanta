# Where northbound GA 400 meets the painted road

[![Before and after the landing from both sides at 150 m](high-day-150.webp)](high-day-150.webp)

[![The old motorway ink underneath the raised road disappears. The crossing roads and shadow remain.](span.webp)](span.webp)

**One offline approach.** The control draws the existing bridge over the original ground paint. The candidate clears only its strip of ink and connects the deck to the road over 42 m. Both use the same indexed bridge and six supports. The paired images isolate the ink on a single terrain layer. The old overlapping study grid is absent on both sides.

| Matched views looking north and south | Close, 40 m | Review, 150 m | Desktop opening, 1,287 m | Swap, 650 m |
|---|---|---|---|---|
| High daylight | [Pair](high-day-40.webp) | [Pair](high-day-150.webp) | [Pair](high-day-1287.webp) | [Four levels](high-swap.webp) |
| High full night | [Pair](high-night-40.webp) | [Pair](high-night-150.webp) | [Pair](high-night-1287.webp) | |
| Low daylight | [Pair](low-day-40.webp) | [Pair](low-day-150.webp) | [Pair](low-day-1287.webp) | [Four levels](low-swap.webp) |
| Low full night | [Pair](low-night-40.webp) | [Pair](low-night-150.webp) | [Pair](low-night-1287.webp) | |

The tie camera targets (2999.9, −7705, 266.55 NAVD88 m) at azimuth 24° or 204° from +z toward +x. Tilt is 52° with a 32° vertical field, or 32° with a 22° field at the [desktop opening distance](../../../web/src/city/opening-shots.ts). The 105 m crossing targets (2996, −7595, 262) at 110°/53°. The 650 m swap targets (2999, −7650, 265) at 25°/32°. Each panel crops the central 800 × 422 of a 960 × 600 frame. Standard study daylight and full-night lighting use the same camera. This lab uses City’s v1 geometry loader with Lambert materials. City’s grade, traffic, lamp system and live streaming are outside this test.

## The landing

The [two-lane survey](../../../pipeline/prototypes/ga400/README.md) follows [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) way 197131456 into 38985093. The deck comes from the existing kit and USGS B3 profile. The grade and width transition beyond it are estimates. The initial 60 m run ended beside a crossing ramp in the paint. The earlier grid row leaves the crossing legible.

* The rasterizer excludes raised roads from ground smoothing but still gives them motorway ink. Repaint the owned interval of Overture 2026-11-18.0 road fec3109a-3249-4e68-9dcf-c9291a532057 from land and the remaining ways. Keep the crossing roads. Replace the bed with one GroundYield via GroundSurface.carve, sample it back into the v1 grid and recompute local normals across x = 3000. Keep the shared indices. Pin the paint edges together at all three detail sizes.
* The kit ends at a drawn 268.00 m after quantization. The new pavement reaches 266.55 m at z = −7705. Two 3.55 m lanes and two 1.80 m shoulders carry through the tie. Markings fade over 16 m. A filtered pixel of paint starts under the toe and the painted width expands from 10.70 to 14 m over the next 60 m. At 40 m the raster is softer than the sharp mesh.
* [Decoded samples](samples.csv) cover 102 one-metre rows per tier, five points per row at the centre, lane limits and outside shoulders. All 210 tread probes per tier cleared the ground. The five seam steps measured 0 mm. The bridge and tie meet at three shared quantized points across the two leaves. Lowering the terminal terrain row by 25 mm in a scratch control tripped the 2 mm gate. The lower roads are paint. The six [registered crossings](../../../pipeline/prototypes/ga400/register.csv) clear the higher of the drawn ground and inferred lower surface by at least 8.75 m after a 0.95 m structural allowance. This is a point check.

## What it costs

Two local incremental bakes took **0.479 and 0.482 s** from input read through v1 index write, excluding compression analysis, probes and the separate 0.896/0.917 s Vitest exports. The two output directories matched byte for byte. Candidate index SHA-256 is `de70bf7cdff2bef18b78333ea3b3be872586523d4fbf366cc738d016c65cfcf9`.

The table compares both leaves combined against the frozen camera kit, except the two tie-only measurements which compare against the same bridge without the approach. Counts are bytes. Gzip level 6 is measured locally. Decoded means the packet body after HTTP decompression. PNG rows show PNG bytes, with unchanged RGBA allocation. The shared terrain index buffers and 192 px PNGs are unchanged. The overview embeds the coarse packets, so count the request path once.

| Packet | Gzip before → after | Decoded before → after | Δ decoded |
|---|---:|---:|---:|
| Ground | 295,615 → 295,600 | 548,370 → 548,370 | 0 |
| Coarse ground | 12,278 → 12,282 | 19,764 → 19,764 | 0 |
| Parent | 17,490 → 25,523 | 34,076 → 57,656 | +23,580 |
| Paint 512 | 308,084 → 307,429 | 307,956 → 307,302 | −654 |
| Paint 800 | 536,843 → 535,101 | 536,789 → 535,058 | −1,731 |
| Paint 1152 | 961,396 → 959,180 | 962,052 → 959,874 | −2,178 |
| Low mesh | 150,758 → 169,579 | 509,748 → 571,144 | +61,396 |
| ↳ Low tie only | 166,483 → 169,579 | 560,338 → 571,144 | +10,806 |
| High mesh | 274,669 → 294,014 | 998,562 → 1,059,954 | +61,392 |
| ↳ High tie only | 290,420 → 294,014 | 1,049,144 → 1,059,954 | +10,810 |
| Overview | 2,826,570 → 2,826,563 | 3,503,352 → 3,503,352 | 0 |
| Strip index | 30,318 → 30,385 | 97,548 → 97,555 | +7 |

**Step 3 changes the choice.** [Matched vertex detail and cover at 650 m](vertex.webp). The [camera port](../../handoffs/port-camera.md) pins the overview and bypasses stored parent packets. On these two leaves it samples the 192 px image at coarse vertices. The northbound road disappears into broad wedges in the lower left panel. In the lower right panel the offline lab uses the split parent in its place and keeps the same skyline. These two original parent batches contain ground only. The skyline stays in the one draw per leaf. Across both leaves the measured attribute and index arrays grew from 96,207 to 119,787 B and from 3,817 to 4,257 triangles. Two calls, two programs and one shadow texture stayed constant. Both tiers gave the same result. The upper row uses the port’s vertex sampling with the original ink on the left and the new approach on the right. The other comparison sheets use the textured lab path.

**Cheaper far form.** Preserve the 192 px overview for the textured path. For the vertex-only parent, split intersected faces along a simplified road band and interpolate the existing heights. The road stays visible as a flat silhouette. Coarse colour wedges remain at crossing roads. The measured parent adds 440 triangles, 23,580 decoded B and zero draws. Pricing a second copy for upload gives 47,160 B resident, or 70,740 B with another response copy. The earlier estimate was 240,000 B. These are incremental figures for one approach. For step 3 this would require selecting the split ground instead of the coarse sampler for these leaves, reserving the actual transfer and merge work, and testing the result through a real jump. The public and private runtimes are unchanged. The [previous trace](../../handoffs/ga400-overlap.md) cannot establish spare capacity for a new junction.

Chrome drew the two leaves in four calls for detail (Low 97,330 → 97,638 triangles and High 106,991 → 107,299), four for 512 px (Low mesh), four for the overview (3,817) and two for the parent (1,876 → 2,316). Detail adds 308 triangles above the bridge control or 1,826 over the bare kit. Matched frames used the same program and texture counts, at most three of each. The lab replaced both leaves together at every level. All return frames matched the outgoing PNGs exactly. This tests visual continuity, with no claim about cancellation, timing or heap in City.

Keep S1 far during R16, publish cover before jumping and admit detail only after R16 retires. Keep the existing limits of 98/208 MiB after reserve, 1.5M/5.5M triangles, 220 draws, Low geometry 210 MiB, Low after-GC/peak 370/400 MiB, HEW peak 460 MiB, High programs 98/100 and zero new programs or textures. Hold expansion for coordinator review and integrated evidence. No production bake, flag or deployment changed.

## Repeat offline

Use the 1d92fa5e28ba6f528e735606fcc4026b1e975125 camera kit as K, its 5A reserve/raw directory as RAW and fresh scratch space as D. Use the project Python environment with Shapely 2.1 or later. Check the Studio lock list first and run the commands under an untimed ticket. The sheet writer uses macOS Arial Bold.

```sh
(cd web && GA400_PROOF="$D" pnpm exec vitest run --config scripts/tiles/roads/config.ts)
for trial in first repeat; do
  .venv/bin/python web/scripts/tiles/roads/proof.py "$K" "$RAW" "$D" "$D/$trial"
done
diff -qr "$D/first" "$D/repeat"
(cd web && node scripts/tiles/roads/proof-capture.mjs "$K" "$D/first" "$D/shots")
.venv/bin/python web/scripts/tiles/roads/proof-sheet.py "$D/shots" "$D/sheets"
```
