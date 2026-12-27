# Paying for the R16 handover

The flagged 5A study on #1233 at `2ba554cdb` is the comparison. [All 24 R16 observations](frames.csv) include the earlier road study separately. Ordinals and stops start at zero. A reservation row counts the requested asset, everything held and any other pending work. Each of 30 stops per tier also gets a settled sample. The 159 reservations per tier include startup. These are admission costs in bytes, including budgeted GPU copies. They do not measure process RSS or the time a driver takes to release memory.

| Tightest R16 frame | Low | High |
|---|---:|---:|
| 5A bytes | 102,581,080 | 216,108,322 |
| Savings build bytes | 101,166,598 | 213,447,760 |
| Net reclaimed | 1,414,482 | 2,660,562 |
| Required including AFC | 1,390,568 | 2,029,890 |
| Rail allowance including 24,576 overhead | 329,136 | 2,304,576 |
| Fallback at 120 B per triangle | 480,000 | 960,000 |
| AFC shell and both approaches | 760,800 | 760,800 |
| **Left beyond 2 MiB** | **23,914** | **630,672** |

The caps are 100 and 210 MiB. Low pays twice for 2,820 rail triangles at 54 B each. High pays for 19,000 at 120 B. The earlier road study used 216,077,732 bytes on High. Final 5A added 30,590 bytes, so the High requirement before AFC is 1,269,090. Atlanta Financial Center (AFC) adds 2,380 shell and 3,960 approach triangles. If rail absorbs the approaches, the required savings fall by 475,200 bytes to 915,368 and 1,554,690. These are allowances only. No road or rail content was added.

## What was freed

* The 11 pinned western covers own 3,403,566 bytes of typed arrays. Once their permanent boards have mounted and fades finish, High can discard all of them. Low still uses the white generic masses in the distance. Retaining their original indexed triangle stream takes 2,851,920 bytes. The retired geometry releases its GPU buffers. The shared ticket credits exactly twice the array difference, 1,103,292 Low or 6,807,132 High. High keeps the original triangle allowance. Neither tier takes a draw credit or changes managed rows.
* Upper relief and skyline indices fit below the 16-bit restart sentinel, saving another 186,864 resident bytes on both tiers. The two pinned levels have identical relief, colours and terrain indices. Sharing them saves 99,090 bytes. Welding repeated skyline vertices within the last eight vertices saves 25,236 more. The decoded triangle stream preserves every position, normal and colour. Decode reservations stay conservative. The 307,200-byte leaf index is already shared. Low never holds it in the R16 samples. High pays for one CPU and one GPU copy when needed. The focus atlas, housing detail and all 36 parent meshes stay intact.
* Low keeps all the savings. High initially saves 7,118,322 bytes. At stop 18 it can keep east S1, which takes back 4,457,760 bytes and two selection draws. Counting that ticket explains the smaller saving at both tight frames, ordinals 59 and 63.

## Replay

| Peak | Low 5A → savings | High 5A → savings |
|---|---:|---:|
| Selection draws | 218 → 218 | 218 → 220 |
| Whole-scene draws | 325 → 325 | 401 → 401 |
| Programs on this route | 81 → 81 | 96 → 96 |
| Longest measured refinement (ms) | 300.7 → 291.2 | 254.6 → 272.1 |

Scene triangles and draws matched at every settled stop. All stops finished with complete cover and no failures or pending work. Both tiers retried R16, and Low also deferred the atlas twice. High has no spare selection draws on the ordinary route. Future work must reuse batches and remeasure admission. The two additional AFC draws cannot be assumed to fit.

## Low triangle reserve

The initial calculation charged 1,476,746 triangles including AFC, 1,746 over the working target. The [eleven retired covers](retired.csv) actually lose 29,511 triangles. Low subtracts the difference between the original index count and the retained index count divided by three only after replacement. The original shared allowance included all 129,971 triangles. The 100,460 generic triangles remain charged. Nothing else was deducted. Whole-scene submissions stay unchanged because these were already hidden.

