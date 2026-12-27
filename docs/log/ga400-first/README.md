# GA 400 over I-85 and under Atlanta Financial Center

[![I-85 flyover first, then Peachtree and the two AFC portals](high-day.webp)](high-day.webp)

[High night](high-night.webp) · [Low day](low-day.webp) · [Low night](low-night.webp) · [Measured frames](frames.jsonl) · [Handoff](../../handoffs/ga400-first.md)

**Before** reconstructs ground paint over the study terrain. The lab holds the AFC building and illustrative train in place on both sides. **After** uses indexed road-kit meshes. The stack already existed in the survey lab. The comparison is entirely offline. Released City is unchanged. The dedicated packing control compares the new road geometry before and after indexing. All 16 pairs matched pixel for pixel at 1280 × 720 before WebP encoding.

## Full-size views at 150 m

| Target in City metres and NAVD88 height | Azimuth / tilt | Low | High |
|---|---|---|---|
| I-85 stack 3130, −7665, 270 | 35° / 54° | [Day](stack-low-day.webp) · [Night](stack-low-night.webp) | [Day](stack-high-day.webp) · [Night](stack-high-night.webp) |
| Peachtree 2216, −10386, 303.15 | 215° / 53° | [Day](peachtree-low-day.webp) · [Night](peachtree-low-night.webp) | [Day](peachtree-high-day.webp) · [Night](peachtree-high-night.webp) |
| AFC north 2262, −10338, 296 | 210° / 69° | [Day](north-low-day.webp) · [Night](north-low-night.webp) | [Day](north-high-day.webp) · [Night](north-high-night.webp) |
| AFC south 2370, −10196, 293 | 48° / 78° | [Day](south-low-day.webp) · [Night](south-low-night.webp) | [Day](south-high-day.webp) · [Night](south-high-night.webp) |

Azimuth runs from +z toward +x. Vertical field is 32°. Full night uses the study lights and estimated garage and office lighting. The train nose sits 30 m from the north mouth in the north and Peachtree views, 241 m in the south view. The blue boxes show the existing lab ghost proxy. See the [photo record and its night coverage gap](../ga400-register/README.md) and [approved shell](../afc-tower-detail/README.md).

## What the placement measures

The two windows use the [OSM and USGS survey](../../../pipeline/prototypes/ga400/README.md) and [crossing register](../../../pipeline/prototypes/ga400/register.csv). Axes and lane tags come from [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). Surface heights use local [USGS B2](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) and [B3](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B3_2018/ept.json) bands in NAVD88, without a global offset. The lab subtracts 323.8 m.

* The stack uses the 520 m square around (3110, −7655). Keep the complete survey axes for the fork and abutment solves. The 280 m inner square leaves 120 m on every side. At (3093, −7666) and (3144, −7644) class 17 gives 279.72 and 278.66 m. The lower ramp and I-85 levels of 271.06 and 260.52 m are inferred. The kit generates tapers, shared shoulders, guards, paint, piers and landings.
* The 730 m AFC square around (2260, −10380) includes Peachtree once. Its inner 490 m square leaves 120 m for context. The 100 m south tie on way 197122543 reaches z ≈ −10108.5, inside that halo. The two windows stay separate. No corridor between them or new trail or rail alignment is implied.
* [Peachtree](../../../pipeline/prototypes/ga400/peachtree.json) uses one fitted seven-lane slab and two sidewalks. B3 class 17 gives 303.15 m near the crossing. The common section, cut, approach fits and support locations are estimates. Use both three-lane highway axes under it. The seven full runs and four 96–100 m tie-ins use class 2 endpoint bands, linear grades between them and the kit's terminal crossfall. Outer tie samples on 678209707, 90113474, 40010290 and 197122543 are 292.83, 292.82, 283.67 and 282.91 m respectively. Formation extends 7.25 m either side of each axis.
* The [shared AFC contract](../../../pipeline/prototypes/ga400/afc.json) gives west and east highway ends of 291.73 to 286.15 m and 291.41 to 286.62 m from north to south. The 16.2 m road and 5.2 m track openings, 6.6 m headroom, 4 m dark recess, 303.6 m floor and rail offset are study estimates. The rail axes remain in the pier exclusion index. No boarding or North Line grade is assigned. A three-lane 14.25 m road envelope leaves 0.662 and 0.740 m against the estimated walls. Swept CQ400 margins are 0.544 and 0.556 m.

