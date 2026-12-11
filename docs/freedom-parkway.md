# Freedom Parkway interchange

Where John Lewis Freedom Parkway crosses the BeltLine, splits for the North Highland exit and bridges the loop ramp (East S7 and S8). Release 46. Code: [`web/src/terrain/freedom-parkway.ts`](../web/src/terrain/freedom-parkway.ts), test: [`freedom-parkway.test.ts`](../web/src/terrain/freedom-parkway.test.ts). It replaces the 10% landing of [the release 45 repair](handoffs/freedom-parkway-ramp.md).

## Causes

All three come from the 5 m ground grid not matching the real road.

| What showed | Why |
|---|---|
| The two short northern decks humped about 6 m | The lidar classed the northern bridge's deck as ground, so the grid held the bridge as earth. The generic deck solver then had to clear the loop ramp, which it saw running on top of that earth. |
| A step in the ramp under that bridge, at the S7/S8 seam | The same false earth. The painted ramp climbed from 294.4 m to 301.2 m between z −1302 and −1287. The real ramp stays at about 294.3–294.5 m. |
| The western decks dropped to the park and climbed back at 10–15% | The grid reads the park (295–298 m) where the real road is level at 304–305 m. Release 45 landed the fork on that ground. |

The step at the row seam has a second part. Only some east rows are built at a time (one on Low), and the rest draw a far ground sampled every 40 m. At x 3016–3024 that stood 3–4 m over the ramp beside it, in the far row's ground and again in its skirt.

West of the fork the Parkway runs under a bare concrete lid about 230 × 35 m (lidar 308–310 m; visible in USGS NAIP imagery). The road under it is at 302–304 m, and the grid again reads 295–298 m. **City does not draw the lid.**

## The profile

One surface for both carriageways: height along the median, plus a crossfall that holds 22 m each side. Every deck samples it, so ways, the fork and the row seam cannot disagree.

**Maximum grade held: 5%.** The test holds it every 2 m on every deck on High and Low. Drawn tread, NAVD88 metres:

| Deck (OSM ways) | Before: max grade | After: max grade | Before: range | After: range |
|---|---:|---:|---|---|
| Northern bridge westbound, S7 part (29094070) and 18 m north of it | 97.5% | 3.5% | 299.0–301.0, with a gap | 300.1–300.9 |
| Westbound, seam to western landing (29094070 on to 29094069) | 97.3% | 3.7% | 297.4–307.5, with a gap | 300.9–304.2 |
| Eastbound, fork to seam (29094065 on to 156324719) | 104.6% | 4.5% | 297.0–308.1 | 300.9–304.7 |
| North Highland exit (9236399) | 13.2% | 2.5% | 297.0–304.8 | 304.4–305.0 |
| Eastbound approach (219329877, 525617222) | painted on the ground | 2.6% | ground, 295–302 | 302.0–304.4 |
| Stone Mountain Trail (44851092 and on) | 13.9% | 3.4% | 296.9–304.6 | 302.5–305.3 |

"Before" covers only the parts that were drawn as decks then. Figures are High; Low matches except the eastbound approach (1.6%).

**One deck per carriageway.** Westbound, and eastbound beyond the fork, run unbroken from bridge to bridge, including the short at-grade road between them, where the ground matches the surface within 4 cm on the centre line. Decks that stopped at the bridge tags left the two carriageways 13–19 m out of step, with notches and loose parapet pieces in the median. Short of the fork a deck rises up to 20 cm to meet ground standing just above it; it carries no parapet where it is less than 1 m up. Beyond the fork the two carriageways share pavement, and each rising on its own left steps up to 15 cm between them, one inking as a black line across the northern bridge. There the treads hold the measured surface and the ground gives way. Overlapping treads now differ by the 4 cm that keeps them from flickering (8 cm at the seam itself), which the test holds.

**Nothing shows through the pavement.** The first close renders had grass patches through the northern bridge and its approach (ground up to 13 cm over the tread off the centre line) and the exit's tilted shoulder up to 27 cm through the trail beside it. Four changes, all checked edge to edge by the test:

- The carriageway decks ask the terrain to give way (`yieldsGround`) at the western landing and beyond the fork. This adds about 1,600 ground triangles to S8 (+1.5% High, +1.9% Low) and none elsewhere.
- A row's carve cannot move its edge cells, so the ground correction lowers the nodes under the pavement beside the seam to just below the road. The eastbound deck hands over to S7's painted road there with a lip of 4 to 11 cm across its width.
- The trail rides at least as high as the exit surface under it.
- At the trail's north landing the ground is filled, by about 30 cm, up to the exit's shoulder. This fill is an estimate.

**Lines and edges.** Where a deck eases up to meet the ground, its lane lines rise with the tread's edges, so they cannot end up under it. A parapet's inner face stands 3 mm outside the paved edge and reaches 5 cm below the tread: stopping level left a slit that inked as a row of dots along the trail and the exit.

## Where the decks meet the road

Two ends of the first version of this fix hung in the air: the exit's east end by up to 2.0 m and the northern bridge's north end by up to 4.2 m, each across half its width. The test had sampled only the centre line. The cause at both is width. City draws a `trunk` road 14 m wide, links included, and the real pavement is narrower there. The lidar shows the ground falling away about 3–5 m north of the exit's line, and a steep drop to the loop ramp about 4 m west of the westbound line.

- **North Highland exit.** A bank comes up under the north side of the toe and tapers out past it. The bank is an estimate: it reaches a few metres beyond the real one.
- **Northern bridge, north end.** A bank cannot work: the loop ramp passes about 2 m from the road's edge and 6 m below it, and a 5 m grid cannot make that face. The westbound road stays on structure for 18 m up the mapped way, to where the bank comes up under its whole width, with a retaining wall down the side and across the bridge end (`retains`). The wall stands about 3 m outside the real one.
- **Paint.** The ground map paints no bridge way, and its blur left a strip of grass across each join. Each toe now has 2 m of paint under it. Beside the eastbound toe, which stops at the slanting row seam, both rows' paint reaches 5 m past the node into the corner the other leaves bare.

