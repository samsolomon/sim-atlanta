# South band plan

Draft for Sam, 2026-11-29. **Preparation only: no City code, scene geometry or board wiring.**
It follows your order of 2026-11-28 ([east plan](east-extension-plan.md) §1): road kit, bridges,
the I-20/Connector junction and a south band below I-20 all come before the east. The build starts
after two road-kit PRs land, the I-20 junction (`samsolomon/road-kit-i20`, in flight) and its
bank-carve follow-up.

Numbers are tagged **M** (measured, with source) or **E** (estimate). Scripts and results are in
[`log/south-band/`](log/south-band/tools/README.md).

## Summary

1. **Extent.** x −1000…1800, z 1100…2800: **4.76 km²** (M) in three rows. It takes in 99% of
   Summerhill, 76% of Mechanicsville and 31% of Peoplestown. At this south edge no bridge is cut.
2. **Data.** Every source covers it. The pinned DEM tile has no gaps. About 2,900 buildings,
   233 km of roads and paths, 4,776 tree crowns and 15.5 km of surface rail (M). Weak spots:
   building heights, and a 2018 DEM that predates much new construction.
3. **Lost decks.** **None found outside building footprints.** Every flat, hard surface more than
   6 m above the DEM there sits on a mapped bridge. The stadium's own footprint needs a separate
   check at build time.
4. **Roads.** 21 road bridge ways, 19 walk bridges, the MARTA viaduct, two level crossings, 23
   banks, 37 ramp runs at grade and 24 merges and diverges. 70 of the 92 motorway ways are not in
   the road kit's way list yet (M).
5. **Perf is the gate.** The rows cannot be resident under today's ceilings (about 30 MB of
   geometry on Low and 66 MB on High, generic content only). They must show as white until the
   camera comes near, and be unloaded afterwards. Area unload is not built.

### Decisions for you

| # | Question | Recommendation |
|---|---|---|
| 1 | **South edge:** z 2800, 2900 or 3100? (§1) | **2800.** 2900 is the alternative if the Pryor Road approach should sit well inside the board |
| 2 | **Board outline later.** The east plan ends at z 1500; this band ends at 2800. Together they make a stepped outline | Accept the step. Decide at the east's opening whether it grows south |
| 3 | **Landmarks** (§5): which, and in what order? | Stadium, cauldron tower, Georgia Avenue, then Convocation Center and Grant Mansion |
| 4 | **Olympic cauldron.** A move of the cauldron itself was announced in June 2026 and is disputed; the tower stays | Model tower and cauldron as they stand, and re-check before the build |
| 5 | **Memory** (§6): stream the rows, or raise ceilings? | Stream them. Raise nothing |

## 1. Extent

![Extent map](log/south-band/extent.png)

*Today's board (blue) and the proposed band (orange).*

Scene metres are measured from Five Points (lon −84.3916, lat 33.7539). x points east and z
points south.

| Row (working name) | Scene x | Scene z | Lat | km² | Terrain nodes (5 m) |
|---|---|---|---|---:|---|
| `summerhill-north` | −1000 … 1800 | 1100 … 1500 | 33.7440 … 33.7404 | 1.12 | 561 × 81 |
| `summerhill` | −1000 … 1800 | 1500 … 2300 | 33.7404 … 33.7332 | 2.24 | 561 × 161 |
| `peoplestown` | −1000 … 1800 | 2300 … 2800 | 33.7332 … 33.7287 | 1.40 | 561 × 101 |
| **Band** | | **1100 … 2800** | | **4.76** | |

Longitude is −84.4024 … −84.3721 throughout: today's full width.

- **North edge, z 1100.** It is today's south edge, shared with `south-band` node for node (561
  nodes match, M).
- **Row seams, z 1500 and 2300.** Both are on the 800 m tile lattice and **cut no bridge** (M). A
  split into two 800 m rows (seam z 1900) would cut five Connector and ramp decks at Abernathy.
- **Tiles.** On the east plan's lattice the band is 12 tiles: four columns (the last clipped at
  x 1800) by three rows (the first and last clipped) ([`tiles.json`](log/south-band/tiles.json)).
- **Overlap with the east plan.** The band contains its whole I-20 strip (x −200…1800,
  z 1100…1500, 0.8 km²). That item (two tiles and part of a third) drops out of the east.

**South edge options** (M, [`tools/edges.py`](log/south-band/tools/edges.py)):