Road lint on the packed faces gives 17.09 m over I-85, 7.67 m over ramp 38985094 and 9.49 m above the GA 400 tread under Peachtree, both tiers. These minima use a 0.95 m assumed structural depth. The two covered road sections have 6.481 and 6.477 m minimum sampled headroom under the lid. The tests probe five lateral positions to ±7 m every metre along all eleven runs, plus the nine joints within 2 mm. The centreline checks use the kit's original height lookup after byte-exact decoding of the indexed batches. This covers the named crossings only.

## Cost of keeping both windows

| Loaded geometry | Low bytes / triangles | High bytes / triangles | Draws |
|---|---:|---:|---:|
| Roads and instanced supports | 729,644 / 26,598 | 729,104 / 26,592 | 4 |
| AFC batch finish with rail approaches | 628,884 / 5,823 | 676,836 / 6,267 | 9 |
| Both terrain grids | 1,371,174 / 58,721 | 1,710,424 / 73,556 | 2 |
| Total | 2,729,702 / 91,142 | 3,116,364 / 106,415 | 15 |

Count the allocated attribute, instance and index buffers, including the whole study halo. The train is existing lab context and excluded from placement geometry. Draws above are unbatched across sites and exclude shadows. Indexing saves 656,136 Low and 656,352 High road bytes versus the same unindexed placement. The kit still holds separate CPU sampling data. No heap saving is assumed.

| Chrome study after GC | JS heap bytes | Backing store bytes | Max rendered triangles / draws | Programs / textures |
|---|---:|---:|---:|---:|
| Low stack | 19,257,960 | 9,696,559 | 39,954 / 3 | 4 / 2 |
| Low AFC | 21,295,160 | 12,313,337 | 58,200 / 19 | 6 / 2 |
| High stack | 19,256,768 | 9,739,727 | 41,882 / 3 | 4 / 2 |
| High AFC | 21,480,496 | 12,714,935 | 71,545 / 19 | 6 / 2 |

Each page ran in its own Chrome process. Render counters include the train where present. Relative to the existing study with the same AFC finish, the change adds **zero programs, textures or draws**. Forced-GC heap deltas were +13,864 / +401,408 B Low and +12,888 / +399,336 B High for stack / AFC. These single observations cannot certify City. HEW peak 460 MiB, Low geometry 210 MiB, Low heap after GC 370 MiB and peak 400 MiB remain unmeasured in combination. Keep the High 98/100 program gate and ten-program reserve unchanged.

### Offline R16 stress projection

Charge both complete windows once to every archived 5A southern construction event holding or requesting R16. Take independent maxima, with no credit for replaced terrain or batching. This excludes future stations, additional trains, duplicate upload buffers and pending packet copies. No streaming code or flag ran.

| Tier | Bytes vs usable cap | Triangles vs cap | Draws vs 220 |
|---|---:|---:|---:|
| Low, 1,629 events | 105,260,803 vs 98 MiB | 1,458,389 vs 1.5M | 219 |
| High, 1,630 events | 193,236,135 vs 208 MiB | 2,318,891 vs 5.5M | 222 |

**Hold admission.** Low misses by 2,500,355 B and High by two draws. All High events include east S1. No Low event includes both S1 and R16. The live handover, reversal and concurrent heap peaks are unmeasured. These projections use archived events. No live selection was measured. Before another junction, price displacement of existing terrain, batch the shell and lights into compatible passes and prove a continuous fallback during admission and reversal.

## Repeat offline

Use the [study setup](../../../pipeline/prototypes/ga400/README.md) with the frozen fixture. Run the following from the repository root, registering heavy steps through the Studio lock. Start the lab in a separate terminal for capture. The optional second argument to first-price.mjs is the local 5A archive directory containing the two tier-specific south-peak JSON files.

```sh
.venv/bin/python pipeline/prototypes/ga400/afc_sweep.py
pnpm --filter web exec vitest run --config scripts/tiles/roads/config.ts
pnpm --filter web exec tsc -p scripts/tiles/roads/tsconfig.json
pnpm --filter web exec vite --config scripts/tiles/roads/config.ts
node web/scripts/tiles/roads/first.mjs /tmp/ga400-captures > /tmp/ga400-frames.jsonl
node web/scripts/tiles/roads/first-price.mjs docs/log/ga400-first/frames.jsonl
```

[Legacy wall and mesh digests](legacy.json) cover both tiers on the Connector and I-20. Check against the same staged controls with ROAD_PARITY set to that file's absolute path.