**Deck edges at the row seam.** The low walk also found the northern bridge's two edges folding inwards where they cross z = −1300 about 27° off square (about 15 cm on the west, 30 cm on the east), already so in the first version. Corners short of the seam that reached past it were clamped straight to it. They now take the end's corner, which slides along the road (`slidesAtSeam`, set only on these decks). The test holds both carriageways' edges straight there on both rows.

The test checks all seven toes on both tiers: tread against drawn ground across the full width at the end and 1, 3 and 5 m past it, road paint across the same width, and the wall down to the ground. The largest gap at an end is 14 cm on a road and 20 cm on the trail; the test holds them to 15 and 22 cm, and to 35 cm further out. Every other deck end is a joint with another deck.

## In a far row

Only some east rows are built at a time, so one side of the seam is often in its far form. Until release 47 a far row drew no decks, and the built row's half of the northern bridge stopped in mid-air: Sam's two cameras load S8 built with S7 far.

A far S7 or S8 now draws its own carriageway decks ([`city/east-far-parkway.ts`](../web/src/city/east-far-parkway.ts)). They come from the built rows' deck builder, over the far ground, so treads, parapets, lane lines and the cut along the seam are the built ones. The test holds the westbound treads within 5 cm across the seam, both ways round, on High and Low. They merge into the far form's one masses draw and go when the row is built.

- A far S8 draws both carriageways to their western landings, not just the part over the loop ramp: past the south abutment its 40 m ground stands 1–5 m under the road.
- The North Highland exit stays painted. Its east end stands on a 5 m-grid bank that the 40 m ground cannot hold, so a far deck there hung about 5 m in the air.
- No piers, as with other far decks, so the far spans stand clear without columns.
- The Stone Mountain Trail stays painted, and so does the road under each deck (as every far bridge road is).

## Sources

- Heights: USGS 3DEP lidar `GA_Statewide_B2_2018`, April 2019, NAVD88 ([point tiles](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)). Scene height is NAVD88 − 323.8.
- Imagery: [USGS NAIP](https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer).
- Geometry: OpenStreetMap, from the pinned row snapshots. Bridge outlines [1451196890](https://www.openstreetmap.org/way/1451196890) (northern) and [1451196891](https://www.openstreetmap.org/way/1451196891) (western).
- The National Bridge Inventory was not used.

A surface fitted to the pavement returns matches them to 1–9 cm RMS where the road is open to the sky.

## Estimates

- The profile from 36 to 240 m along the median, under the lid. Only the pavement edges show there.
- The trail west of the western bridge (x < 2911).
- The ramp floor under the northern bridge (294.35 m), its 7 m half width and 1:1 banks.
- Piers: the road kit's spacing and clearance rules, not surveyed positions.
- The bank under the exit's toe and the retaining wall north of the northern bridge, both placed to the drawn road's width.

## What changes in the ground

`FREEDOM_RIM` gives the far form of S7 and S8 the built ground along z = −1300 from x 3000 to 3080, every 5 m, in `city/east-far.ts`: two ground cells and their skirt, 16 triangles and 16 skirt pieces per row, in the same mesh. It tapers to the 40 m samples by the next far row line.

`freedomParkwayGround` lowers 5 m grid nodes under the northern bridge, at least 6 m inside both abutments, to the ramp and its banks. It raises nodes north of the exit's toe and at the trail's north landing, and trims nodes that stand just over the road beside the seam and the northern toe. Both rows apply it from world positions, so the z = −1300 nodes stay equal. The staged `ground.i16` files do not change.

## Release

No map packet to restage. Run `pnpm data:grade` and `pnpm data:bake`, then rebuild: the bake holds the S7 and S8 far forms, which change with the ground and decks.

## Left open

- **The lid west of the fork is not drawn**, so that stretch of Parkway reads as an elevated deck on piers where the real one runs under concrete.
- In a far row the Stone Mountain Trail is painted on the ground rather than raised: far decks are road decks only.
- Other places along an east seam can still differ by about 1 m between a built row and a far one.
- The ink pass breaks thin lane lines into dashes at shallow angles; with `&perf&nopass=ink` they are whole.
- The retaining walls under the ramp toes start with a square edge, as the road kit draws them.
- A far row's decks have no piers ([In a far row](#in-a-far-row)).
- At the western landing the deck carries no pale shoulder strips, and a thin dark sliver crosses the joint (release 45 has the sliver too).
- Up close, a faint short hairline shows on a few parapet faces, and a tick a few pixels long on the northern bridge's west side face at the row seam.
- A pale fleck or two, a few pixels long, shows on the northern bridge where the two carriageways overlap.
- The northern bridge stands on one pier, a single column with a 13 m cap: the road kit keeps columns off the loop ramp.
- Thin ink lines trace creases in the bank under the northern bridge, and in the grass beside the exit's toe (the new bank's edge), the eastbound seam toe and the trail's north landing.
- A deck lying over painted road shows its outline as a thin ink line. Beside the seam the westbound deck's east edge stands up to 16 cm over the eastbound road.
- Close up, a short row of dashes shows at the trail's north landing, where it lies within millimetres of the exit's shoulder (in the first version too).
- Up close, the 4 cm between the two carriageways inks as a thin line down the middle (`cam=3025,-1298,320,76,45`); closing it would risk flicker at a distance.
- From x 2905 to 2956 the trail's edge lies over the Parkway's shoulder, 10–51 cm above it (about 45 m²).
