# Lenox Road · connected High camera pilot · 31 December 2026

Refs #1517. Roads owner. Branch `samsolomon/lenox-road-pilot-1517` on R89 main after #1559. Picture review only. No visitor rollout.

The model crosses both leaves of East Paces Ferry between the station access and Oak Valley, with Lenox Road from Wright to Ferncliff Court, the two Ferncliff arms and service access through the dropped walks. The hood owns the central slab. The built area ends at junctions. Small painted side streets meet at the kerb. No shoulder stripe or end fade. Widths and stripe patterns are inferred.

Overture 2026-11-18.0 identifies two crosswalks at Lenox and East Paces Ferry. East `f133bcbe-6998-41de-9149-bcc5c9ba002e` and south `cbfd0aaa-9837-4bda-9f25-ce338b4251f3` get illustrative stripes. North `3ec7ef73-41af-4ba9-a9ec-4757306d07ad` and west `6404dd32-8503-4c30-9c0f-ba749906b7b3` are unclassified footways. The [Nearmap aerial](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9390806,4008033,-9390702,4008137&bboxSR=3857&imageSR=3857&size=680,680&format=jpg&f=image) shows the west ladder and worn bars on the north arm, clearest at the west kerb and through the construction shadow. [Esri capture metadata](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/8/query?geometry=-84.358577,33.845569&geometryType=esriGeometryPoint&inSR=4326&outFields=SRC_DATE,NICE_NAME&returnGeometry=false&f=pjson) dates it to 23 October 2025. Show all four with illustrative spacing. Current condition is unknown.

Use R86 marked strip c6285d53 and matching baked app data. Build web Vite with `--config scripts/tiles/modelled-roads.config.ts --mode camera-test` and `CITY_STRIP_ROAD=1`. Serve with its matching strip. Compare High with and without `&modelledRoads=1` by day and night at `3053,-10193,20,40,150`, `3089,-10127,-65,55,150`, `3096,-10068,5,42,150` and `3093,-9974,12,40,150`. Low keeps paint.

The study reuses the rail approach draw and gate. Both leaves must be sharp. The lamp estimate samples the baked pool alpha and compensates for the midnight hemisphere at vertices. Twilight, shadows, the perimeter of the pilot and the final sharp-leaf removal need separate release checks. Use the base street paint if capacity is refused.

Picture pass at 7389d1d36. The network adds 20,619 triangles and 5,652,210 charged bytes including two saved sheet crops. The busiest sampled local reservation was 1,196,501 triangles with 159 draws. Four swaps held 95 programs. The lamp pool is more angular at the kerb than on paint. A faint path trace remains west of the junction. Under pressure the shared ticket can drop rail detail along with the road, so separate admission before any visitor rollout. Next review the connected pictures with Sam, after correcting the original 1,200 m switch.

## Block inventory • second picture pass