| South edge | km² | Bridges cut | Mechanicsville | Peoplestown | Notes |
|---:|---:|---|---:|---:|---|
| 2500 | 3.92 | none | 69% | 3% | Under the 4–5 km² brief |
| 2700 | 4.48 | **Pryor Road and two walk bridges** (z 2592…2779) | 74% | 21% | Rejected |
| **2800** | **4.76** | **none** | **76%** | **31%** | Pryor Road's end is 21 m inside. The road kit reads approaches 30 m past a deck end, so its south approach runs off the board. Cuts banks B5, B9, B10 and 23 rail ways |
| 2900 | 5.04 | none | 78% | 41% | 121 m past Pryor Road. Slightly over the brief; off-lattice too |
| 3100 | 5.60 | **NS rail bridge over the Connector** (z 3043…3158) | 79% | 61% | Ends on the lattice. Takes in the Fortress Avenue crossing |

**Neighbourhoods at z 2800** (City DCP GIS polygons, M): Mechanicsville 1.42 of 1.85 km²,
Summerhill 1.37 of 1.40, Grant Park 1.29 of 4.49, Peoplestown 0.42 of 1.37, Pittsburgh 0.22 of
2.07, and slivers of Capitol Gateway and Castleberry Hill. D.H. Stanton Park (z 3091 on) and the
rest of Peoplestown stay outside every option but a further row.

## 2. Data inventory

All counts are for z 1100…2800, measured 2026-11-29 ([`data/`](log/south-band/data/)). Times are
wall time on the Mac Studio, taken without the perf lock unless noted: treat them as indicative.

### Sources

| Source | In the band (M) | Bytes (M) | Bake time (M) | Tier |
|---|---|---|---|---|
| **Terrain:** USGS 3DEP 1 m DEM, pinned tile `x74y374` (SHA-256 matches) | 0 NoData; 273.9–323.8 m NAVD88 | 385 KB raw, 169 KB gz | 0.5 s for three rows from the local tile | inferred |
| **OSM** (API 0.6 map, one call per row) | 13.7k / 21.5k / 14.9k nodes per row (cap 50k) | 13.4 MB JSON, 1.04 MB gz archived | 12 s to fetch | reported |
| → buildings | 2,864 footprints, 712,498 m² | in `context.json` | 0.5 s extract | reported |
| → roads and paths | 2,940 runs, 233.1 km: footway 110.4, residential 41.0, service 37.5, tertiary 11.8, motorway link 10.5, secondary 10.1, motorway 6.6 | in `context.json` | | reported |
| → ground polygons | parking 35, pitch 20, grass 14, park 11, garden 4 | | | reported |
| → street nodes | 30 signals, 11 stops, 962 crossings, 15 bus stops, 11 motorway junctions | | | reported |
| **Canopy:** Atlanta/Georgia Tech 2023 UTC (26 MB) and Meta/WRI heights | 4,776 crowns, 2,096 on Low; 17–23% canopy by row | in `context.json` | 19.4 s | crowns inferred |
| **Overture** 2026-11-18.0 | 3,420 buildings (3,212 OSM, 208 Microsoft ML), 6 parts | 402 KB gz for z 900…3135 | 30 s | reported / inferred |
| **OSM rail** | surface 15.5 km, building passage 0.40, MARTA 0.61 (0.46 on bridge), disused and abandoned 1.9, Zoo train 0.29 | | | reported |
| **FRA crossings** (`data/ga/crossings.geojson`) | **1:** `fra:crossing:718058V` McDaniel St, x −931 z 2105, 12 day + 8 night trains | statewide file | none | reported |
| **FRA/BTS rail network** (NARN, `freight.geojson`) | 10 NS arcs, 4.02 km. Trains per day: `455433` 26 (inferred), `474414` 20 and `468328` 26 (reported) | statewide file | none | reported / inferred |
| **MARTA rail** (GTFS) | Red and Gold clip the northwest corner: about 310 m, (−740, 1100) to (−1000, 1265). **No station** | | | scheduled |
| **MARTA bus** (GTFS, Thu 2026-12-03) | 6 routes: A 200 trips, 20 142, 49 113, 55 92, 7 80, 42 80 | | | trip counts scheduled; **City draws buses only live, at the real present** |
| **FHWA HPMS** (traffic volumes) | 362 segments: 105 on I-20 and the Connector (max AADT 326,000), 33 arterial, 55 collector, 169 local | | one query | reported; cars illustrative |
| **Lidar** (2018 USGS EPT) | 568 tiles for z 900…3100, 8.8 M returns of classes 2/6/17 | 147 MB downloaded, not shipped | 70 s including download | survey input |

FRA counts: the bounded query was the box above against the staged file. Rows `summerhill-north`
and `peoplestown` have zero crossings. `718060W` (Fortress Avenue, z 3028) is just south.

### Per row

