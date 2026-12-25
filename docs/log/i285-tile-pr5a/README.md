# Buckhead scenery study · 24 December 2026

[Lenox and Phipps, High](01-lenox-high.jpg) · [Low](01-lenox-low.jpg)

Each sheet shows the same City camera at 13:20 and 22:20 Eastern. Sheets
01–07 pair the original detailed strip on the left with the revised
detail on the right. Each pair uses the same target, tier and time.
Only the scripted study can target the extension. Ordinary City still stops
at −6500.

| Camera | High | Low |
|---|---|---|
| Buckhead station site | [High](02-station-high.jpg) | [Low](02-station-low.jpg) |
| Peachtree through the Village | [High](03-village-high.jpg) | [Low](03-village-low.jpg) |
| Four-way corner | [High](04-corner-high.jpg) | [Low](04-corner-low.jpg) |
| Old edge looking north from S1 | [High](05-south-high.jpg) | [Low](05-south-low.jpg) |
| Old edge looking north from the strip | [High](06-north-high.jpg) | [Low](06-north-low.jpg) |
| Combined board | [High](07-board-high.jpg) | [Low](07-board-low.jpg) |

## What the numbers count

[Stop-by-stop data](trace.csv) gives settled scene draws and triangles, west bytes and the maximum reserved selection. The rapid pan is included with its adjacent stops. [Input hashes](inputs.sha256) identify the source archive.

The 100 and 210 MiB budgets cover the changeable selection, including
reservations. For a second measure, add the pinned west geometry, its CPU
buffers and canvas maps at the same instant. Neither total measures browser
process memory. The separate heap gates below use the ordinary visitor build.

On the same 22 stops with PR 4 and no new leaves, Low reached **344.657 MiB**
at (900, −6550). The west cost was 247.280 and the selected cost 97.377.
With the four sample parents this was 346.365, an increase of **1.709 MiB**
for 1,791,584 bytes of backing. The selection alone peaked at 97.965 during
a different reservation. High reached 938.424 simultaneous and 180.186
selected without the strip, against 967.926 and 207.179 in the sample.

The full replay retraces the S1 and R16 approaches and adds a diagonal,
a rapid six-target reversal, the four-way corner and the wide board. The
first R16 request at −6000 can clamp to −5700. The wide view uses 192 px
maps on coarse terrain and a skyline. Near the corner the west two keys
0/40/26 and 0/40/27 win the tie for the 800 px Low or 1152 px High slots.
The east two keys 0/41/26 and 0/41/27 get Low geometry and 512 px paint.

| Original 30-stop Studio replay at afbe4eb33 | Low | High |
|---|---:|---:|
| Peak selected, MiB | 97.829 | 209.606 |
| Spare, MiB | 2.171 | 0.394 |
| Simultaneous with west, MiB | 344.521 | 968.939 |
| Peak reserved triangles | 1,393,466 | 2,342,898 |
| Peak reserved draws | 218 | 218 |
| First colour, seconds | 1.059 | 1.069 |
| All parents ready, seconds | 5.187 | 6.196 |
| Largest animation frame interval, ms | 100 | 100 |
| Longest close refinement, ms | 269.3 | 123.5 |
| Longest wide refinement, ms | 295.5 | 248.7 |

The test used a Studio browser emulating the phone viewport, 384 × 692
at DPR 2.8125. The delays measure from a scripted stop to publication of
the last requested child in the scene. Presentation can take another frame.
The timing limits here are 8 s to colour and 400 ms between frames.

Low peaks on R16 admission. Separate 16-bit east placeholder indices
save 1,661,916 bytes against merged copies, at the cost of eight reserved
draws. A 50 m parent interior retains the 5 m rim. All 36 parents cost
1,519,140 bytes and 40,125 triangles. The resulting Low peak is lower
than the four-sample peak, even with all neighbours available.

### R16 follow-up · c4776b24d

