# Gulch slab integration · 2026-12-14

Owner is the gulch-slab-on worker. Base b5d697833, including #981. See the
[production plan](../plans/gulch-slab-production.md). Both lint rules stay.

- Rebuilt the 5 m surface from 8,941,403 USGS points. The scan covers 156,576
  nodes. Archived surface.npz outside git in the coordinator's gulch-slab-status
  directory. Full regeneration matches the draft fixture byte for byte.
- State Farm Drive follows OSM 1545451832 and 562444412. The estimated 6 m
  approach meets the arena ramp at different elevations on each side. Beyond
  the junction OSM 586620630 continues to the 4 m bridge. Its release 50
  tread at z = -140 is -9.48 on both tiers.
- Six service bridges (release 50 transport runs 72, 121, 128, 129, 139 and 141)
  sit at about -8.5 to -10.5 m under the -1.6 m arena street. Keep their own
  decks and heights. Elliott Street keeps its own paint under Andrew Young.
- The sidewalk filter used to extend 4 m beyond both ends. Keep the last
  projecting quad where the approaching walk enters the street.
- The east ramp chord cut through the drawn ground by 5 cm on both tiers.
  A 10 cm adjustment to one shoulder cleared the crown. The shallow kerb
  meets rising ground without a dotted outline. The apron now reaches
  the arena ramp and the lawn covers the notch at the near corner.