| Row | Buildings | Road runs | Crowns (Low) | Freight runs | `context.json` raw / gz | `ground.i16` raw / gz | OSM archive gz |
|---|---:|---:|---|---:|---|---|---:|
| `summerhill-north` | 449 | 742 | 1,019 (456) | 0 | 258 / 57 KB | 91 / 38 KB | 307 KB |
| `summerhill` | 1,346 | 1,629 | 2,133 (916) | 16 | 620 / 133 KB | 181 / 79 KB | 438 KB |
| `peoplestown` | 1,108 | 724 | 1,624 (724) | 27 | 397 / 87 KB | 113 / 52 KB | 295 KB |

Rows count a building that straddles a seam twice, so they total slightly over the band.

- **Download, both tiers:** the same static files, about **0.66 MB** for all three rows as the
  host sends them (E: `ground.i16` raw, 385 KB, plus gzipped context, 277 KB). No per-visitor
  server cost and no new worker calls: live buses use the existing feed.
- **Tier difference:** Low draws the first 2,096 crowns. Geometry is in §6.
- **Row build in Node** (M, median of 3 runs under the perf lock): Low 84 / 210 / 237 ms, High
  102 / 248 / 358 ms. At a phone's 6× that is several seconds of work to slice (E).

### Gaps the build has to handle

- **Heights.** OSM gives a height or level count for 92 of 2,864 buildings. Overture gives a
  height for 3,096 of 3,420, but 63 footprints under 300 m² read 20 m or more, which looks like
  tree canopy (E). Cap or check against lidar before using them, and keep the tier.