The original High selection had only 0.394 MiB spare at (1400, −7300).
Now only one child can overlap R16. Count both pending and resident work,
including when R16 arrives second. Keep the first child on screen and
leave the other coloured parents in place while waiting for space.
The same run retraces the 22 stops, then continues to the diagonal, fast
pan, corner and all 36 leaves. Compare the strip and one-child rows in
[the trace](trace.csv). These are single Studio observations per build.

| Before → after | Low | High |
|---|---:|---:|
| First 22 peak selected, MiB | 97.829 → 97.829 | 206.068 → 206.068 |
| First 22 longest wait, ms | 208.3 → 387.5 | 64.8 → 81.5 |
| All 30 peak selected, MiB | 97.829 → 97.829 | 209.606 → 206.068 |
| Spare, MiB | 2.171 → 2.171 | 0.394 → 3.932 |
| Simultaneous with west, MiB | 344.521 → 344.521 | 968.939 → 966.815 |
| Longest close wait, ms | 269.3 → 387.5 | 123.5 → 166.9 |
| Whole-board wait, ms | 295.5 → 309.6 | 248.7 → 249.5 |
| Worst wait across all stops, ms | 295.5 → 387.5 | 248.7 → 249.5 |

High deferred the second child on the diagonal. Its wait there increased
from 81.7 to 166.9 ms. No High child hit a byte refusal on either run.
Low never overlapped a child with R16. At (1000, −7700) the atlas hit the
unchanged 180 ms retry twice instead of once, taking 387.5 rather than
208.3 ms. On the diagonal the same single retry took 255.4 ms total
versus 269.3 before. Both tiers deferred one R16 reservation for capacity
on each run. All 30 settled selections, targets, draws, triangle counts,
programs and costs matched per tier. First colour took 1.054 s Low and
1.052 s High. The largest frame gap was 100 ms on each.

In separate fault runs the over-budget atlas and truncated responses
kept the coloured parents visible. A synthetic R16 ticket held beyond
three seconds left one child and three parents at the corner. After release
the next camera request restored all four children. We counted zero
uncovered or doubled pairs across 883 Low and 885 High frames. An R16
ticket held past the deadline can leave the other parents simple until
another request.

### Original run and controls

The diagonal produced the longest close wait on both tiers. During the rapid pan, High cancelled a stale 0/42/31 request. The ledger labels that cancellation failed. There were no packet errors in the replay. All requested
leaves eventually published, including all 36 at the wide stop. There is
no finite promise for persistent refusal or a deliberately unselected
parent. At near zoom the first 300 m north of the old edge west of x 2100
stay simple while R16 can dominate the selection. That includes (900, −6550).
South of the 200 m approach band the strip also stays simple.

[Forced refusal and recovery on Low](08-refusal-low.jpg). At the housing
stop, the test made the atlas request exceed the cap, restored it, returned
three-byte packets for both read attempts, then restored normal reads.
Across 605 frames there were zero missing or doubled parent/child pairs,
zero outstanding tickets after each stop and no uncaught exception.
The short packet produced a handled length error. The fallback keeps
coloured terrain and buildings at least 45 m tall. Close to the houses
that can look like a plain green field until the detail returns.

## Reading the pictures

At the four-way corner the western two leaves carry sharp maps, the eastern
two use the smaller maps. In all four candidate captures the road markings
continue through the join. An earlier numerical check passed even when both
neighbours lost a stripe. [Before and after](09-stripes.jpg) shows why the
road needs 1 m paint samples even though the heights are spaced at 5 m.
A test now places the stripe between height samples.

**The old edge is still visible.** Compare the two streets left of centre
in sheet 06. The pale cross-road line on the left has gone on the right,
but the strip surface still looks softer than the City map on High.
No white gap opened between the two surfaces. At board scale the longer
strip has fewer tree crowns than the established city. The Village shot
uses the scripted Peachtree target even though City's existing area label
reads South Tuxedo Park.

All 56 captures reached the same targets within each pair. No requests
remained pending and every requested child had exactly one visible cover.
The comparison changes no area names or service information.

