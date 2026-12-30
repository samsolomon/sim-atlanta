# Buckhead Lab placement · 30 December 2026

Refs #1228 · Codex owns integration on `samsolomon/lab-placement`. Base `a03a1a813`, initial rendering code `9502509f5`, night revision `361493907`. **Keep the opening switch off.** This is a review build, pending visual approval and the coordinator’s go. No PR or deployment.

## Review follow-up

[Matched nights, the 2828 seam, opening fit and ground checks](../log/lab-placement/review/README.md). The nine towers now use City’s warm room lights after dusk. Triangle counts and admission tickets are unchanged. The 84-camera replay, focused checks and default build comparison were repeated for the revision. The timed join and full production measurements below predate the colour change. Opening work still needs a combined run.

[150 m window check](../log/lab-placement/night-close.webp) · The two grids visibly overlap at 22:02 Atlanta time on 30 March 2027. A foreground building hides most of Two Alliance at `2308,-10808,205,65,150`. At bearing 100° the High mullions split some rooms and both tiers show thin horizontal slivers. At Park Place (`316,-8179,250,65,150`) the balcony bands cut through lights on High, and small rooms join larger panes in stepped shapes on Low. I checked 2828 separately at `576,-8801,307,65,150` because the Park Place view misses it. The High upper glass shows a small light overlapping a larger pane, and both tiers show narrow strips below rooms. Two Alliance still used the day material at 18:30, so I also captured 20:05 with the night factor at 0.437. The slivers were already visible then. All captures held for 75 stable frames with no pending jobs. No rendering change in this check.

## Opening and trial

`CITY_LAB_MODELS=1` adds the Lab entries and enables City placement in the packed strip build. A normal production build still has the strip disabled. The flag defaults off and has no URL override. The same source filter feeds Vite and the downtown transport fingerprint. Turning the trial on needs fresh downtown, R16 and S1 proofs and a web rebuild. It uses the existing strip packets, with no feed, worker, texture or service changes.

On the same public data, a recursive byte comparison of independently built Vite outputs matched all **204 app files**. Main rendered the 35 share JPEGs once. Holding those fixed and running `writeSharePages` again for the 253 pages gave **492 identical files**, including the previews. Both directory hashes were `b9422cdd816dfb90e81b09eeda3acedae026e8f30b4d8c1980a4475a8f17f904` (sorted relative paths, NUL after each path and the raw SHA-256 of each file). This staging set omitted the optional art map. Both comparison builds reported the same stale downtown bakes. The enabled measurement build used fresh ones.

## Placement

[Camera index and contact sheets](../log/lab-placement/README.md). All dimensions are metres. [Five Points projection](../../web/src/core/scene-data.ts) of each model reference, rounded to 0.1 m here. Village adds the local offsets (99, 90), (−37, 205) and (−9, 90) to the common projected point. The OSM outlines, Overture plans and reference photos are linked in the four source handoffs below. Model heights include plant or spires where present. Night lighting is illustrative throughout.