There is no approach credit at R16. The handover rail budget buys 600 m from z −6500, reaching at most z −7100. The closest AFC rail mouth is at z −10187.971 on way 197122553. Even allowing 145 m in either direction plus 2 m for width leaves over 2.9 km between them. The two rail channels (197122553 and 197122546) each have 30 north and 25 south segments. The original AFC ledger charges one bed and two rails as full boxes per segment, giving 2 × 55 × 3 × 12 = 3,960. A later study draws only the exposed faces. This replay keeps the full box allowance. This is an inferred geometry allowance. No replacement of ordinary rail is assumed either.

The Low R16 stress sum is 1,363,955 + 70,120 (four full trains and one ghost) + 2,820 (continuation) + 4,000 (fallback) + 6,340 (AFC) = **1,447,235**. That leaves **52,765** triangles, including the protected 25,000. High reaches 2,323,684. No fallback deferral is required by these sums.

## Grouped overview follow-up

The historical CSV and images above use the a16d control. For the paired a16e replay use #1233 at `721b3fe34` and the matching rebased savings build together. The grouped board move adds one temporary overview reservation after the R16 samples. The replay checks this ticket separately so it still rejects unpaired or missing events. Keep all 36 painted cells and the original move limits.

## Reproduction

Use the same archived strip release, tile inputs and comparison config for each arm. Serve each preview in turn on loopback port 5525. From the repo root run the current diagnostic against each build with a separate output directory, then compare the three directories.

```sh
for tier in low high; do
  I285_EVIDENCE="$OUT" node web/scripts/tiles/strip-route.mjs "$tier" route candidate day
done
python3 docs/log/i285-tile-savings/replay.py "$ROAD_BASE" "$PHONE_BASE" "$SAVINGS"
```

The CSV checks event alignment before subtracting. Chrome used 384 × 692 at DPR 2.8125, with a pinned daytime clock. The original traces and full-resolution controls stay on the Studio.

## Cold Cherokee

At (1795, 1170), bearing −90°, tilt 53°, distance 430 m, Low, cold cache, all six opening controls reached S11 and nine stable samples within 30 s.

| CPU | Current ready / settled (s) | Savings ready / settled | Equal ready / settled |
|---|---:|---:|---:|
| 1× | 4.159 / 12.274 | 4.064 / 12.164 | 4.190 / 12.319 |
| 4× | 13.019 / 17.879 | 13.198 / 18.088 | 13.163 / 18.050 |

We separately interleaved the 5A and savings candidates in ABBA order. Each row below lists both cold loads. Stalls count animation-frame gaps over 150 ms through settlement.

| CPU | 5A ready (ms) | Savings ready (ms) | 5A stalls | Savings stalls |
|---|---:|---:|---:|---:|
| 1× | 3931, 3949 | 3974, 4008 | 0, 0 | 0, 0 |
| 4× | 12857, 12959 | 13358, 12918 | 8, 8 | 8, 8 |

Median ready deltas were +51 and +230 ms. The first 4× comparison alone was +502 ms. Both builds peaked at 367 ms gaps at 4×. The emulated stall count stayed within +20%. The physical device remains authoritative.

## Matched stills

[Day](paired-day.jpg) · [Night](paired-night.jpg). Original 1440 × 900 controls and PNGs stay on the Studio. The south view at 150 m clamped to (1800, −6450) on both builds. North (900, −6550) and housing (1000, −7700) used the same −90° bearing and 53° tilt. The whole board used (1250, −4900), bearing 0°, tilt 12°, distance 34,000 m and zoom 0.79.

All 16 paired views matched camera targets and draws. In the central 80% of each dimension, maximum-channel RGB differences above 24 affected zero Low pixels, 10 High south daytime pixels, and 366 day / 210 night High whole-board pixels (at most 0.045%). Other High crops had zero. Full-frame differences also include the bottom toolbar. In the separate wide High photos, retaining east S1 added 11,981 scene triangles at unchanged draws. The wider desktop photo controls have different baseline counts from the mobile route. Their board draws stayed 418/454 Low and 503/552 High day/night.