## Bake and edge checks

36 leaves cover 21.6 km². The six eastern cells are 500 m wide. The world
bake yielded 8,267 building entries and 43,444 crowns. All 13 perimeter vertices of
Park Avenue Condominiums have one owner (0/41/26) and reach −11300.63.
The independent reservation packet contains the 27 inferred footprints
in the [plan](../../plans/i285-tile-tree.md). The audit decodes the actual
ground at the junction, over the tunnel, at the cuts and in the yard.

All 60 internal joins and six archived edges passed. The check compares the
5 m rim across fine and coarse positions, normals and UVs, parent colour and
near paint. At the old edge it also checks the archived decoded heights,
quantised normals and interpolated 1 m paint. These checks concern the surface.
Only the matched renders can show the result beside live City scenery.

Two independent original bakes and a repeated write matched byte for byte. The
original strip index SHA-256 is `843ce2f8cafeec1b192390dee7170d0c08325c3f51751a3590acbdaf05ebb24a`.

## Visitor build

On the pinned main revision 6c65509b1 and code head f9fd4dfbc, all 112
public data files and all 457 non-preview files in dist matched byte for
byte. No path was added or removed. The 35 regenerated social JPEGs
differed. At 150 × 79 their largest absolute channel difference was 5/255.
The preview builder finished without a live API proxy. The opt-in preview
lives outside dist. The staged union of 492 visitor files, 698 comparison
files and 333 rollback files totals 1,523 against the 17,000 stop and 20,000
limit. The largest file is 2,967,939 bytes against 25 MiB.

The flag-off checks ran against 446928a70. The later revisions changed
only the offline civil and paint scripts, their Python audit and tests, and the plan.
Both dist comparisons use the same pinned main build. The default and
traffic frames are 2880 × 1800. Each had 4,007 pixels over 24/255 in the
rotating toolbar thumbnail. Excluding that thumbnail leaves 212 and
76 respectively. The 384 × 692 Christmas pair had none over 24/255.
Small differences remain in the animated render. Counts matched exactly.

| Visitor view | Draws | Triangles | Programs |
|---|---:|---:|---:|
| Default High | 161 | 4,428,698 | 97 |
| Traffic High | 80 | 1,626,225 | 97 |
| Midtown Christmas Low | 77 | 1,526,313 | 82 |

| High east walk, MiB | Main | Study branch, flag off |
|---|---:|---:|
| Peak by pair | 450, 445, 449 | 447, 444, 455 |
| Median peak | 449 | 447 |
| Median after collection | 425 | 425 |

Low east walk finished at 337 MiB after collection, with 329 in April and
July. The Low seams run used 169.2 MiB geometry, 198.2 peak geometry,
323 after collection and 345 peak heap. The production budget entries for
Low, High and Low Christmas Midtown passed. Clock and weather sweeps held
at 82 and 97 programs with zero late compiles. No ceiling changed.

## Review and next decision

Two read-only Sonnet reviews, at cbf86a590 and 08f90c7c6, returned
MERGEABLE. The separate-index optimisation and the civil revisions came
later. The reviewer raised one comparison caveat. Off-board cameras need
a parent in the control, so they measure the cost of refinement only.
The A16 test omits the tile parameter on the current Cherokee, BofA and
Centennial controls to capture the cost of the base as well.

A16 is pending. Use Chrome 159 at 384 × 692, DPR 2.8125, alternating
current, experiment, experiment, current. Compare candidate to current in
the same run. Ready may lag by 500 ms, stalls over 150 ms may rise by 20%,
and the median per-load worst gap may rise by 100 ms. Also report the
highest single gap and memory. No 5B or 5C approval is implied.

## Reproduce the opt-in experiment

Use the pinned source snapshot. The raw data and generated packs stay outside the site. Prepare these environment variables in the worktree.