| Model | Latitude, longitude | x, z | Geographic group | Packed leaf | Height | Far | Low | High |
|---|---|---|---|---|---:|---:|---:|---:|
| Salesforce Tower | 33.8467684, −84.3571111 | 3188.5, −10326.5 | Lenox | 42/27 | 130 | 12 | 372 | 762 |
| Elora | 33.848675, −84.366987 | 2275.5, −10538.5 | Tower Place | 41/26 | 128 | 12 | 514 | 1,584 |
| 2828 Peachtree | 33.833038, −84.385347 | 578.1, −8799.7 | Village/Roswell south | 38/29 | 128 | 12 | 1,027 | 2,269 |
| Park Place | 33.827464, −84.388162 | 317.9, −8179.9 | Village/Roswell south | 38/29 | 128 | 12 | 1,478 | 5,088 |
| Two Alliance | 33.8511177, −84.3666274 | 2308.7, −10810.1 | Tower Place | 41/26 | 125 | 12 | 258 | 798 |
| Three Alliance | 33.8520568, −84.3674732 | 2230.6, −10914.5 | Tower Place | 41/26 | 122 | 12 | 482 | 1,768 |
| Monarch | 33.8517904, −84.3644429 | 2510.7, −10884.9 | Phipps | 41/26 | 118 | 12 | 1,094 | 2,660 |
| Tower Place 100 | 33.847444, −84.370955 | 1908.7, −10401.6 | Tower Place | 40/27 | 123.5 | 12 | 592 | 1,338 |
| Realm | 33.845788, −84.369309 | 2060.8, −10217.5 | Piedmont/Peachtree | 40/27 | 114 | 12 | 1,296 | 3,966 |
| Resurgens Plaza (held) | 33.8465918, −84.3560255 | 3288.9, −10306.9 | Lenox | 42/27 | 103 | 12 | 824 | 2,628 |
| Village north | 33.8395, −84.380 | 1171.4, −9428.3 | Village/Roswell | 39/28 | 30 est. | 58 | 996 | 3,132 |
| Village south | 33.8395, −84.380 | 1035.4, −9313.3 | Village/Roswell | 39/28 | 22 est. | 43 | 493 | 1,945 |
| Village Peachtree | 33.8395, −84.380 | 1063.4, −9428.3 | Village/Roswell | 39/28 | 9 est. | 26 | 174 | 474 |
| **Placed, 12** | | | | | | **235** | **8,776** | **25,784** |

The geographic groups describe the camera neighbourhoods. Mesh ownership follows the **five actual packet leaves** above, including the two southern towers beyond the Village camera. Each uses the leaf’s existing draw, so a pair can still be merged by Skyline. Counts include the original Lab box at each tower, measured from its vertex count. The full list would be 247 far triangles. In the overview 235 replace 633 generic triangles, a net reduction of 398 on either tier. Elora’s previous 6.4 m building and both low Peachtree wedges were absent from the overview. The same replacement runs before tree extraction on sharp rows, where 235 replace 681. The original budget tickets remain intact. The index prefix is compacted in place, and the tree and lamp suffix stays in order. If the footprint or available space changes the original row survives.

**Distant cost on Low and High** is zero added draws, programs and resident packet bytes. Even gross 235 is below Low’s 2,466 and High’s 2,978,700 spare. No new renderer material or texture for these forms. A sharp row pays one additional draw per visible near model, including Tower Place’s green lights. Each Lab near model has two draws before merging, except Tower Place’s three. Near admission at 620 m and release at 700 m use camera distance and the existing strip ledger. The box returns on release and remains on refusal. The Village trio together reserves 419,076 B Low against the earlier 630,011 B margin. The other nine never all load together.

**Held for after opening** — Resurgens needs the [Lenox span](../../pipeline/scripts/tile_footprints.py). At (3342, −10329) inside the surveyed span the Lab’s solid parking base covers local (56.6, 10.1). It would replace a 287.1 m NAVD88 soffit with solid wall down to about 282.5 m. The existing measured massing stays in City. Atlanta Plaza duplicates Salesforce and is excluded. No Atlantic deck work.

## Visual evidence and open points

