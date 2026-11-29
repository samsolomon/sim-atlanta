# The Gulch undercroft (2026-11-28)

Sam's direction (2026-11-28): around the Sports, Entertainment and Convention District station
(the old Dome/GWCC/Philips Arena/CNN Center station) and through the Gulch, street level is a
platform. It is a deck on a forest of columns, and the NS and CSX freight mains run in the open
undercroft beneath it. City should draw it that way, not as tunnel portals in grass.

This page records what the deck is over each covered stretch, what City draws, and what is
estimated. The code is `web/src/city/covered-span.ts`. The fixture is
`web/src/city/fixtures/undercroft-rail.json`, made by `pipeline/scripts/undercroft_rail.py` from
the Overture `2026-11-18.0` rail extract.

## What the real structure is

Sources, read 2026-11-28. Imagery is linked here, not copied.

- **Georgia International Plaza** stands over the three NS mains. It is a 6-acre green space on
  a 2,000-space parking garage, the Red Deck
  ([Wikipedia](https://en.wikipedia.org/wiki/Georgia_International_Plaza);
  [Urbanize Atlanta](https://atlanta.urbanize.city/node/27197) on its load limits). Google
  Earth 3D (imagery 2023-04-23) shows the mains in an open cut south of the plaza, crossed by
  the MLK Jr Dr and Mitchell St viaducts on round columns. They pass under the plaza edge, then
  under the GWCC concourse between Buildings B and C, and run north in a walled trench. Street
  View from the MLK Jr Dr bridge (Dec 2025) shows the same: a concrete deck edge at street level
  over the cut.
  - [Earth: NS cut looking north](https://earth.google.com/web/@33.7556,-84.3977,300a,320d,35y,5h,62t,0r)
  - [Earth: the trench between the GWCC halls, looking south](https://earth.google.com/web/@33.7580,-84.3977,300a,330d,35y,180h,62t,0r)
  - [Street View from MLK Jr Dr](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.754440,-84.397650&heading=0&pitch=-10&fov=90)
- **CSX north of The CTR.** The main and a yard track run in a slot between two garages into a
  dark opening under the Omni hotel and The CTR (ex-CNN Center), which were built on air rights
  over the railroad.
  [Earth, looking south-east](https://earth.google.com/web/@33.75965,-84.3957,300a,220d,35y,160h,65t,0r).
- **The Gulch.** Its streets were raised on viaducts in the 1900s–1920s so traffic could pass
  over the rail lines ([The Gulch](https://en.wikipedia.org/wiki/The_Gulch_(Atlanta));
  [Viaducts of Atlanta](https://en.wikipedia.org/wiki/Viaducts_of_Atlanta);
  [GSU, The Elevated City](https://exhibits.library.gsu.edu/elevated-city/)). The CSX main runs
  at grade under the Gulch parking deck and its ramps (OSM 586620626 and 1047000885 are bridge
  driveways over it). [Earth: Gulch floor and CTR](https://earth.google.com/web/@33.7581,-84.3951,300a,350d,35y,200h,60t,0r).
- **Five Points.** The railroad gulch under Underground Atlanta, the old street level beneath the
  viaduct streets (OSM 54032238).
- **Courtland St.** The main runs at grade under the 90 Central Ave garage and the Courtland St
  bridge (OSM 54032235, 54032750).
- **MARTA** (data-model.md, checked 2026-11-21): the station sits underneath the Centennial
  Olympic Park Dr bridge, under its own roof. The open slot beside it carries the NS tracks.

**No true tunnel mouth.** None of the downtown freight "tunnels" is a bored or cut-and-cover
tunnel with a headwall in earth. Each mouth is a deck edge, a building's air-rights podium or a
garage. So City draws no portal anywhere, and #663's two hillside portals are not kept.

**Night imagery: a gap.** I found no reliable night photographs of the undercroft or the plaza
edge. The night render is left unlit, dark under the deck, with no added lights (and no new
draw calls).

**Which state is modelled.** Centennial Yards has decked over more of the Gulch floor since the
2023 imagery. City models the mapped track and buildings in its own data (Overture 2026-11-18,
OSM 2026-11-27), not the construction.

## What City draws: covered span = lid + portals + ghosts

Sam reviewed the first version (decks on columns) on 2026-11-28. A long deck on stilts over a
low lawn doesn't read like the real place, and real multi-level decks are too varied to model.
So covered rail shows as a tunnel, with one primitive (`web/src/city/covered-span.ts`):

- **Lid.** Where a building already stands over the span (The CTR, the Omni, the Gulch deck,
  90 Central Ave), or the lidar ground already stands a clearance over the bed (Five Points), that
  is the lid. Elsewhere City draws a solid block along the corridor at deck height: the bed plus
  7 m clearance plus a 1.2 m deck. Only the NS corridor needs one.
- **Open side.** Where the real side is open and visible (the west edge of Georgia International
  Plaza), the lid wall becomes a recessed dark band with flat column shapes. No column instances.
- **Portal.** The same component at all ten places a track leaves its cover. It is a concrete
  headwall around a dark opening sized to freight clearance (7 m), with an 8 m recess behind:
  dark sides and soffit and a black back face. A terrain slot clears only the recess.
- **Inside.** Covered track draws only inside the recesses (none under the NS lid). The CSX
  train keeps continuous freight distances, so it disappears into a portal and comes out of the
  next. The hidden-vehicles ghosts read the same lid and portal data (`coveredSpanData`).
- **NS extents (Sam's marks).** The lid runs from the GWCC trench between Building B and the main
  halls (z −792) to Centennial Olympic Park Dr (z −200). That is longer than the mapped tunnel
  (z −532 to −307).
- **MARTA at the Ted Turner decks.** No change is needed. City already treats the Blue/Green line
  west of the Gulch trench as covered (data-model.md: under the Gulch deck, the plaza and the
  Centennial Olympic Park Dr bridge). Track and trains are hidden there, and the trench's west end
  at the Ted Turner Dr bridge already has a headwall and a dark opening.

Everything draws into the transport's structural mesh, so it adds no new draw call or program.

### Georgia International Plaza raised over the span (option 3, Sam, 2026-11-29)

Sam's call on the NS lid block over the low plaza lawn: raise the plaza itself. City now does
the following:

- **Plaza.** The mapped plaza (OSM `leisure=park`) is drawn as a graded fill at the NS lid's
  deck height (bed + 8.2 m). It is carried north over Andrew Young International Blvd, so the road
  crosses the span on the plaza deck. Scenery placed after the fill sits on top of it: the paths
  painted on the ground, the trees, the lamps and the kiosks.
- **Edges.** The fill banks back to the ground over 5 m inside its edges, so the fill edge shows
  no spikes, and retaining faces stand at the edges. The west edge, where the garage level under
  the plaza is open, is a dark band with flat column shapes.
- **Andrew Young.** A graded ramp carries the road back down east to the arena side. A deck over
  a covered run now clears the run's bed, not the ground over it, so road bridges over covered
  spans sit at deck level.
- **Lid.** The NS lid gives way to the plaza and the ramp. Its south end stops at the Centennial
  Olympic Park Dr bridge, which passes over the portal.
- **Not raised.** Andrew Young's west end turns south along the stadium, 14 m past the plaza, on
  the low drawn ground. The real deck there is the mapped `man_made=bridge` area (OSM
  1451785509, x −784…−206, z −428…−28), most of which the bare-earth DEM also lost. Raising that
  is a separate job.

### SEC District (GWCC/CNN Center) MARTA station

- **Fully covered in the scene.** City treats the Blue/Green line from the Ted Turner Dr trench
  portal through SEC District to Northside Dr as covered (OSM 702268368 `tunnel=yes`, layer −3,
  data-model.md 2026-11-21). It cuts no slot there, and the plaza fill doesn't touch it.
- **Platform.** OSM 1034650217 (`railway=platform`, layer −3), the scene's `platform` ground
  polygon, spans x −658 … −471, z −281 … −234 (centre about (−565, −258)).
  - It lies under the Red Deck stretch of the NS lid and the Centennial Olympic Park Dr bridge,
    beneath the NS tracks.
  - City's MARTA profile puts layer −3 at about −22 m, some 12 m below the NS bed (−10 m there).
  - That is the position for the ghost platforms.

### Estimated, not measured

| Value | City | Basis |
|---|---|---|
| Opening height | 7.0 m over the bed | AREMA's 23 ft minimum freight clearance |
| Lid deck | 1.2 m over the opening | typical garage deck |
| Opening width | outer tracks ± 2.1 m, plus 1.5 m | — |
| Recess depth | 8 m | long enough to see a train enter |
| Bed | straight grade between the drawn mouths, from the same ±2.1 m samples as the tread | — |
| NS lid extents | z −792 to −200 | Sam's marked reference (Google Maps, not committed) |
| NS lid height | bed + 8.2 m | **The bare-earth DEM dropped the Red Deck garage**, so the drawn plaza lawn sits below the tracks. The lid stands at deck height over it. Raising the whole plaza is a follow-up. |

## Segments

Coordinates are scene metres (x, z).

| ID | Segment | Tracks | Lid | Portals | Train |
|---|---|---|---|---|---|
| U1 | NS between the GWCC halls, under Georgia International Plaza and the Red Deck, z −792 → −200 | 3 | drawn block, open west side at the plaza | (−567,−792), (−567,−200) | none (plan below) |
| U2 | CSX under the Omni / The CTR, (−368,−592) → (−274,−345) | 1 | buildings and lidar ground; a block only where neither covers | at both mouths | CSX, continuous |
| U3 | CSX under the Gulch deck, (−251,−288) → (−199,−202) | 1 | the Gulch garage | at both mouths | CSX |
| U4 | CSX under Underground Atlanta, (10,−41) → (171,118) | 1 | lidar ground | at both mouths (east one on the east cut) | CSX |
| U5 | CSX under 90 Central Ave / Courtland St, (248,192) → (392,283) | 1 | the garage, plus a block where neither covers | at both mouths (west one on the east cut) | CSX |
| M1 | MARTA Blue/Green west of the Gulch trench (Ted Turner Dr decks) | 2 | existing cover | existing trench portal | hidden, #737 ghosts |
| S12 | North band, z −1700 → −1300 | 7 at z −1300, 8 at z −1700 | — | — | none |

Every standard-gauge end on the downtown board now meets another run or a board edge, except
two real ends of track (`covered-span.test.ts`).

## Plan: illustrative NS freight (not built)

Today only the CSX main gets a train. The NS mains carry more reported traffic: 20–36 trains a
day at the FRA crossings listed in the investigation (`reported`).

1. **Route.** Chain Overture `93cbb978` (north edge to (−562,−307)) and `2d29ca7a` (on to the
   south edge). Add U1's covered span 93cbb978 between them; it already draws as track. Give the
   chain its own `freightS` axis, separate from CSX's, in `terrain_transport.py` (`FREIGHT_MAIN`
   becomes a per-line map). That needs `pnpm data`.
2. **Treads.** `createSurfaceTransport` returns `freightTreads` per line, not one list.
   `city.ts` makes one `CityFreight` per line. NS uses the `NORCROSS_PROFILE` consist.
3. **Seams.** Continue the route across the north band (the S12 fixture, already drawn) and
   the south band, so no train appears or vanishes at z −1300 or z +700. The north band has no
   freight treads today, so it needs `freightS` in the fixture.
4. **Clearance.** Check bridge and pier clearance along both NS mains, including MLK Jr Dr,
   Mitchell St and the plaza decks. `clearOfFreight` already includes covered runs.
5. **Cadence.** That's Sam's call. The CSX train already runs about seven times its reported
   13 a day. One NS train every 30–40 minutes of City time stays under the highest NS report.
6. **Truth.** The card says `illustrative`, the same as CSX. Don't use the FRA counts to time
   trains.
7. **Budget.** A second `CityFreight` costs one instanced draw per car geometry. Check
   High-night calls, which are 485 against a 495 reserve after this change.

About 1.5–2 days, and it needs a data rebuild and a redeploy.
