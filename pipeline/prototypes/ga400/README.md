# GA 400 crossing survey and first proof

Refs #1244. This is an offline experiment. The study data stays out of the production bundle. The shared terrain rules require a fresh production bake and rebuild. No use of the candidate as a train path.

## Evidence

[Crossing register](register.csv) covers 160 non-node pairs, including split spans and two tracks. Distances s1 and s2 are metres from each directed way's start. Top and bottom are candidate NAVD88 surface elevations in metres. The 147 directly observed upper bands and 8 lower bands include six elevated class 6 observations over rail axes. **Those six are evidence only.** No railhead, North Line design grade or station face is assigned. 13 upper and 152 lower values are inferred. A channel, covered walk or service roof proxy is unsuitable for a clearance decision. Missing road evidence must be resolved before any public bake.

The [axes](axes.json) and [pairs](crossings.csv) derive from [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright), map API extracts read 24 December 2026. Retain attribution and ODbL terms for this derived database. The mask is x −1000…3500, z −11300…−6500. Coordinates are metres from Five Points with z south. Pair locations are rounded to a metre and projected back on each line. The [12 missing lane counts](lanes.json) use USGS NAIP RGB imagery plus the connecting ways. All remain inferred. The Lenox interior paths share pavement and are not additive.

[USGS 3DEP B2](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) and [B3](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json) use separate EPT caches. Query 49 bounded 290 m windows per block serially. Each station uses one containing window per block. At 5 m intervals and each crossing, group returns within 2.4 m by class, split at gaps over 1.5 m, keep groups of four or more. Track the longest locally continuous class 17 deck or class 2 ground path in both directions, rejecting groups over 1 m thick. Allow 1.2 m plus 8% across missing steps and break at gaps over 80 m. In shadow interpolate between observations or carry the nearest level, always inferred. The upper level of a stacked crossing must never substitute for the obscured lower deck.

* Peachtree at (2216,−10386) has no B2 points in a 50 m box. B3 has 2,802 class 17 points at median 303.05. The closer 39-point station gives 303.15 above 292.68 inferred between GA 400 portals. Lenox at (2032,−10912) gives 292.63 over 283.13. The class 2 median in a wider box also includes approach pavement.
* At (3093,−7666), 274792332 is at 279.72. Beneath it 38985094 continues at about 271.06, inferred between visible stations. At (3144,−7644) the same upper way is at 278.66 above I-85 at about 260.52.
* At Canterbury, B2 class 2 at (2655.71,−8658.52) gives 276.54 from 41 points spanning 0.13 m. At (2668.90,−8677.46) the median is 276.74 from 25 spanning 0.51 m. Class 1 follows the first surface at 276.55. The two axes share the first sample. Do not count it twice. North Line B3 class 6 spans 284.18–285.43 across the highway and MARTA 400 Line 284.64–285.75. This is insufficient to distinguish rail, structure and cover.
* Nineteen windows contain both blocks. Compare means of like classes in shared 2 m cells with four or more returns per side. Class 17 overlap is sparse, only four windows and repeated cells. Median absolute differences are 0.044–0.062 m and p95 at most 0.097 m. Class 2 around (2880,−7840) differs by up to about 0.63 m across two cells. Avoid a global offset or averaging across the seam. See the local overlap log.

## Reproduction

Use a fresh external directory in D and the pipeline environment plus laspy[lazrs]. Copy the [USGS bare-earth grid](https://prd-tnm.s3.us-west-2.amazonaws.com/StagedProducts/Elevation/1m/Projects/GA_Statewide_2018_B18_DRRA/TIFF/USGS_1M_16_x74y375_GA_Statewide_2018_B18_DRRA.tif) there as x74y375.tif, SHA-256 269c95c2e82547eca4173ec87ea1c0c5acd20f294f833166999d59da501066b5.

```sh
G=pipeline/prototypes/ga400
cp "$G"/{windows.json,axes.json,crossings.csv} "$D/"
.venv/bin/python "$G/survey.py" "$D"
.venv/bin/python "$G/register.py" "$D"
cmp "$G/register.csv" "$D/register.csv"
.venv/bin/python "$G/fixture.py" "$D"
.venv/bin/python "$G/afc_sweep.py"
cd web
export ROAD_STUDY="$D/fixture.json"
pnpm exec tsc -p scripts/tiles/roads/tsconfig.json
pnpm exec vitest run --config scripts/tiles/roads/config.ts
ROAD_PARITY="$D/legacy.sha" ROAD_CONTROL=1 pnpm exec vitest run --config scripts/tiles/roads/config.ts
ROAD_PARITY="$D/legacy.sha" pnpm exec vitest run --config scripts/tiles/roads/config.ts
pnpm exec vite --config scripts/tiles/roads/config.ts
```

Open [the lab](http://127.0.0.1:5487/scripts/tiles/roads/?site=stack&tier=low) with site stack, peachtree, edge, afc or control and tier low or high. Use window.roadRender(night, held, 35, 54) after the idle support pass. The [shared kit comparison](../../../docs/log/road-kit-rules/README.md) lists the legacy differences and the cross-revision procedure. The two commands above check repeatability within a revision.

CI runs the same cases through `web/src/terrain/deck-edges.test.ts` using the checked-in [offline fixture](study.json). It includes the four small terrain grids and derived road and rail windows from the OSM and USGS sources above. The lab adds ways at the JSON input only. CI mocks the same data import in an isolated Vitest module graph. Neither path rewrites terrain source. With ROAD_STUDY unset the lab uses the same frozen data. To refresh it, regenerate the fixture, review the changes, then serialize it with `json.dumps(data, separators=(',', ':'))` and a trailing newline. The [Peachtree fit](peachtree.json) records the provenance of the manual approaches, assumed widths and inferred grade separately from the survey.

The adapter adds ways only at study module initialization. I-85 38982156 and 369529892 reuse the existing east axes. Crossing lint also probes the lower ramp at the stack and the south exit. Peachtree uses one inferred seven-lane section instead of overlapping a separately mapped turn on the shared slab. Approach grading, bank feather, support placement and terminal sections are provisional. See [proof and limitations](../../../docs/log/ga400-register/README.md).

The [AFC register](afc.json) is a shared study input. The standalone sweep needs NumPy and Shapely and rejects wall margins under 0.5 m. Use the [portal camera calls](../../../docs/log/ga400-register/README.md#atlanta-financial-center--first-massing-review) for the two ends of the same pass.
