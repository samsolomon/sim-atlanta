# East strip launch: go / no-go

For Sam, who decides. Written 2026-12-16. Measured on main `7c549ddc2`; main has moved on since. Nothing here changes the flag.

"Dropping `?east=1`" here means the strip is on for everyone by default.

## Short answer

**Not yet.** The strip delayed the Centennial opening on the Galaxy A16. The mostly white strip
on Show full board also needs your call.
Details are in section 4.

## 1. Memory budgets

The three numbers you set for the strip (geometry 210, peak heap 400, settled heap 370 MiB,
2026-12-12) are **the phone's (Low)**. Desktop (High) has its own older limits of 300, 460 and 460,
and does not meet the phone's numbers. It was never meant to.

Geometry is the memory held by shapes. Heap is the page's JavaScript memory, "settled" after
clean-up and "peak" at its highest. The memory tables in this section come from a headless browser on the Studio.

### Walking the strip, flag on

| Run | Geometry | Peak heap | Settled heap |
| --- | --- | --- | --- |
| Phone walk, December | 189.6 / 210 | 372 / 400 | 345 / 370 |
| Phone walk, April | 185.6 / 190 | 368 / 380 | 341 / 345 |
| Phone walk, July | 185.9 / 190 | 368 / 400 | 341 / 345 |
| Phone, across two row edges | 201.2 / 210 | 358 / 400 | 326 / 370 |
| Phone, all far rows at once | 142.1 / 210 | 348 / 400 | 348 / 370 |
| Desktop walk | 278.4 / 300 | 446 / 460 | 426 / 460 |

All from release 52's full budget run on `7c549ddc2`, 2026-12-16, one run each.
Geometry is the highest seen during the walk. **All pass.** April and July have little room (geometry
about 4 MiB, settled heap 4 MiB), and desktop peak heap has 14. April and July limits are the ones you set
on 12-15. April peak has read between 366 and 375 on different runs.

The walks above cover six of the ten neighbouring row pairs. Never measured: the pairs S3+S4, S8+S9,
S9+S10 (the rail yard) and S10+S11, and a memory walk of rows S9 to S11.

### Opening views with the strip on (new)

These use fixed test cameras, not the random shot a visitor gets.

Until now, no check ran an ordinary opening view with the strip on. I ran them once each way on
`7c549ddc2`, 12-16. These are counts and memory only, on a shared machine, so read no timings from
them.

| View | Geometry off → on (limit) | Settled heap off → on (limit) |
| --- | --- | --- |
| Phone opening | 139.1 → 143.4 (190) | 278 → 286 (340) |
| Phone, Ansley | 127.5 → 131.4 (190) | 278 → 285 (340) |
| Phone, full board | 116.9 → 120.3 (190) | 279 → 285 (340) |
| Desktop opening | 209.6 → 213.6 (300) | 345 → 352 (460) |
| Desktop, full board | 209.4 → 212.7 (300) | 344 → 349 (460) |
| Desktop night, full board | — | 344 → 349 (460) |

The strip costs about 4 MiB of geometry and 5 to 8 MiB of heap at opening, and 4 more draw calls
(desktop night full board: 475 → 479 of 495). Every limit holds. Not run with the strip on: the
moving stall checks, the north board (R16) checks and the desktop night opening.

## 2. Known small faults

Stills are phone-sized (phone tier), on `7c549ddc2`, in [faults.jpg](../log/east-launch/faults.jpg).
The numbers in the table match the captions. One view each, so "fixed" means fixed in that view.