* `ARCHIVE` holds SHA256SUMS and its raw directory. The pinned Overture release is 2026-11-18.0. Keep building, building part, road, rail and land-use GeoJSONs with the filenames in the input hashes, the USGS GA Statewide 2018 x74y375 raster, Atlanta UTC 2023 and Meta/WRI canopy windows 032002311 and 032003200. Each canopy window has a height TIFF and valid mask. Include routes.json from the pinned City GTFS snapshot. The SHA file uses basenames relative to raw. A 120 m apron surrounds the 4,500 × 4,800 m area.
* `TILE_INDEX` is the original 60-leaf index file with the digest as its basename. Set `I285_TILES`, `I285_STRIP`, `WORLD`, `PREVIEW` and `I285_EVIDENCE` to separate absolute output directories outside the checkout. The preview directory must be disposable. Export the variables.
* With normal board data present, run `pnpm data:bake` and rebuild before exporting study variables. Prepare the earlier PR 4 comparison packs with separate placeholder costs in I285_TILES. The standalone Vite config is the only entry to the comparison. A normal visitor build never imports it.

```sh
.venv/bin/python pipeline/scripts/tile_strip.py "$ARCHIVE" "$TILE_INDEX" "$WORLD"
node web/scripts/tiles/strip-bake.mjs "$WORLD" "$I285_STRIP"
.venv/bin/python pipeline/scripts/tile_strip_audit.py "$I285_STRIP" "$TILE_INDEX"
PYTHONPATH=pipeline/scripts .venv/bin/python -m unittest test_tile_world test_tile_strip
pnpm --filter web exec vitest run --config scripts/tiles/config.ts
pnpm --filter web exec vite build --config scripts/tiles/strip.config.ts --outDir "$PREVIEW" --emptyOutDir
cp -R "$I285_TILES/tiles" "$I285_STRIP/strip" "$PREVIEW/"
web/node_modules/.bin/vite preview --outDir "$PREVIEW" --host 127.0.0.1 --port 5525 --strictPort
```

Under the Studio performance lock, check the listener and run `node web/scripts/tiles/strip-route.mjs low route candidate day` from the repository root. Repeat with high. Use photo in place of route for camera captures with current and candidate, day and night. Close owned local tabs and stop the preview by PID, including on failure. Keep both immutable releases for rollback. The standard build remains the visitor path.

## Scope

Only the separately built test camera may request a target north of −6500. The current arm uses City and a coloured relief and skyline for the new area. Equal and candidate retain their earlier hot versus Worker paths on the existing board. Both read the new typed ranges directly. The comparison does not turn on ordinary navigation, add vehicle routes or create station and landmark models. The new street map is illustrative. It cannot establish transport continuity or complete bridge geometry.

### Cold Cherokee is a separate gate

The route above starts at S1. The production traffic view at Cherokee
checks the unflagged renderer. Neither exercises a cold start with the
comparison build waiting for S11 detail. In the first phone kit, two
temporary 470,000-triangle near estimates plus 553,341 reserved triangles
left 6,659 free. S11 needs 9,943. Both attempts ran before either estimate
drained, so City kept its coloured parent and the phone runner waited for
a packet that had never been requested. In Studio emulation the four
candidate and two equal loads all timed out at 120 seconds. The six
current controls settled in 12.07–19.80 seconds.

Serve the flagged build on localhost port 5525 under the performance lock.
Run `node web/scripts/tiles/cherokee.mjs` on every staged candidate. Each
of current, candidate and equal must settle within **30 seconds** at both
1× and 4× CPU slowdown in a fresh Chrome process, Low 384 × 692 at DPR
2.8125. This allows about 10 seconds above the slowest control for the
cold-start check. Require nine identical 250 ms polls, at least 12 seconds
elapsed and actual S11 detail publication on both experimental arms.
The phone's paired ready and stall gates remain separate.