- **2018 survey.** The DEM and lidar predate the GSU Convocation Center (opened 2022), GSU's
  ballpark (under construction on the old Fulton County Stadium lot, opening spring 2027 per
  [GSU](https://operations.gsu.edu/transforming-our-campuses/baseball-park/)) and much of
  Carter's Summerhill housing. Check dated imagery before seating or surveying anything there.
- **A Line.** MARTA's rapid bus stops at about x 340: Convocation Center (z 1367/1389),
  Summerhill (1846/1914) and Ormond Street (2443/2483). Its lanes and stations are not drawn by
  any row step today. See [marta-rapid-buses.md](marta-rapid-buses.md).
- **Freight source.** `south_freight` keeps only ways tagged operator Norfolk Southern. Untagged
  sidings (about 1.4 km down to z 3100) and bridge ways need a decision.
- **Overture box.** `extract_overture.py` stops at about z 1540 and x 1350. Today's outer rows use
  OSM alone, so it only matters if the build joins Overture heights.
- **Not checked:** water polygons (the base extractor keeps none), sidewalks per street, golf
  (none expected).

## 3. Lost-deck survey

**Method.** As [`lost_deck.py`](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/gulch-undercroft/pipeline/scripts/lost_deck.py)
(read from `samsolomon/gulch-undercroft`, not edited there): per 5 m node, the 25th percentile of
class 2/6/17 returns from the 2018 EPT, minus the DEM; lost where that exceeds 6 m outside
building footprints (OSM and Overture); patches of 200 m² or more. Added here: nodes under mapped
OSM bridges are listed apart, and each remaining patch is tested for what it is made of.

![Survey map](log/south-band/survey.png)

**Result, z 1100…2800 (M):**

| Group | Patches | Area | Multi-return share | Height spread in a node | Reading |
|---|---:|---:|---|---|---|
| On mapped bridges | 7 | 20,550 m² | 0.03–0.13 | 0.1–0.3 m | Hard decks, as mapped |
| Elsewhere | 80 | 39,900 m² | 0.35–0.88 | 0.9–13.7 m | **Tree canopy classed as building** (one as bridge deck). Not decks over 6 m |

Most of the largest "elsewhere" patches are in the wooded blocks east of x 1200 (aerial imagery
shows canopy at x 1520, z 1840). None reads as a hard deck: every one has a multi-return share of
0.35 or more.

**Second method.** The scan reads only classes 2, 6 and 17, so
[`lost_deck_flat.py`](log/south-band/tools/lost_deck_flat.py) looked for flat single-return
surfaces over 6 m in **every** class, with the same footprint and bridge masks. Over z 900…3100 it
found 4,391 such nodes; only 49 were off footprints and bridges, with two patches of 200 m² or more,
both **on today's board**. None in the band.

**Deck sites** (City will draw these as bridges):

| Site | x | z | Area | Median height | Class |
|---|---|---|---:|---:|---|
| Ramps and Fulton Street over the Connector (R3, R4) | −170…90 | 1255…1400 | 9,350 m² | 9.2 m | 17 |
| Abernathy flyover decks (R8) | −110…40 | 1790…1925 | 3,250 m² | 9.9 m | 17 |
| Pryor Road (R9) | −120…−70 | 2625…2735 | 2,525 m² | 10.2 m | 17 |
| Connector mainlines at Abernathy (R8) | −75…−10 | 1880…1915 | 2,150 m² | 7.5 m | 17 |
| Hill Street over I-20 (R6) | 1125…1145 | 1135…1200 | 1,500 m² | 8.3 m | 17 |
| Cherokee Avenue over I-20 (R7) | 1675…1695 | 1145…1200 | 1,225 m² | 7.3 m | 17 |
| MARTA viaduct (R1) | −835…−775 | 1130…1175 | 550 m² | 7.5 m | **6** |

Five more patches start north of the seam and cross it: the interchange (25,950, 6,850 and
5,475 m²), Capitol Avenue (4,200 m²) and the MARTA viaduct (2,800 m²).

**So the band needs no `lost-deck` ground fixture** of the kind downtown needed.

**Center Parc Stadium, inside its footprint** ([`data/stadium.json`](log/south-band/data/stadium.json), M):
- The DEM under the OSM outline has a median of 287.0 m NAVD88 (the field). Streets 15 m outside
  read 293.0 north, 292.2 east, 287.8 west and 285.6 south. The model must seat across about 7 m
  of fall, with the north street about 6 m above the field.
- 191 flat nodes stand over 6 m: 38 of them (about 950 m²) at 6–8 m, 139 at 12–25 m. The low
  group may be concourse or gate-plaza deck that the DEM dropped (E). Check it against dated
  photos before the stadium is modelled. It is far smaller than downtown's 10–21 m case.
- **The east side, checked.** The one large patch there (700 m² at x 330, z 1957, 54% class 17)
  is, above 6 m, a street tree filed as bridge deck: domed, 3 m of spread inside 1 m cells, and
  plain in NAIP imagery. Beside it, a lidar section at z 1950…1960 shows a **flat class-17 surface
  3–4 m up** (x 306…322), under the survey's 6 m threshold: a likely concourse or plaza deck the
  DEM dropped (E). Its extent is not surveyed.

**Blind spots.** Decks 6 m or less above the DEM (11,273 nodes in the band sit 3–6 m up; not
examined); decks under tree cover; anything inside a footprint other
than the stadium; anything built after 2018. 7.7% of nodes had too few class 2/6/17 returns for
the first method; the second covers them.

**For the junction owner** (today's board, not touched here): flat deck-like surfaces at
x −400…−315, z 1000…1015 (900 m², class 17) and x 345…355, z 980…995 (about 225 m²) match no OSM
bridge way. The MARTA viaduct reads as class 6, not 17, which matters to whoever profiles it.

## 4. Road and bridge risks

The [road kit](road-kit.md) rule applies: every expansion board passes the road lint at zero for
the primitives that exist when it lands. **Cameras are unverified**: City clamps its view to
today's board. Open as `/?view=city&cam=…`.
[`log/south-band/cameras.md`](log/south-band/cameras.md) has 128 cameras (M): every bridge way (21
road, 19 walk, 2 rail), 23 banks, 2 level crossings, the 46 ramp ways at grade (37 chained runs),
13 diverges and 11 merges. The table below names the sites that matter.

**Heights per way are not profiles.** A way's height here, in `cameras.md` and in
`structures.json`, is the highest surface within 3 m of it, so where another deck passes over, it
reads the upper one (ramp 437099818 reads Fulton Street's 305 m at its end). Profile each deck from
its own returns.

### Sites

| ID | Site | What the data shows (M unless marked) | Risk | Camera |
|---|---|---|---|---|
| R1 | MARTA South Line viaduct over I-20 | Two ways, 670 m, to 17.6 m up; crosses the z 1100 seam; leaves the west edge at z ≈ 1265 | Not a transport run, so no kit primitive covers it. One profile across the seam | `-790,1170,45,60,300` |
| R2 | West ramps at the seam | Ways 38964506 (457 m) and 39160881 (259 m), 13–14 m up, over Pryor and Pulliam | Stacked decks; profile joints at z 1100 | `-150,1110,0,55,350` |
| R3 | I-20 ramp ends over the Connector | Ways 39160316 (482 m), 39160317 (388 m) and short pieces to z 1417 | The surveyed south-band profiles end at z 1100 and must continue | `-20,1260,0,58,380` |
| R4 | Fulton Street bridge | 230 m + 59 m with walks both sides, deck 305.3 m, **over two ramp decks** (10 m between levels) | Stacked decks, piers among ramps | `-40,1332,25,62,220` |
| R5 | Capitol Avenue over I-20 | Deck 313.9 m, z 1008…1160, walks both sides | Straddles the seam; today's half is profiled alone (the Ellis Street failure) | `354,1110,70,62,220` |
| R6 | Hill Street over I-20 | 77 m, 9.3 m up, walks both sides | New street bridge: piers, parapets, abutments | `1134,1170,75,62,180` |
| R7 | Cherokee Avenue over I-20 | 70 m, 7.9 m up, walks both sides | As R6, 115 m from the east edge | `1685,1167,285,62,180` |
| R8 | Abernathy Boulevard under the Connector | Three decks near 297 m (two mainlines and a ramp) and two flyovers near 305 m, z 1780…1927; ways 39160893 and 39160907 run side by side 8 m apart in level | **Worst stack in the band**; flyover supports; merges on structure | `-150,1895,85,65,260` |
| R9 | Pryor Road over the Connector | 188 m, 11 m up, two walk bridges of about 190 m | Skewed long span; approach at the south edge (§1) | `-95,2688,320,60,280` |
| R10 | McDaniel Street level crossing | Several yard tracks, 2105…2127 | No level-crossing primitive in the kit; FRA record 718058V | `-930,2115,20,60,180` |
| R11 | NS tracks through a building | Four ways, about 100 m, tagged building passage | Needs a covered span, not a draped track | `-745,2335,40,55,220` |
| R12 | Service-road level crossing | One node in the yard; no FRA record | Private crossing (E) | `-569,2594,20,60,170` |

The lidar's two-level test also marks nodes at x 320, z 1942…1965, at the stadium's east side,
3.3 m apart: a low deck under street-tree canopy (§3, stadium).

### Banks

Banks are runs of 5 m nodes stepping more than 1.75 m, with 3 m or more of relief, near a
motorway or railway. **Diagonal** is the share running 20–70° off the grid, where a 5 m lattice
draws a saw tooth. 23 banks touch the band: 61,000 m² as whole banks, **44,000 m² of it inside
the band**. These are the large or diagonal ones; where a bank runs past an edge, its inside area is
in brackets.

| ID | Bank | x | z | Relief | Whole area m² (inside) | Diagonal | Saw tooth? | Camera |
|---|---|---|---|---:|---:|---:|---|---|
| B1 | Interchange, east side | 85…285 | 975…1185 | 17.2 m | 4,850 (2,500) | **0.80** | **Likely**, across the seam | `195,1100,127,62,300` |
| B2 | I-20, west edge | −1000…−880 | 1070…1140 | 9.1 m | 1,250 (875) | **1.00** | **Likely**, across the seam | `-945,1105,327,62,200` |
| B3 | Ramp, below the interchange | 90…150 | 1240…1320 | 6.0 m | 725 | **0.86** | **Likely** | `115,1275,126,62,180` |
| B4 | NS yard, McDaniel side | −915…−765 | 2180…2550 | 10.9 m | 4,450 | **0.71** | **Likely** | `-835,2355,67,62,420` |
| B5 | NS yard, lower | −595…−380 | 2750…2990 | 9.2 m | 2,675 (550) | **0.94** | **Likely**, cut by the edge | `-485,2800,50,62,300` |
| B6 | Connector east | 0…55 | 1400…1790 | 13.0 m | 4,600 | 0.11 | Low; crosses the 1500 seam | `15,1565,99,62,420` |
| B7 | Connector at Abernathy | −5…55 | 1725…1880 | 16.3 m | 3,325 | 0.10 | Low; tall | `40,1835,290,62,220` |
| B8 | Connector below Abernathy | −20…60 | 1915…2095 | 16.1 m | 4,400 | 0.19 | Some | `40,1970,259,62,260` |
| B9 | Connector west, Pryor on | −245…−100 | 2540…3100 | **20.2 m** | **10,100** (4,650) | 0.24 | Some; the biggest bank, cut by the edge | `-200,2795,281,62,420` |
| B10 | Connector east, south | −155…−50 | 2705…3075 | 13.6 m | 6,425 (2,300) | 0.25 | Some; cut by the edge | `-110,2800,112,62,420` |
| B11 | I-20 north side, east | 1485…1800 | 1130…1150 | 12.3 m | 2,950 | 0.14 | Low | `1675,1140,1,62,400` |
| B12 | I-20 south side, east | 1440…1775 | 1195…1205 | 9.9 m | 3,200 | 0.05 | Low | `1600,1205,179,62,400` |

B1–B5 are the case the bank-carve follow-up is for. Hand-placed breaklines
(`terrain/bank-breaklines.ts`) do not scale to this many: the carve needs to find cliffs from the
grid (road-kit.md, "Not done in part 2").

### What the road kit does not have yet for this band

- **Ways.** 92 motorway and link ways (17.2 km) touch the band. 70 (12.7 km, including 11 of the
  14 bridge ways) are missing from `connector-footprint/ways.json` at road-kit-i20 `9c37d9d0f`.
  `extract-ways.py` stops at z 1300, and `add-i20-ways.py` keeps only ways reaching north of
  z 1100, "ramps wholly beyond it wait for the south extension".
- **At grade.** The 37 ramp runs and 24 merges and diverges are where the kit's merge, gore, taper
  and paint rules apply. Each has a camera with its OSM lane counts; none has been surveyed.
- **Profiles.** Surveyed deck profiles end at z 1100 ([interchanges](connector-interchanges.md) §E).
- **Ties across z 1100.** Ten bridge ways cross it (MARTA twice, ramps, Capitol Avenue and walks).
  Each needs one profile across both boards.
- **Inventory.** `bridge-inventory.ts` covers Connector and I-20 crossings. Check it picks up R4,
  R6–R9 once the ways are added.

## 5. Landmark shortlist

Links only. **No third-party photo is committed.** I confirmed that the pages and files exist; I
did not study the photos or compare angles. The build must do that, with day and night views, per
`AGENTS.md`.

| # | Landmark | Footprint and size | Photos and sources | Night |
|---|---|---|---|---|
| 1 | **Center Parc Stadium** (1996 Olympic stadium, then Turner Field) | OSM `relation/3421244`, x 194 z 2031, about 49,900 m². Lidar top 42.7 m (99.5th percentile; max 48.0) above its median ground, 2018 (M) | [Commons category](https://commons.wikimedia.org/wiki/Category:Center_Parc_Stadium) · [field, 2017](https://commons.wikimedia.org/wiki/File:Georgia_State_Stadium_field.jpg) · [exterior, 2013, before conversion](https://commons.wikimedia.org/wiki/File:Turner_Field_exterior_from_the_parking_lot.jpg) · [Wikipedia](https://en.wikipedia.org/wiki/Center_Parc_Stadium) | **Gap.** Only [2009](https://commons.wikimedia.org/wiki/File:Turner_Field_at_night_%283441832462%29.jpg), before the conversion |
| 2 | **Olympic cauldron tower** and rings bridge | OSM `way/260646639`, x 325 z 1363. Lidar top 38.6 m (M); OSM tags 46.6; press says 116–120 ft (35–37 m) | [Commons category](https://commons.wikimedia.org/wiki/Category:1996_Summer_Olympics_cauldrons) · [2011](https://commons.wikimedia.org/wiki/File:1996_Atlanta_Summer_Olympics_cauldron_0460.jpg) · move announced and disputed: [FOX 5](https://www.fox5atlanta.com/news/why-atlanta-olympic-cauldron-relocating-centennial-olympic-park), [Atlanta News First, Aug 2026](https://www.atlantanewsfirst.com/2026/08/17/atlanta-mayor-leave-olympic-cauldron-where-it-is/) | **Gap** |
| 3 | **Georgia Avenue storefronts** | About x 530…650, z 1875…1930; one- and two-storey, heights E | [40 photos, early redevelopment](https://summerhillatl.com/news/40-photos-inside-summerhills-historic-commercial-strip-as-redevelopment-begins) · [GSU exhibit](https://exhibits.library.gsu.edu/georgia-avenue/). Current frontage needs Street View in an Orca tab | **Gap** |
| 4 | **GSU Convocation Center** (2022) | OSM `way/989760078`, x 277 z 1255, 6,320 m². Height E: newer than the lidar | [Perkins&Will](https://perkinswill.com/project/georgia-state-university-convocation-center/) · [Commons category](https://commons.wikimedia.org/wiki/Category:Georgia_State_Convocation_Center) (2022, 2023) | **Gap** |
| 5 | **Lemuel P. Grant Mansion** (c. 1856) | OSM `way/271021207`, x 1360 z 1483. Height E: trees overhang it | [Commons, 2012](https://commons.wikimedia.org/wiki/File:Grant_mansion.jpg) · [Atlanta Preservation Center](https://artsandculture.google.com/story/NgWxPEZTv2h0IA) · [Digital Library of Georgia](https://dlg.usg.edu/record/geh_athpc_494) | **Gap** |
| 6 | **Hank Aaron home-run wall** and the old stadium's outline | OSM `way/1193413464`, x 210 z 1534 | [Atlanta History Center](https://www.atlantahistorycenter.com/?p=18211) · [GSU ballpark project](https://operations.gsu.edu/transforming-our-campuses/baseball-park/). The site is under construction: wait for finished imagery | **Gap** |

- **Mechanicsville.** No listed landmark was found inside the band. The National Register's
  [GE Repair Shop and Warehouse](https://npgallery.nps.gov/AssetDetail/NRIS/08000968) (1922),
  listed at 488 Glenn Avenue (geocoded as Glenn Street SW), is about 140 m **west** of the board. Local candidates without a photo
  source yet: Dunbar Recreation Center (x −748, z 1404) and the Mechanicsville branch library
  (x −308, z 1156).
- Landmarks use the material library first and add no programs (§6).

## 6. Perf budget

### What the rows cost

City's own area builder ran headless on the three staged rows, with every existing row measured
the same way ([`rows_probe.bake.ts`](log/south-band/tools/rows_probe.bake.ts),
[`data/row-cost.json`](log/south-band/data/row-cost.json)). Counts are M for what was built:
**generic content only**, with no motorway ribbons, parapets, piers or landmarks.

| Three rows, resident at full detail | Low | High |
|---|---:|---:|
| Geometry MB (`summerhill-north` / `summerhill` / `peoplestown`) | **30.3** (6.0 / 12.0 / 12.3) | **66.0** (10.7 / 26.3 / 29.0) |
| of which landscape (planting, ground cover) | 4.0 | **28.5** |
| of which freight track | 1.9 | **9.4** |
| of which buildings / trees | 11.4 / 1.4 | 8.7 / 4.7 |
| Triangles, all (visible) | 0.97 M (0.90) | 1.68 M (1.68) |
| Meshes (visible) | 76 (66) | 76 (72) |
| Ground-map textures MB | 12.7 | 101.6 |
| New material types | none | none |

**How far to trust it.** The same direct build of today's rows reads −13% to +39% against the real
row loader (midtown-south 13.6 vs 15.7 MB Low; south-band 8.6 vs 6.2). The measured marginal cost
of a campus and freeway row, 7.6–7.9 MB/km² on Low ([scaling plan](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/scaling-plan-v2/docs/scaling-plan.md)
§3.1), gives **36–38 MB** for 4.76 km². Plan on **33–45 MB Low** with roads and landmarks (E).
Heap at that plan's ~25 MB/km² is about **+120 MB** (E; measured on Low only). High will not be
lower.

### Against `test:perf`

| Check | Latest known | Ceiling | Room | Rows add | Fits? |
|---|---:|---:|---:|---:|---|
| Low geometry, opening (MB) | 176.8 (`df3207dd`) to 184.6 | 190 (reserve 5) | 5–13 | 30–45 | **No** |
| Low geometry, full board | 156.4 | 190 (reserve 25) | 34; **9 to the reserve** | 30–45 | **No** |
| Low triangles | 1.69 M (`16110fa6`) | 2.06 M | 0.37 M | up to 0.90 M | **No** |
| Low calls, full board | 349 | 435 | 86 | up to 66 plus shadows (E) | Tight |
| Low textures (MB) | 108.7 (`16110fa6`) | 125 | 16 | 12.7 | Tight |
| Low programs | 83 | 86 | 3 | 0 (E) | Yes |
| High geometry, BofA opening (MB) | 287.2 | 300 | 13 | 66+ | **No** |
| **High heap, opening (MB)** | 561; **570–572 on BofA** | 570 | **0** to 9 | 120+ (E) | **No** |
| **High programs, opening** | **100** | 100 | **0** | 0 (E) | Only at exactly 0 |
| High textures (MB) | 772 (`16110fa6`) | 890 | 118 | 101.6 | Tight |
| High triangles | 6.50 M (`16110fa6`) | 6.85 M | 0.35 M | up to 1.68 M | **No** |
| High calls, full board | 435 | 475 | 40 | up to 72 (E) | **No** |
| High night calls, full board | 486 (`df3207dd`) | 535 (reserve 40) | **9 to the reserve** | up to 72 (E) | **No** |

Latest figures come from [`perf.md`](perf.md)'s frozen opener table (`2695332f`), the
[release 23 integrator handoff](https://github.com/samsolomon/sim-atlanta/blob/samsolomon/integrator-handoff-r23/docs/handoffs/integrator-merge-batches.md)
and the [east plan](east-extension-plan.md) §5. Commits differ, so re-measure on the build's base.
Mesh counts are before frustum culling, so call figures are upper bounds for the visible pass.

### What must be streamed or LOD'd

1. **White first, always.** Every south row opens as its [white placeholder](white-placeholder.md):
   about **+0.8 MB, +40k triangles, +3 draws (plus shadows), +62 KiB** download, 0 programs (E,
   from 0.17 MB/km²). It stays under every geometry, call, triangle and program ceiling, with two
   catches. On the Centennial figure of 184.6 MB it ends at about 185.4 MB, **0.4 MB into Low's
   reserve** (room ends at 185), so unless the build's base reads lower (`df3207dd`'s opening read
   176.8) it needs an offset under the [reserve rule](review-charter.md). And BofA's High heap,
   already 570–572 against 570, grows a little further.
2. **Openers and the full board never load south rows' near form.** BofA is already at the High
   heap ceiling, and "Show full board" requests every row today. The full board must draw them as
   white or a far form, and the loader must not fetch them for an opening shot.
3. **Load by approach, and unload.** Area unload (scaling plan increment 3) is not built. Without
   it, one pan south leaves High near 340 MB of geometry (E). **This is a prerequisite.**
4. **Free memory first.** 2c (free near houses and pack buildings, about −18 MB on Low, E) is on
   `samsolomon/2c-free-pack`.
5. **Near-only detail.** On High, draw planting and ground cover only near the camera (28.5 MB at
   stake) and give the NS yard a coarse far track (9.4 MB). `peoplestown` is the row to watch.
6. **Programs: zero new.** Reuse library materials and existing road materials. The probe found no
   material type unique to these rows, but it cannot compile shaders, so `test:perf` decides.
   Covered tracks, stadium lights and A Line stations are the likely places to slip.
7. **Boot.** Each row mount must keep its longest task at or under 300 ms at 6× (east plan §5).

## 7. Build sequence

Each step is a branch. Visual steps need matched stills, day and night, Low and High. Merges need
the coordinator's go.

| Step | Work | Checks, sized to risk |
|---|---|---|
| **0. Gates** | road-kit-i20 and the bank-carve PR merged. Your decisions above. 2c merged. Area unload planned with an owner | None |
| **1. Row data** | Register the rows in `vignette.VIGNETTES`; archive the three OSM snapshots; extend `square_board.py`, `expanded_canopy.py` and `stage-square-board.mjs`. Record counts and hashes ([checklist](expansion-checklist.md)) | Tests and build; contract test; seam nodes match; counts match §2 or the difference is explained. Needs `pnpm data` |
| **2. Wiring, behind `?south=1`** | `sections.ts` bounds and neighbours; `square-mosaic.ts` south edge (it reads `south-band`'s); `CITY_AREA` in `carry.ts`; `underpass-drive.ts` bounds; `connector-paint.ts` row list; placeholder bake | Tests and build, `pnpm test` browser tests (camera and board edges), `test:perf` with the flag off: no change |
| **3. Loading and memory** | White first; load by approach; unload; keep openers and full board off the near form | `test:perf` A/B on every entry; longest task at 6×; a pan-away-and-back memory check; A16 by the coordinator |
| **4. Ground and banks** | Terrain mount, B1–B12 carve, stadium seating | `pnpm audit:ground`, both tiers; bank stills at the §4 cameras |
| **5. Connector and I-20** | Add the 70 ways; surveyed profiles past z 1100; R2–R9 bridges, piers, parapets, gores | `lint:roads` zero on the three rows, today's 13 not worse; the crossing gate where relevant; stills R2–R9; `pnpm data:bake` |
| **6. Streets and rail** | R10–R12, the NS yard and freight (`illustrative`), MARTA Red/Gold viaduct, A Line lanes and stations | Tests; A Line buses at the real clock against the live feed, or a recorded replay (City draws none on a shifted clock); follow a freight and a MARTA train across the seams |
| **7. Traffic and trees** | HPMS arterials and Connector routes continued; canopy | Checklist density floors per road class; crown counts staged, loaded and drawn |
| **8. Landmarks** | §5 in approved order, one PR each | Photo and dimension rules; matched day and night; `test:perf` (0 programs) |
| **9. Open** | Remove the flag after your still sheet: B1–B5, R3–R9, the stadium, Georgia Avenue, a full-board frame, a follow run | `pnpm test:release`, full perf pass, iPhone A/B at release. Deploy needs `pnpm data`, a `web/dist` rebuild and a redeploy |

Steps 1 and 2 touch no road-kit file and can start while step 0 is open, if the coordinator wants
them to. Steps 4 and 5 cannot.

## Not done here

- No City code, scene geometry, board wiring or `test:perf` run.
- No browser views: City cannot frame anything south of z 1100 yet.
- Photos were located, not studied. No Street View pass.
- HPMS segments were counted, not matched to drawn roads.