- [Matched stills](../build-log.md#2026-12-14--three-street-levels-at-the-arena)
  at cam=-548,-389,62,55,626, High, 14:00 EST. Native road lint passed on
  both tiers. Native audit completed at 0.5 m across all 13 areas on both
  tiers. #916 already supplied the native mode, so no #817 patch needed.
  The isolated 3.4 × 6 m envelope clears the south portal on the through
  track. No City train has been added to that bed.

At #985 the release still had the slab off. See the switch results below.

### Bus and rail checks · after #985

The full release suite passed on geometry head 56941856e after a fresh bake.
Both audits returned the same Low ballast results with the slab off and on
(62 samples, 15 sites). Street penetrations fell by 2,004 samples per tier.

The bus probe uses synthetic fixes in a private browser. Elliott Street is
an unclassified ground road. Its northwest lane passes under the boulevard,
but the bus sampler had no street argument and would pick the higher road.
Passing the snapped run keeps the test bus at -15.16 m below the -9.28 m
ramp at (-625.92, -197.80). Its selected and followed ghost is teal. A bus
picked on the plaza stands at -1.6 m. Another followed the east approach
from -1.62 to -2.47 m. The mock never enters app code or the public feed.

A selected westbound Blue Line trip at (-602, -270) supplied 12 x-ray
points and remained in underground follow leaving the plaza. Picking,
arena search, traffic and the 2,400 m view worked. Illustrative freight
follow still crosses the break from (-274, -345) to (-368, -592) without
a ghost. The break has no mapped covered run. Keep the existing no-ghost
rule for gaps and leave the separate south portal bed empty.

### Switch preparation · rebased on fcac448fb, 2026-12-16

Geometry merged in #985. Bus changes are included in the switch. OSM places
State Farm Drive and Centennial Olympic Park Drive at the same node
(-530.55, -232.83). Their junction now sits at -2.30 m. The drive now has a
4 m carriageway on an estimated 8.4 m deck, narrowing to the original 4 m
bridge over the last 24 m. The north wall runs to the shared corner even
where the remaining drop falls below 15 cm.

The separate junction at (-593, -175) already has an elevated end in
release-style geometry with the slab off. It is visible from both sides
of the comparison at cam=-589,-176,125,40,150. The slab leaves that
junction on its original bridge heights.

With the slab enabled, the transport builder smooths the
two road decks and three footways left by #1010. Three starts are shared
with other spans, so match both ends. On the arena street and footway,
smooth west of the last garage connection only. Smoothing the entire
street raised it almost 2 m at that connection. The regression tests
compare all six service decks and their shared nodes on both tiers.

The west foot at (-542, -226.4) is -2.56 m, within 7 cm of both tiers.
The higher junction needed a longer descent, so State Farm Drive now runs
16 m farther to (-527.8, -124) at -9.44 m. This keeps both sides under 8%
and the end within 6 cm of the original service bridge. On both tiers
the 13-area road lint passes with 395 m of steps and 3,974 m of open edge.
High compiled 98 programs on the full-board review visit.

Follow the [switch instructions](../plans/gulch-slab-production.md#production-switch--2026-12-14)
to release. Sam approved the day and night sheet on December 16. The coordinator
handles the A16 check and the merge decision.

The release suite found 16 Low and 17 High bridge samples where the slab
hid the horizontal shadow caster. The underside now follows the top
triangles 10 cm below the surface, facing down in the existing edge mesh.
That mesh casts in the far pass. The shadow test checks its triangles
wherever the transport mesh alone lacks a caster.

The old parapets now end where State Farm Drive takes over. The final
13-area ground audit found no penetrations in 19,996 top samples on
either tier. Downtown street penetrations fell from 2,023 to 23 on
High and from 2,000 to zero on Low. The kerb overlaps rising terrain
at 89 High and 81 Low samples. Neither ground grid changed.
The node test server now serves only the transport bakes supplied by
the test, so the live comparison cannot reuse a staged street bake.
Type checking, test:release and the default-off app build passed.

### Production switch · 2026-12-16

The switch includes main 7c549ddc2. Code head 5c7dd4323 uses the slab on
its pinned grid by default in both the bake and the app. The east road
ramp overlaps the apron, so the transverse bevel is gone. See the
[150 m view](../log/gulch-slab/east-join.jpg). Rechecked 28 stills at
full size after the merge and bevel change, including Low and rain.
The Studio copy is in `~/Developer/ref/codex-batch/gulch-slab-on/switch/`
with the original day and night comparisons one directory above.

Both tiers passed native road lint across 13 areas. At 0.5 m the ground
audit found zero intrusions in 19,996 deck-top samples per tier. Use
`?slab=on&bake=0` against `?slab=off` for comparable street counts.
The browser draw marks buried undersides for the development audit.
The production bake omits those tags, so comparing baked on with live
off adds 1,390 underside samples per tier. Live against live the downtown
streets layer stayed at 23 High and zero Low. The kerb contacts remain
89 High and 81 Low.

After staging the release data and art map, run `pnpm data:bake`,
`pnpm test:release` and `pnpm build`. Compare the new share images with
live before deployment. All 29 JPEGs differed at the byte level, including
grain. The clearest change is the plaza in the upper left of `view-gulch`.

Against 7c549ddc2 the Low north route first cost 3.09% more. The
Connector painter tested every strip row against every street deck,
including during the second paint pass. It now considers nearby segments
with the same half-width and fill. Bridge continuations reuse the landing
index. All 42 approach geometry buffers matched the earlier hashes. The
uncompressed downtown street payloads matched on both tiers, excluding
the build header. Six new alternating pairs per view gave +1.38% Low,
+1.37% High, +1.30% Low at 6× and +1.92% Low north at 6×. Rejected one
disturbed north pair and repeated it in the same order.

On 6fb14793c the April and July Low walks both retained 346 MiB after
collection against 345. On 5c7dd4323 replay draws from the original
buffer and retains only the road triangles for heights. The 40 slab
and bake tests passed, including replay parity on both tiers. The
uncompressed street payloads still match after the header.

The coordinator stopped the 5c7dd4323 suite during Low east seams for
R52.1. Low east walk reached 351 MiB after collection. The seasonal
walks had yet to run. Six alternating pairs against 7c549ddc2 gave
+0.81% Low, +3.47% High, +2.26% Low 6× and +2.33% Low north 6×.
High missed the gate. Logs are in the Studio switch folder under
`5c7dd4323/`. Sonnet found that the idle pier callback still captured
the whole bake through its leadPiers flag. The callback now captures
just the flag. Verify retention and rerun the gates after integrating
the R52.1 Connector fix and receiving timed clearance.

### R52.1 integration · 2026-12-16

The Gulch worker rebased onto e77a2923d. Both Connector files match
#1026 exactly. The 150 m junction looks the same with the full and
filtered road lists on Low and High, although the full texture hashes
differ. Rechecked the step at the T against main. The April snapshot
lost the uncut 3,260,628-byte array and after-GC heap went from 347 to
343 MiB. On eebb7c119 the Low 6× gate missed at +3.07%.

Code head 13d3e42a8 queries nearby lanes in 20 m cells and checks
obstacles before sampling a shoulder. All four downtown comparisons
returned the same walkers, with 1,112 fewer height calls each. The
release suite passed with 2,590 web tests and two skips after refreshing
the Georgia crossings and freight files for main’s new fields.

Twelve clean alternating pairs per view against e77a2923d gave +0.36%
Low, +1.19% High, +2.82% Low 6× and +2.55% Low north 6×. The 6×
difference of separate medians is +3.13%. The gate uses the median
of paired differences. Studio evidence and the A16 web build are in
`~/Developer/ref/codex-batch/gulch-slab-on/switch/13d3e42a8/`.
The full performance suite waits for R52.2 to release the window.
The coordinator runs A16 before merge.

### Weather and east integration · 2026-12-17

The Gulch worker tested e5d00ed1a with main fb206fe7e. The production
bake and build passed. The timed suite passed all 33 entries without
retries, with zero late compiles and 98 programs on a High visit.
Low April and July ended at 343 and 344 MiB after GC against 345.
High east peaked at 454 MiB of heap against 460 and 280.1 MiB of
geometry against 300. The paired load figures above predate these merges.

All 35 previews differed from R53 at byte level. The largest change is
the plaza in view-gulch. The eight largest changes were checked at full
size. The Studio copy at
`~/Developer/ref/codex-batch/gulch-slab-on/switch/e5d00ed1a/` contains
report.md, the logs and dist/ for the coordinator's A16 check before merge.
The build omits the art map. Stage release data and art, run pnpm data:bake,
rebuild and compare the previews for deployment. Park Tavern landed during
the run. The follow-up moves the build-log entry to avoid a conflict and
changes documentation only.

## 2026-12-17 A16 retest for #1037

Gulch owner tested bf2489b39 on fb206fe7e. The coordinator has the next
action. Compare the candidate in
`~/Developer/ref/codex-batch/gulch-slab-on/switch/bf2489b39/dist/`
with R54 on A16, especially board ready time and board and Brookwood
frame p95. See report.md beside dist for the timed pairs, profiles,
still folders and full gate. This build omits the art map. For release
stage art and data, run pnpm data:bake and pnpm build, compare previews
and redeploy. No deployment or merge yet.

The slab still draws on the first frame. Bake v3 saves the clear walking
intervals. Joined planar walls and packed attributes cut the Low board
geometry increase from 1.7 to 0.3 MiB. CPU memory grew 0.8 MiB over R54.
Six clean Studio board pairs at 6× gave 5,810 → 5,743 ms median. The
Studio did not reproduce the phone's full initial delay or frame p95 rise.
Both review rounds, release tests, both road lints and ground audits,
build and all 33 perf entries completed. April and July Low east walks
retained 341 and 342 MiB after collection against 345. No late compiles.