- [Glass towers](https://github.com/samsolomon/sim-atlanta/blob/696e09cd3/docs/handoffs/lab-large-plain.md) include Salesforce’s surveyed 126 m roof, estimated terrace caps and 130 m plant. The Alliance towers retain the Lab’s estimated curtain walls.
- [Residential](https://github.com/samsolomon/sim-atlanta/blob/5ec3d87f9/docs/handoffs/lab-towers-resi.md) includes Realm’s atrium extending into its court and Park Place’s east porte-cochère. Elora changes from grey in shade to cream in sun.
- [Offices](https://github.com/samsolomon/sim-atlanta/blob/4a4cdbc6e/docs/handoffs/lab-towers-office.md) include Monarch’s estimated southeast window treatment and Tower Place’s green night strips.
- [Village](https://github.com/samsolomon/sim-atlanta/blob/f350989df/docs/handoffs/lab-village-district.md) uses the rebuilt street-facing blocks. The paseo screen dates to December 2022. Its current appearance and the residential bars’ heights are uncertain. Lighting uses dusk references and estimated windows.

## Checks

[Peak camera samples](../log/lab-placement/peaks.jsonl) cover 24 poses per tier in each direction. Spring goes forward, winter night returns. The route includes the [five earlier groups](https://github.com/samsolomon/sim-atlanta/blob/db619f1f8/docs/handoffs/buckhead-lab-spare.md) plus a southern visit for 2828 and Park Place between Lenox and Phipps. Maxima are independent across frames, including staging. The changed route means differences can include the outgoing selection. All 96 settled without a missed or pending target.

| Area | Tier | Triangles | Draws | Programs | Bytes | Bytes spare | Earlier spare |
|---|---|---:|---:|---:|---:|---:|---:|
| Village/Roswell | Low | 977,141 | 116 | 82 | 102,130,437 | 630,011 | 630,011 |
| Piedmont/Peachtree | Low | 985,574 | 113 | 82 | 99,464,940 | 3,295,508 | 3,295,508 |
| Tower Place | Low | 977,897 | 115 | 82 | 94,670,780 | 8,089,668 | 8,543,912 |
| Lenox | Low | 980,565 | 113 | 82 | 97,274,902 | 5,485,546 | 5,485,546 |
| South | Low | 948,140 | 112 | 82 | 99,243,583 | 3,516,865 | — |
| Phipps | Low | 919,775 | 115 | 82 | 90,096,918 | 12,663,530 | 13,255,226 |
| Village/Roswell | High | 1,380,451 | 167 | 96 | 195,413,562 | 22,690,246 | 22,690,246 |
| Piedmont/Peachtree | High | 1,449,077 | 168 | 96 | 198,142,323 | 19,961,485 | 19,961,485 |
| Tower Place | High | 1,447,978 | 174 | 96 | 194,221,107 | 23,882,701 | 24,444,749 |
| Lenox | High | 1,475,807 | 172 | 96 | 191,988,548 | 26,115,260 | 26,115,260 |
| South | High | 1,169,066 | 161 | 96 | 194,085,855 | 24,017,953 | — |
| Phipps | High | 1,286,906 | 166 | 96 | 166,349,301 | 51,754,507 | 53,470,627 |

Village’s tightest Low swap at `1100,-9730,180,53,400` has the three shops at far detail. Winter `1100,-9547,205,60,210` admits all three and peaks at 101,889,321 B. The separate still route reached 217,432,161 B on High, only 671,647 B below the strip limit. Treat that margin as occupied until the opening bake is tested.

### Ground and geometry

`pnpm audit:ground` ran in Chrome on the enabled camera-test dev server, 0.5 m step, both tiers. I aimed the audit page at R16 to finish mounting all 13 boards. [Ground-layer results](../log/lab-placement/ground.json) exclude context-only building meshes. Streets reached 224 cm penetration on both tiers at the north corner, bridge approaches 16 cm, landscape 135 cm High and 22 cm Low. Low ballast had 62 penetrating samples (15 cm worst) and ground cover two (3 cm worst). These are host-board findings beyond the placement area. This audit does not certify streamed towers.

The [packet test](../../web/src/city/tiles/lab-models.test.ts) checks all five overview and ten sharp packets from road overlay `9972984e`. Building walls extend down to the minimum triangle vertex height around each site. No new walks, slabs, ground paint or terrain cuts. Unchanged grades can cover part of a low storey. The highest sampled Monarch outline point sits 6.4 m above the model origin, below the 9 m first office band. Inspect the southeast lobby before sign-off. The [gallery](../log/lab-placement/README.md) includes 72 model views and 12 opening views. Every model view charged its own near ticket. The three alternate close angles avoid nearer buildings.

TypeScript passed. With staged packets the focused runtime, skyline, landmark, placement and build-flag tests passed 56 enabled and 55 default, with the enabled-only range swap skipped by default. These checks include a full ledger refusal, night lighting and restoring the box without changing adjacent triangles.

### Joined strip

[Eight timed returns](../log/lab-placement/joins.jsonl) on `9502509f5` matched the [baseline](https://github.com/samsolomon/sim-atlanta/blob/db619f1f8/docs/handoffs/buckhead-lab-spare.md) maxima for all four rows. Winter night and spring day both mounted. Low’s highest triangle reservation was 2,216 below the 1,499,750 joined stop line and 2,466 below 1.5 million. High R16 used both the pre-existing 218 draws and 98 programs, leaving two draws and no additional strip program.

| Join | Tier | Triangles | Draws | Programs | Peak bytes | Bytes spare |
|---|---|---:|---:|---:|---:|---:|
| R16 | Low | 1,485,203 | 208 | 83 | 102,562,088 | 198,360 |
| S1/S2 | Low | 1,497,534 | 187 | 82 | 92,901,986 | 9,858,462 |
| R16 | High | 2,521,300 | 218 | 98 | 199,975,464 | 18,128,344 |
| S1/S2 | High | 1,954,948 | 186 | 97 | 180,996,846 | 37,106,962 |

The [tile plan](../plans/i285-tile-tree.md) assigns 100 MiB to Low selection. The current ledger enforces 98 MiB. Peak selected bytes equal 97.81 MiB. **If 100 MiB is a whole-page JavaScript heap requirement, this does not pass.** Chrome’s separate after-GC heap reached 346.0 MiB Low and 436.8 MiB High on the join route. The earlier baseline also exceeds 100 MiB of page heap.

### Production cameras

[Production suite output](../log/lab-placement/perf.txt) on the same rendering code with the Lab switch enabled. This harness runs the ordinary host without the packed strip. The peak and join checks above exercise the actual placements. To yield to opening work, a local launcher gave each synchronous build, camera and sweep its own timed ticket within a single invocation of the unchanged budget runner.

All 39 rows passed their ceilings with zero retries. High night board held at **495/495 calls** with 5,821,035 triangles. High visit reached 98/100 programs, and the three High daytime boards used 95, 94 and 94. All four program counts enter review reserve. Low Atlantic NE retained 4,746 triangles of spare. Low R16 visit freed 13.8 MiB geometry and 39 MiB heap against the stay camera. Both program sweeps held their ready counts, 82 Low and 97 High, with zero late compiles. No ceiling changed. These are Studio Chrome runs, with no device timing claim.

## Reproduce

Use the road overlay above with its strip directory under `CITY_STRIP_ROOT` and matching public data. Run heavy commands through the Studio perf lock. Give opening jobs priority and use separate timed tickets for the last three commands.

```sh
export CITY_STRIP_ROAD=1 CITY_LAB_MODELS=1
(
  cd web
  pnpm exec tsc --noEmit
  pnpm exec vitest run --config vite.bake.config.ts scripts/r16.bake.ts scripts/s1.bake.ts scripts/downtown.bake.ts
  pnpm exec vite build --config scripts/tiles/candidate.config.ts --mode camera-test --outDir ../data/camera --emptyOutDir
)
cp -R "$CITY_STRIP_ROOT/strip" data/camera/
node web/scripts/tiles/lab-spare.mjs data/camera
node web/scripts/tiles/join-budget.mjs data/camera
env -u CITY_STRIP_ROAD -u CITY_STRIP_ROOT pnpm test:perf
```

For the off comparison, unset all three variables. Build the base and branch independently with Vite against the same snapshot via `CITY_PERF_PUBLIC`. Run the base share preview script once, copy only its JPEGs to the branch output and regenerate the HTML there with the same page list and clip. Compare both directories recursively, including `s/` and `previews/`.

## Build log

30 December 2026 · Looking north from Atlanta, the first thing we had to find was a missing tower. The old map gave Elora just 6.4 metres, too short to make the distant skyline. The new 128-metre building fits in the space left by simplifying its neighbours. Across five map tiles, twelve [Buckhead models](../log/lab-placement/README.md) use 235 distant triangles where the old buildings took 633. Up close, the three Village blocks together cost 419,076 bytes on Low. The next building needs a different kind of work. A solid base under Resurgens would wall off part of the Lenox portal, so that one stays in the Lab.