Far rows get one retry per camera generation. The scheduler waits until
near builds drain and the refused cost fits. A near row also saves its
post-drain retry until space and the R16 overlap rule allow it, with a
fresh opportunity on an actual near unload. Checking capacity spends no
ticket and launches no network request. The strip base keeps its verified
index and allows one retry within eight seconds. A sharp child keeps its
coloured backing and gets one capacity retry inside the three-second
selection window. A camera change supersedes the old request.

### What delayed the Lenox script

The first phone candidate took 35.6 s against 24.6 and 23.8 s on the
controls. The 663 ms refinement step leaves about 10.7 s of the difference
outside refinement. One phone sample without phase markers cannot tell
us exactly where that time went.

We ran 32 cold emulated openings split equally across the original and
retry versions, 1× and 4× CPU and the two arms. All 16 candidates got all
four children without a refusal. At 4× on d6a44e326 the median candidate
had ten areas at 11.34 s but needed the S1 far materials and all 36
parents before the scripted camera could move. Parent readiness took
18.74 s against 4.07 on the control. First ready was 19.12 s against
13.10, a 6.02 s gap with only 151 ms of detail work. The original
candidate showed the same pattern at 4× with 137 ms of detail work.

Keep reporting the 500 ms opening comparison. For scripted moves, the
additional test measures camera move to publication of all
requested children, with a 1 s median and 1.5 s maximum. The cold
limit of +500 ms applies to every row, including scripted moves.

### Street and parking revision

Re-bake the private strip and rebuild the preview with the commands above.
The intermediate street index was `34867a89a8a2eec47780181eeccec9b13322eda548cabb70fce922e858032a93`.
The visitor path never imports the study. The current ground palette uses
City's street widths, five metres of total casing and asphalt colours.
Four samples per metre on each axis give diagonal edges partial coverage
before cutting the 36 leaves. A separate grade mask keeps antialiasing
from changing which samples get a road bed. Nonzero mapped level intervals
do not grade the ground. This is surface paint, with transport still held.

The commercial land around Lenox contained mapped parking aisles and no
mapped surface-lot boundary in the sample. An inferred 8.5 m each side
of an at-grade aisle represents half a driving lane and one stall depth.
The 61,782 m² estimate excludes building footprints, raised aisles, walking
paths, tree centres and civil reservations. It is scenery only.

All 60 internal edges and six existing-board edges passed the pack audit.
On screen the last archived texel caused a pale hairline above City asphalt.
Only at the existing board edge the near upload extends the adjacent texel
by one sample. The packets keep their original inclusive edge, heights and
normals. No new draws, programs, textures or atlas slots are required.

The interior filters use the unpinned world, keeping the old sample out
of all three display sizes. In the matched street views the transverse
pale line is gone. The sharpness still changes between City's local map
and a reduced strip slot, especially on High. The road masks are drawn
from the same world but mapped approaches may still end at a footprint.
The 28 original camera captures and controls stay on the Studio.


### Separating the scheduler from timing noise

The initial whole-board waits rose from 295.5 to 339.7 ms on Low and
248.7 to 307.4 on High. We repeated the same 30 stops three times per
tier and version, interleaving the original, the R16 limit alone and
the limit with retries. The medians below are for the wide stop.

| Tier | Original ms | R16 limit ms | Limit and retry ms | Selection draws | Scene draws |
|---|---:|---:|---:|---:|---:|
| Low | 307.7 | 288.6 | 281.9 | 194 | 325 |
| High | 256.4 | 245.4 | 252.4 | 197 | 401 |

All 18 wide stops had zero refusals and the same draw counts within a
tier. Peak reserved draws were 218 throughout. Neither change reproduced
the increase. The single-run difference is consistent with timing noise.

### Final look · 92e67b08e

The first finish preview pinned strip index
`dc6026779e36bddf9426733e6a33ad3285acf50fcc13edfbd1381ce0b0020080`.
The inferred brick, stucco, glass, stone and deck colours come from
City’s generic building palette. Each footprint keeps its roof colour
in the distant map. The closer mesh uses the existing window styles.
A flat roof must fit a 4 × 2.5 m unit with a metre to spare on every side.
Low keeps at most four units and twelve lamps per leaf, High sixteen and
thirty-two. The lamp sites, equipment and bay marks are illustrative.
No labels or service information changed.