| Fault | Now | Stills (rows built in full) |
| --- | --- | --- |
| Rows stay white while you look at the north board (R16) or the south row (#885) | **Fixed** by #990 and #1001 (their own stills). No white in my views, but they show little of the strip | 1 (none; S1 simple), 2 (none; S1, S2 simple), 3 (none; S10, S11 simple) |
| Show full board leaves the north board (R16) white (#885) | **Fixed**: it is in colour | 4 |
| Show full board leaves strip rows white | **Still true.** A row you never went near stays white, so most of the strip is white. Designed this way, but it is the most visible thing | 4 (S4), opening |
| S11 sits beside a hole if the south white file fails to load (#885) | **Not seen, not fixed.** My frame may not have set it up. The fix is on an unmerged branch (`east-three-items`) | 5 (S10, S11) |
| Edges of the two built rows against the simpler rows around them | **Still true by design** (simpler rows are blurrier, and mostly unlit at night). Hard to see from far off | 6 (S4, S5), 9 (S5) |
| Short breaks in a pale kerb or path where two rows meet (12-14) | **Not seen** in this one frame; not checked elsewhere | 7 (S1, S2) |
| Step in the MARTA deck where S9 meets S10 (12-12) | **Not seen** in this one frame | 8 (S9, S10) |
| Far rows have no lit windows (except Ponce City Market), so they read unlit at night | **Still true** | 9 (S5) |
| Painted ground looks soft up close on a phone | **Still true**, in built rows too | 7, 8 |

"Built in full" is read from which height files each view asked for.

Not shown in a still:

- **Pinch on a touch screen** was never tried on a real device (owed since #885).
- **Phone speed on the walk.** The A16 read 3 to 6% fewer frames a second on the east walk in
  release 51 than in release 50. No one has tied that to the strip.
- **Stalls when rows swap.** On the iPhone 15 Pro (12-14) the worst freeze on the walk across row
  edges was about 1 second, with one row or two built. The A16 tends to do worse; not measured here.
- **Some road bridges in far rows** are still painted flat in S1, S3 and S8 (Freedom Parkway's
  are drawn). PR #970 (draft) adds the others.

## 3. What a phone would download

Measured 12-16 on the live site (release 51, `c7d9b42ed`) with a phone-sized browser that picked the
phone tier by itself. Sizes are bytes as sent, each file counted once. The two walks start on the Bank
of America shot.

| Visit | Today | Flag dropped | Extra |
| --- | ---: | ---: | ---: |
| Opening view, Bank of America shot | 6.88 MB | 7.09 MB | **+0.21 MB** (1 file) |
| Opening view, Centennial Park shot | 6.88 MB | 7.27 MB | **+0.40 MB** (5 files) |
| Walk east across two row edges | 6.88 MB | 8.16 MB | +1.28 MB (21 data files) |
| Show full board, then walk east from the north | 7.19 MB | 8.07 MB | +0.89 MB (14 data files) |

Today the view cannot travel east, so "today" on the walks is the same as not walking.

- **Opening:** a phone visitor gets one of two shots at random. Both load
  `scene/placeholder/east.bin.gz` (208 KB), the white strip. On the Bank of America shot that is all.
  On the Centennial Park shot the strip is in view, so rows S10 and S11 also load their far forms
  (30 and 12 KB) and map files (105 and 42 KB). No east row is built at opening on either.
- **First walk (rows S4 to S8):** that file; five height files `east-sN/ground.i16` (79 to 110 KB
  each); five map files `east-sN/context.json` (72 to 116 KB each); five far-form files
  `placeholder/far/east-sN.bin.gz` (16 to 30 KB each); five small `ground.json` (1.5 KB each).
  Rows S7 and S8 are built at the end.
- **Second walk (S1 to S3):** the same kinds for three rows (context 73 to 94 KB, ground 110 KB,
  far form 17 to 24 KB), plus the north board's far form (25 KB). S2 and S3 are built at the end.
- The page also asks again for some map files it already has. The server makes the browser check
  each time, so this should cost a short round trip, not a second download. I did not test that
  with the cache on. With the cache off the walks were 10.79 MB and 9.35 MB, which is the most
  they could cost.
- **Cost to you:** static files only. No new server work for each visitor.

**Ready time:** on the Studio, one run each, without and with: 2.3 and 2.1 s on the Bank of America
shot, 2.5 and 2.2 s on the Centennial shot. That only shows no large
desktop difference.

### Galaxy A16 opening check · release 52

At Centennial, ready went from **9,090 → 10,574 ms** and **10,391 → 12,617 ms** with the strip
on (+1.48 and +2.23 s). Geometry rose about 5 MB and heap 8 MB. Show full board added only
80 and 430 ms. Two runs per setting show a delay here but cannot assign it to individual files.

Frame rate at Centennial read 39.2 and 39.4 a second without the strip and 39.4 and 36.5 with it,
and one run with the strip had a 95th-percentile frame as slow as 66.7 ms. On the full board the
strip cost 1.5 to 2.2 frames a second and about 4 MB of geometry. No run had a long task.

Two separate Studio traces at the A16 viewport (384 × 692, Low, once at normal speed and once
at 6× CPU slowdown) showed **white strip and S10 before ready, S11 afterward**. Below are
R52 file bytes before HTTP compression and normal-speed main-thread CPU in marked steps.
These exclude network, decompression and GPU time. Context and far data build each row together.

| Item | Bytes | CPU ms | Triangles built | Can wait past ready at Centennial? |
| --- | ---: | ---: | ---: | --- |
| White strip, east.bin.gz | 207,335 | 15.0 decode and batch | 125,383 | Keep visible coverage. The 71,396-triangle northern batch never drew before ready and could build later. Both batches share one file. |
| S10 far file | 29,542 | 6.3 decode and build | 16,097 drawn plus 360 held for the seam | Yes, keep white underneath until colour arrives. |
| S10 context | 457,071 | 4.1 parse and paint | Included above | With S10 |
| Shared texture setup and first merge | 0 | 0.8 | Reuses S10 | With S10 |
| S11 far file | 11,027 | 2.1 decode and build | 5,609 | Already waited |
| S11 context | 172,237 | 1.5 parse and paint | Included above | Already waited |

No east height files loaded before ready. The east rail script also arrived later. Deferring
S10 would leave white visible longer. Only a phone retest can show how much time that saves.

To repeat on the Air with the A16 plugged in and the release 52 build:

```sh
phone='/?view=city&q=low&t=2026-12-14T14:00:00-05:00&perf=run&open=centennial'
node tools/device-gate.mjs --mode android --dist <release 52 web/dist> --port 5334 \
  --output /tmp/east-open.jsonl "$phone" "$phone&east=1" "$phone" "$phone&east=1"
```

This uses the Centennial Park opening, where the strip is in view. Without `open=` it would measure
the Bank of America shot, where it is not. A phone visitor gets one of those two at random.

Opening views: [opening.jpg](../log/east-launch/opening.jpg). The first two frames are the same
Centennial Park camera, without and with the strip: the difference is small and hard to see, a little white near the top edge,
partly behind the title card. The third is Show full board with the strip on.

### What else the flag turns on

- Shared links to east places open there. Without the flag an Inman Park link opens on the downtown
  freeways (found by the share picture work, PR #1015).
- The camera can travel east of the present board, and trains there can be followed in 3D.
- A phone keeps at most two east rows built. Walking east can send the north board (R16) and the
  south row back to their plain or far forms until you return.
- Turning streaming off (`?stream=0`) also turns the strip off.

## 4. Go / no-go

| Question | Answer |
| --- | --- |
| Phone memory within your strip limits | **Go** (`7c549ddc2`) |
| Desktop memory within its limits | **Go**, little room (peak 446 of 460) |
| Opening memory with the strip on | **Go** (measured 12-16) |
| Download size | **Go** (+0.21 or +0.40 MB at opening, by shot) |
| Galaxy A16 opening | **No-go as it stands**: the strip added 1.5 to 2.2 s to Centennial ready time. Reloads still need confirmation. |
| Show full board looks finished | **Your call.** Most of the strip is white |
| White strip visible in the opening view itself | **Accepted before**: you agreed to a white band beside the board (decision 1, `docs/east-extension-plan.md`) |
| Far rows at night | **Your call.** Dark: no lit windows except Ponce City Market |
| South white file missing (S11) | Minor. Only if a file fails to load. Fix exists, not merged |
| Key and About explain the strip | **Done**: PR #1014 merged 12-16, after the commit measured here. Not yet released |
| Share pictures for east places | **Waiting**: PR #1015 open |
| Touch pinch | **Owed**: A16 or iPhone by hand |

**Recommendation.** Keep the flag for now. Drop it once (1) a new A16 run shows the Centennial delay
gone, with no worse frame rate or reloads with the strip on, (2) you have looked at the white strip and the dark
night rows and accept them or ask for work first, and (3) the release that drops the flag includes #1014's
Key and About lines. Share pictures and the pinch check can follow.