The [Overture transportation release](https://docs.overturemaps.org/guides/transportation/) used for the paint is 2026-11-18.0. The west crossing is [segment eed8397d-93a5-48df-8446-acaba7fd9b34](https://explore.overturemaps.org/#17/33.84496/-84.35972), class footway, subclass crosswalk. Its three City points are (2954.33, −10119.76), (2947.68, −10125.54) and (2941.90, −10130.55). Stripe spacing is illustrative. No source image ships.

Inventory by unique segment ID prefix. The block follows the modelled arms, including mapped approaches within 17 m of street axes and 5 m of the service and cleanup axes. The table counts an intersecting way once and describes only its part inside the block. Parking outside those approaches remains on the sheet. “Omit” means intentionally left out of this mesh. Independent routes retain their paint outside the replaced footprint.

|Location|Source IDs|Treatment inside block|
|---|---|---|
|Lenox and East Paces Ferry|6404dd 3ec7ef f133bc cbfd0a|Four modelled crossings. Aerial evidence above for west and north.|
|Lenox north|d6e721 c9e519|Both walks consolidated into the raised kerbs.|
|Wright edge|0a1031 2b6495 33c83a 4f39ec 08becf 27962d d4c8c1 647131 2a9a49|Omit the next intersection’s crosswalks, returns and outer drive at the built edge. The later Peachtree pass below connects both mouths.|
|Lenox north access|1ea79d 6f185f|Model the U and the entrance. Omit interior parking spurs a99e1a d4d14e from this mesh.|
|Tower|45cc8a f02c03 3e407e ad701c 74c23c 0ea53d|Model both loops, driveway and north neck up to the drive fork.|
|Tower stairs|98fe15 6a445e 0afc2d 1ed997 8179ee|Omit separate private paths, steps and crossing stripes at the loop throat. Keep the original access paint beyond the loop.|
|West arm|eed839 bb315a|Model west mid-block and station-end crossings.|
|West walks|819f6f 5ba4b9 f8daa7|Model the road-parallel walks as kerbs. Omit separate bike tread on the shared side.|
|West drives|6c8d4e a523ed bf07bf|Model the station approach and western service circuit.|
|Outer service roads|2a2265 cd7e71 2067ca 52dfae cc9ab4 ff4a08 e456b4 41daba a07a34 d024cd|Omit detached lot circulation and car park spurs. Their outer continuations remain painted.|
|Outer station paths|ce7c2e 0ffa18 a7962c f85f36 6070d3 e440c4 26aaf4 bee26c 7998f6 4842bb|Omit the west lot’s two internal crossings, cycle connectors and detached footpaths.|
|Oak Valley side|78d61b 9ee9e8 e732f9|Model the slip from the dropped walk through the fork and its return to station access.|
|Oak Valley crossing|997f5f 4ab715|Model the East Paces crossing. Omit the second crossing across the outside road at the built edge.|
|East Paces walks|3db694 d66aa2 2b10ab|Fold the parallel walk and Path 400 into the two raised walks. Omit the separate cycle tread.|
|Oak outer walks|053f99 de5db6 e3edff 802170 8a12d9 2a2319|Omit outer returns and under-station footpaths from the mesh. Clear pale tails by the station.|
|Service underpass|08daf2 c0a1be|Keep both surface approaches up to the portals. Keep the bus return c0a1be. Leave the covered section of 08daf2 below the upper street.|
|Hood|dbd3f5 b96921 7a724c 3781e5|Model both street walks into the existing hood. Omit the duplicate station footpath spurs and clean the grass.|
|Bend|7dcb28 99b360 69c568 3c3d28|Model both driveway mouths with the walk between. Omit separate crossing bars on the short driveway aprons.|
|Ferncliff|c0ffbd 9a33be 9b3c83 3168b4|Four modelled crossings.|
|Ferncliff returns|c2439a b77247 1611ac 1d3764 577482|Fold walks into kerbs within the block. Omit the outer court loop footpath.|
|Ferncliff access|d8a29c a37baa 43a0cc d3cddb 49f83f|Model the east drive and west access with its loop. Omit the path leading away from the west entrance.|

**Southeast level check.** The paint shows a drive crossing just southeast of the signal. Overture 08daf240-f80d-4fce-8426-34a670f0d880 assigns level −1 and is_tunnel to fractions 0.383066159–0.604709871, between (3026.54, −10150.37) and (3085.12, −10187.26). The October 2025 aerial linked above shows pavement without a surface crossing. Leave the 69.2 m portal-to-portal chord underground. The north camera and a regression test check that the road above has no dropped kerbs here. No route, lane or signal data changes.

## Block pass at ad0e8edaa

At 14:00 and 22:00, also check west `2951,-10130,5,35,150`, Oak `3160,-10255,5,35,150` and tower `3012,-10215,20,40,150`. The slip meets the dropped walk, the west stripes interrupt the centre line, and the old footpath streaks beside the hood are gone. The walk top follows the station road edge. Its skirt varies in depth with the cutting. Low control charges match. West Low and High stayed at 83 and 98 programs.

|High alternative|Triangles|Geometry MiB, CPU and GPU|Including saved crops MiB|Local total MiB / 208|
|---|---:|---:|---:|---:|
|Full held|23,409|3.35|5.85|130.93|
|Far tops, unshared|16,401|2.35|4.84|129.93|
|Far tops, indexed estimate|16,401|0.88|3.38|128.46|
|Both resident at handover|39,810|4.23|6.72|131.81|

In the previous comparison the full local peak was 1,199,291 of 5.5 million triangles. Far uses one draw and the same widths. The graded daytime tops have 17,255 unique position, normal and paint combinations. Price two copies of 21 bytes per vertex and six per face. The crops add 2,618,700 bytes to either version. A diagnostic at 1,190 m suppressed the kerbs and markings in the same full buffers. The silhouette held but the daytime stripes visibly disappeared. Reject the hard switch. At df3075f44 the full road and its marks stay while both sharp leaves are resident. At the north camera (3053, −10193, 20°, 40°) the addition stayed at 23,269 triangles at 1,190, 1,199, 1,200, 1,201, 1,210 and 1,450 m at 14:00 and 22:00. Rail detail still retires independently. Check the eventual return to paint when sharp leaves unload separately. No visitor release until Sam reviews the connected Buckhead block. The Peachtree extension follows below.

## Peachtree at Piedmont through Lenox · first comparison

High picture study at f7635f76c. From the repo root, supply the Overture 2026-11-18.0 downtown road GeoJSON used for the reserved strip. Generate the optional camera input outside the repo and pass its absolute filename to the camera build above.

```sh
uv run --no-project --with 'shapely>=2.1' python web/scripts/tiles/peachtree-study.py "$ROAD_GEOJSON" "$PACK"
export PEACHTREE_STUDY="$PACK"
```

The generator prints the selected link IDs. Follow the divided spine through both terminal junctions. Take the side streets to mapped ends, adjoining junctions or portals. The existing kit owns the GA 400 overpass. Leave service drives on their own ground underneath. The nominal widths, 2.4 m walks, kerb radii, stripe spacing and lamp interpolation are illustrative. No live route, traffic plan or signal changes.

|Group|Treatment|
|---|---|
|Piedmont and Terminus|Continue both south carriageways to the next junction, connect the avenue and place through to Piedmont, retain the turning link.|
|Tower Place and Highland|Connect the west streets back to Piedmont. Follow the mapped Highland tunnel limits. On the east keep the 20 m path between the vehicle sections on paint, with the residential section beyond through (2544, −10014).|
|GA 400 and Stratford|Leave through surfaces in the existing deck area to the kit. Keep the access roads. Carry Stratford to (2179, −10891) and Wooddale to (2433, −10382).|
|Lenox and Phipps|Keep the Phipps return and both northwest streets to the next junctions, split the two tunnel sections at their portals and continue southeast to the Wright end of the pilot.|
|Service and pedestrian links|23 service links include dropped openings in the walk. Leave buried runs out of the surface. Stripe mapped crosswalks where they overlap asphalt. Independent footways and parking aisles beyond the selected links retain their paint.|

At f7635f76c the four indexed tiles covered 90 roadway links in 94 above-ground runs after removing four tunnel spans. Decoding the packed triangles and comparing their union with the source axes found zero missing runs longer than 0.10 m with 0.05 m tolerance. Exclude the existing deck rectangle from the through-road check only. All drive axes were checked there too. Use matched views to judge the joins.

|Sharp leaf|Triangles|CPU and GPU bytes|
|---|---:|---:|
|0/40/26|4,033|167,424|
|0/40/27|27,951|1,241,436|
|0/41/26|22,340|1,026,306|
|0/41/27|5,814|245,076|
|All four|60,138|2,680,242|

The previous total was 2.56 MiB and up to four draws, sharing the existing material. Each tile reserves its decode and night readback before attachment. The 792,356-byte JSON input is embedded for camera builds only. Its string and JS overhead are separate from the resident buffer figure. A visitor implementation needs streamed packets and checks on the phone. No CPU heap or frame timing claim.

Compare High at 14:00 and 22:00 EST on 29 December 2026, 150 and 400 m. Use Piedmont (1869, −9988, 15°, 40°), Highland (2090, −10147, 10°, 40°), bridge (2240, −10420, 5°, 35°), Stratford (2335, −10533, 5°, 35°), Lenox (2740, −10748, 5°, 35°) and the side-road views. The bridge still reads as a lighter slab. Pale paint remains alongside some walks, including Highland. Wooddale joins the painted car park, and the east Highland vehicle ends meet a softer painted path. The Lenox northwest tunnel approaches are still visible on the underlying sheet. These transitions need picture review before extending the pilot.

Across 52 matched High views, peak reservations were 1,260,222 of 5,500,000 triangles, 135,897,898 bytes (129.60 of 208 MiB) and 163 draws. 18 tests passed in the road study and north-detail suites. The study scripts passed strict TypeScript checking. West replay held Low at 1,487,149 triangles, 208 draws and 83 programs, and High at 2,533,977 triangles, 218 draws and 98 programs. This is camera evidence only. No visitor release or cap change. Sam reviews the whole block before the next rollout.

## Peachtree review · High camera study

At ffe3ff294 compare with 0fcbd3d15, both with the study enabled. Use the camera setup above at 150 and 400 m in daylight and at 22:00. The pack generator uses the same Overture reserve. Regenerate the optional file and rebuild the camera bundle. No visitor bake, route, traffic, tier limit or deploy change.

|Check|View and result|
|---|---|
|Phipps|2585, −10872, 10°, 35°. The parallel strips are the buried Lenox directions 1b5c0e64 and d1d7e82d. Suppress their old paint between portals. Connect Phipps 8d3acfab and Monarch 56bba42c across surface link 7145ad52. The R89 follow-up below replaces the flat entrances with graded approaches.|
|Opposing traffic|Piedmont south (1925, −9853, 8°, 35°) and Stratford (2335, −10533, 5°, 35°). Inferred yellow lines trace the space between opposed axes on shared asphalt or the centre of a single two-way approach. Keep them off raised medians and out of the major junctions and crosswalks.|
|Decks|Peachtree (2240, −10420, 5°, 35°), Lenox (2017, −10897, 4°, 32°). Follow Midtown street-bridges.ts by applying PAL.asphalt only to the 39 PALE tread vertices in the pinned pack, including on context restore. Keep the concrete, walks, markings and Bynum path.|
|Walks|Highland (2090, −10147, 10°, 40°) and Wright (2981, −10319, 10°, 35°). Mask the old casing on each active canvas while preserving lamp alpha. Keep the two independent Lenox crops clear of Peachtree restoration. Connect the Wright and garage mouths to the existing paint. The garage upper level stays outside the study.|
|Unload|Highland, daytime and night. At 2,240 → 2,260 → 2,160 → 2,140 → 150 m the active Peachtree mesh count was 4 → 0 → 0 → 4 → 4. Overview uses paint. The loss of detail is visible.|
|West|Brookwood (1000, −6400, 0°, 53°). Replay sampled 596 Low and 679 High frames. Neither tier held a Peachtree mesh or ticket. Low peaked at 1,487,149 triangles, 208 draws and 83 programs. High peaked at 2,533,977 triangles, 218 draws and 98 programs.|

All four Peachtree leaves together now cost 64,080 triangles and 2,901,888 bytes for CPU and GPU buffers. Including saved sheet pixels, the largest observed Peachtree reservation was 10,512,580 bytes. Peak total reservations in the camera sample were 1,262,124 triangles, 163 draws and 139,815,592 bytes. The embedded camera input is 891,427 bytes separately. This study still needs streaming, independent release review and a phone pass before any production use.

On unload, the road stays painted without a gap. The bridge markings still fade at the Stratford approach. At Wright the garage kerb projects slightly into the mouth and the side arms meet softer paint beyond the modelled edge.

## Lenox station and Phipps · High study on R89

[Station aerial](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9390926,4007846,-9390516,4008256&bboxSR=3857&imageSR=3857&size=1100,1100&format=jpg&f=image). Overture maps two bus-only legs. The earlier mask mistakenly cleared the straight leg as a duplicate. The return `c0a1bee0-4442-4e36-b6b9-3eede3797e34` now runs 261 m from the garage past the station to the western turn. The Lenox approach stays above it. The opposite leg `08daf240-f80d-4fce-8426-34a670f0d880` still has its 69.2 m covered section. Neither introduces an at-grade turn.

[Phipps aerial](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=-9391485,4008735,-9391149,4009071&bboxSR=3857&imageSR=3857&size=1100,1100&format=jpg&f=image). The four rectangles marked two real underpasses. Overture puts the covered lengths of `1b5c0e64` and `d1d7e82d` at 57.1 and 57.9 m. The study replaces the rectangles with continuous lower pavement, four open approaches and retaining walls. The 75 m approaches and 5 m drop relative to local ground are estimates. The original terrain stays available to rail sampling and returns when the study unloads. The pilot affects only the High camera build. The release data, route data, Low view and public app are unchanged.

### Mask inventory

Intersect the November Overture vehicle centre lines, including unknown road class, with the union of both Lenox crop masks and the Peachtree cleanup polygons. Subtract all drawn asphalt triangles and approach pavement with 4 cm tolerance for quantisation. Of 50 ways touching the final masks, 49 have no uncovered centre line. The table shows both corrected drives and the only remaining exception.

|Way|Masked outside asphalt|Reason|
|---|---:|---|
|8d3acfab Phipps Drive|0 m|Restored 4.26 m through the junction.|
|56bba42c Monarch Drive|0 m|Restored 4.29 m through the junction.|
|08daf240 bus circuit|60.07 m|Inside the mapped 69.2 m tunnel only. Surface approaches remain visible.|

The original bus return lost 248.06 m to the Lenox mask. Its remaining masked length outside modelled asphalt is zero. Removed mask overlap at Oak Valley 591ad18d (6.02 m), service link 766c0a7e (2.40 m) and unknown-class 5b4ce38a (7.04 m). The audit covers axes, so it cannot rule out edge pixels lost to filtering. The pilot also turns the walks out at dropped drives and discards clipped yellow islands smaller than 0.65 m².

R89 base ccc7e3472 with camera-test mode and modelledRoads=1. The release comparison verified 644 data and strip files including c6285d53 and lenox-v1. Compare hood, north, Phipps, Piedmont, Stratford, Oak Valley, tower loop and Wright at 150 and 400 m, 14:00 and 22:00. Extra views look along the cuts from (2607, −10882, −47°, 66°) and (2570, −10882, 132°, 65°). The two extra views have no earlier match.

## Phipps surface junction · 1 January 2027

High camera build 3853e6e0a against 4db677983 on R89 ccc7e3472, same 644 verified data and strip files, overlay c6285d53 with lenox-v1. Twelve pairs cover Phipps and both views along the bores at 150 and 400 m at 14:00 and 22:00. Strict study type checking, the camera build and 25 tests passed.

The aerial above shows a full junction. The former kerb stops were wrong. Both drive axes now cross the centre street. The four zebra crossings and inbound stop bars use illustrative spacing. Yellow separates opposing centre traffic. The square shares asphalt because a crisp brick boundary would need a separate geometry split. The three surface IDs are absent from the R89 strip traffic paths. [Signal and traffic follow-up](https://github.com/samsolomon/sim-atlanta/issues/1517#issuecomment-8273616545).

These views peaked at 1,173,220 reserved triangles, 127.94 MiB, 160 draws and 95 programs. These are local samples. The earlier West replay reached 218 draws and 98 programs without the Peachtree detail.

### Visitor path · estimates only

- R90 review target. Sam sees the block, then the coordinator decides whether to proceed. This draft alone enables no visitor roads.
- R91 integration target. Move the camera-only hooks into a High feature gate, generate and pin road assets in the release pack, stream and charge per leaf including decode and saved paint, and retain the existing Low and denied-load paint.
- R91 candidate target. Repeat capacity, West and phone checks on the integrated release. High limits are 5.5 million triangles, 208 MiB, 220 draws and 98 programs at West. Exercise removal and re-entry, refusal, context restore and twilight in both directions. Check paint, traffic height, lamp pools and memory after each switch. Day and night stills alone do not cover these transitions.
- R91 earliest visitor estimate if all checks and release approval land together. Allow R92 or later if they need another pass. No release is booked.

## Portal review · 1 January 2027

Roads owner · Refs #1517 · Camera study 7568a5ad9 on R90 9e22357b3. The High camera build used modelledRoads=1 and groundTraffic=1. All 644 data and strip files matched the release manifest, including 8b9ecacd and lenox-v1. The study type check, camera build and 26 focused tests passed. No visitor switch, release route edits, phone run or timing claim.

The four Phipps ends have concrete frames, cap rails, lighting and continuous lining. The planted lids flank a brick crossing. The estimate for heights, ramp grade, trees and lamps is illustrative. At Lenox the station and solar canopy hide the bus drive from some directions. The study grades its 25 and 33 m approaches separately from the road above. See the day and night sheets, the 17 m bus and 24 m Phipps inspection views and the two sequences in the portal review. These close cameras go beyond the normal orbit. Also checked the Peachtree bridge and station hood. The street continues at both.

| Addition | Triangles | Geometry or resident charge | Draws |
|---|---:|---:|---:|
| Phipps leaf against earlier study | 1,607 | 65,400 bytes | 0 |
| Brick alone, included above | 44 | 2,880 bytes | 0 |
| Lenox east cut and packet before subtracting displaced flat drive | 1,227 | 860,780 bytes | 1 |

No added textures. The largest readings across 24 ordinary frames were 1,265,556 reserved triangles, 142,277,726 bytes, 163 draws and 96 programs. The samples do not establish West or release margins.

Both lower routes take about 6.4 seconds under cover at 9 m/s. The four mouths sampled within 0.001 m of a 5 m drop, with zero drop for the upper road. A one-second traffic sweep showed each car entering, staying below the lid and emerging without queuing for the crossing above. The still sequence advances only the arterial clock. The camera experiment joins the two existing approach pairs, using the archived middle of 1b5c0e64 and an inferred 57.9 m chord for d1d7e82d. No extra fleet was requested. For production, estimate one typed traffic change and two through-route checks, with one missing interval to confirm or derive and no new lane mesh. Verify both signal exclusions, fleet allocation, fallback on denial and restoration with the traffic owner. Keep the two Lenox leaves atomic. The experiment alone cannot guarantee safe independent eviction. No camera transforms may enter the visitor build. Sam reviews these pictures before activation under the R91 plan.

### Phipps winter follow-up

The eight lid trees retain their individual scale and turn and use the strip's five-sided winter veil in place of branch spikes. In the High December daylight 150 m Phipps view on R90 with overlay 8b9ecacd, reserved triangles fell from 1,172,879 to 1,172,735 and bytes from 134,218,816 to 134,216,360. Draws rose from 160 to 161 and observed programs from 88 to 89. These are camera samples only. Recheck program sharing and West before visitor integration. The crossing uses varied vertex colour in the existing batch. The continuous lintel and shaded lower pavement remain in the day and night views.

### Review follow-up · Lenox lighting and Phipps traffic

The camera study samples lamp alpha independently along each leaf axis. At x = 3113 on the 1,152-pixel Lenox sheet the correct column is 260 (formerly 163). At 22:00 on the verified R90 overlay 8b9ecacd, all 326 eligible bus-packet vertices sampled identical alpha at their old and corrected locations. The coordinate error was real, with no measured lighting change on this pin.

The High camera uses the same two joined Lenox Road through paths for bus snaps and arterial traffic with or without the Midtown join. Surface approaches keep their own IDs. In Chrome with modelledRoads=1 and groundTraffic=1 the old bus stayed at street height and held its previous fix under cover. City has no timetable buses, so this check injected synthetic observations through the bus snap and rendering path. Drops at approach, middle and exit were 3.16, 5.00 and 3.00 m northwestbound and 3.25, 5.00 and 3.09 m southeastbound. The same check passed without groundTraffic. Both car height paths returned 5 m at the mouths to within 0.001 m and 0 m for surface controls. The inferred chord is a study aid only. Confirm the missing alignment, snap ambiguity and fallback with the traffic owner before using this in the visitor build.