The light comes from warm faces on the posts and windows. They do not
cast pools onto the parking surface. At the Lenox overview the posts
read as pinpoints and the quarter-metre bay marks fade. Two closer
angles check the aisles and crossing lanes in addition to the seven
published cameras. The second review found ticks painted over crossing
aisles. Road treads now cover them and the Low lamps are spread across
the leaf before truncation.

[Draws at every stop](draws.csv) compares the original, retry and final
look. The first 22 stops and the full 30 reached the same peak selection
on each tier. No settled selection or scene added a draw.

| Final replay | Low | High |
|---|---:|---:|
| Selection bytes | 102,581,080 | 216,108,322 |
| Spare MiB | 2.171 | 3.903 |
| Peak reserved draws | 218 | 218 |
| Whole board selection / scene draws | 194 / 325 | 197 / 401 |
| Maximum extra settled bytes vs retry | 28,224 | 59,424 |
| Maximum extra scene triangles vs retry | 352 | 752 |
| Housing wait ms | 193.4 | 27 |
| Diagonal wait ms | 180 | 218.8 |
| Longest wait including board ms | 288 | 263.6 |
| First colour / maximum frame gap ms | 1,038.1 / 83.4 | 1,064.1 / 116.6 |

Both Low atlas refusals recovered at the same stops. R16 overlapped one
child on High and none on Low. All six cold Cherokee loads settled in
12.16–22.73 s. Forced pressure, truncation and delayed release left no
coverage errors in 881 Low and 887 High frames. The final audit passed
60 internal and six old joins. The focused suites passed 37 Vitest and
17 Python checks. A physical A16 comparison remains open.


### Lenox opening · S1 and the parent barrier

Both scripted arms wait for the same 36 parents. They need the first
east-far material before requesting even the strip index. The original
comparison placed the first far request behind a busy chain of nearby
builds. Current could request the S1 far file immediately. The tile arm
mounted near S1 early but still waited for the far material.

In a paired 4× CPU run, the busy check first held S1 at 3.41–3.46 s.
The far request started at 18.55–19.08 s. The parents were present by
18.79–19.34 s. The delay preceded both Worker preparation and the parent
downloads. The study now allows that S1 request during nearby builds
on the first S1 attempt only, before materials exist. The same admission and publication
checks apply. No visitor code imports this configuration.

The initial 4× trial reduced the candidate opening difference from
+6,241 to +241 ms. The two scripted moves took 230 and 355 ms. These
are emulation results. The earlier full replay above measures
the art before the scheduling and large-roof changes.


### Large flat roofs and the first S1 request

The final index is
`44f7042ff07fa36bbc9f905be623d6aac38f48bd6d49eefca86de5d63bb663a9`.
Re-bake the strip and rebuild the preview. The visitor path is unchanged.
A 6.4 m height estimate made the 70,364 m² Lenox roof read as dark asphalt.
Flat meshes covering at least one hectare now draw from City’s membrane
and gravel greys. The rule uses the footprint and the actual mesh shape,
not a specific name or site. Roof material and pitch are inferred.

| Source class | Eligible | Changed |
|---|---:|---:|
| Unclassified | 10 | 6 |
| Parking | 7 | 4 |
| Retail | 4 | 2 |
| Apartments | 3 | 3 |
| Commercial | 2 | 2 |
| Total | 26 | 17 |

[Counts per leaf](by-area.csv) and [changed roofs](roofs.csv) compare
all 8,267 strip buildings. Nine eligible roofs already had the chosen
colour. No outside owner changed. Two strip-owned footprints extend
across the boundary, a parking structure centred near (3034, −11299)
and apartments near (3413, −10494). Both remain whole. Positions, wall
colours, styles and indices match the previous bake. Only roof colour
and its distant paint change.

The S1 exception is consumed by the first attempt, including an idle tick
or a cancelled load. No other row can take it. An existing S11 exception
is independent. The tests cover an interrupted request, materials already
present and the actual transform on the east-far source.

Compare the previous finish on the left with the hectare rule on the right.
See Lenox [High](10-lenox-high.jpg) and [Low](10-lenox-low.jpg), then the
complete board [High](11-board-high.jpg) and [Low](11-board-low.jpg).

The combined 30-stop replay retained 2.171 MiB spare Low and 3.903 High.
Every settled draw and triangle count matched the art replay. Peak reserved
draws stayed at 218, and wide selection / scene stayed at 194 / 325 Low
and 197 / 401 High. The longest waits were 300.7 and 254.6 ms respectively.
Low recovered its housing and diagonal refusals in 161 and 143 ms. No
coverage errors occurred in 883 Low or 884 High forced-failure frames.
Six cold Cherokee controls settled within 17.56 s. All 39 focused Vitest
and 18 Python checks passed.

Lenox on the instrumented study reached ten areas and finished the scripted
move within +230 ms at 1× and +272 ms at 4× relative to the respective
controls. The two moves took 46 and 51 ms at 1×, 298 and 311 ms at 4×.
Every requested child was present. At 4× the candidate counted 17 stalls
against 14, up 21.4%, which would miss the 20% phone gate. The median
worst gap increased by 25 ms. The 1× comparison passed every limit.
This is Chrome emulation. The physical comparison is still required.

## Scripted move after S1

[Low portrait board comparison](board-pair.jpg). Same 384 × 692 CSS viewport, DPR 2.8125, 34 km orbit and 0.79 zoom. The left crop shows the 36 painted coarse children. The right crop retains only the opening parents. The parents lose the highway and much of the street pattern. Full-frame RGB differences over 24 reached 8.7%. Keep all the painted children.

The old script waited for each child, then for terrain, mesh and paint in sequence. There is no idle cap in this loop. In one cold 4× CPU emulation, mean fetch-to-body time per child was 72/75/77 ms for Lenox, corner and board, including 16/16/5 ms of resource time. The remainder includes main-thread scheduling and copying. Verification was 1.5/1.3/0.3 ms, bitmap completion 19/15/18 ms, and canvas and scene staging below 0.5 ms. No admission refusals. First-draw callbacks follow publication, so they are outside the move interval. Do not infer GPU execution time from these CPU callbacks.

| Original move (ms) | During opening | After drain |
|---|---:|---:|
| Lenox | 430 | 282 |
| Corner | 450 | 174 |
| Board | 3,666 | 809 |

These are Studio samples. The A16 figures for the opening move were 1,534/1,157, 1,344/1,228 and 14,395/13,645 ms respectively. The original phone run did not record packet timings. A separate diagnostic replays serial loading with marks. For the drained sample, return to S1 and wait for ten areas and nine consecutive polls with no outstanding tickets before repeating the target. The board request starts at x 1250 and clamps to 1800 on the initial move. From the active strip it reaches 1250. Both select the same 36 children.

Repack the isolated study with `strip-bake.mjs` and rebuild its bundle together. The overview groups the existing coarse and skyline buffers and PNGs under one verified hash. Retain the individual assets for pressure fallback. Count the temporary download and all overlapping work before starting. Close views try the whole selection, then pairs, then serial loading. R16 still permits at most one child. Production data and the default build do not use these packets.

The first Studio 4× check of the grouped path took **249/212/298 ms** for Lenox, corner and board during opening, and **120/176/181 ms** after drain. All 4/4/36 children arrived, with no refusals. The board used three responses (overview plus two indices) and peaked at 98,392,586 reserved bytes. These single samples preceded the guard against a superseded request setting the next camera's finish time. A test holds two overview downloads in succession. It caught the stale timestamp before the guard and passed afterwards. Phone confirmation remains separate.
