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
  7 m clearance plus a 1.2 m deck, on the short CSX stretches neither covers. The NS span
  draws no lid: the lost-deck ground (below) is its cover.
- **Portal.** The same component at all ten places a track leaves its cover. It is a concrete
  headwall around a dark opening sized to freight clearance (7 m), with an 8 m recess behind:
  dark sides and soffit and a black back face. A terrain slot clears only the recess.
- **Inside.** Covered track draws only inside the recesses (none under the NS lid). The CSX
  train keeps continuous freight distances, so it disappears into a portal and comes out of the
  next. The hidden-vehicles ghosts read the same lid and portal data (`coveredSpanData`).
- **NS.** Superseded by the lost deck (below): portals at the mapped mouths, no drawn lid.
- **MARTA at the Ted Turner decks.** No change is needed. City already treats the Blue/Green line
  west of the Gulch trench as covered (data-model.md: under the Gulch deck, the plaza and the
  Centennial Olympic Park Dr bridge). Track and trains are hidden there, and the trench's west end
  at the Ted Turner Dr bridge already has a headwall and a dark opening.

Everything draws into the transport's structural mesh, so it adds no new draw call or program.

### The lost deck: the precinct at its real grade (Sam, 2026-11-29)

Option 3 (a raised plaza fill) read as a podium. A lidar grade check showed why: the whole
precinct sits too low. The 2018 USGS lidar (3DEP EPT, GA_Statewide_B2_2018) classifies the plaza
and street decks as building, so the bare-earth DEM drops them by 10–22 m.

| Spot (scene m) | Lidar surface | DEM before |
|---|---|---|
| Georgia International Plaza (−625, −380) | −1.3 | −16.9 |
| Andrew Young Intl Blvd (−625, −451) | −1.7 | −23.4 |
| Arena forecourt (−520, −345) | −3.0 | −12.6 |
| NS bed, south cut / north trench | −10.3 / −12.7 | matches |

City now does the following (`web/src/terrain/lost-deck.ts`, fixture
`web/src/city/fixtures/lost-deck-downtown.json`, 7865 nodes and 34 wall lines, 50 KB, made by
`pipeline/scripts/lost_deck.py`):

- **Ground.** Where the lidar surface stands more than 6 m over the DEM, outside building
  footprints, City uses it as the ground. It covers the plaza, Andrew Young, the arena forecourt
  and the GWCC entrances, with ramps grown along the street approaches. The deck's outline is
  closed and opened (no notches or one-node spurs), pits are filled, footprints inpainted and a
  5×5 median taken over the deck's own nodes. It never lowers the DEM, and it applies only to the
  grid whose sha it was made from.
- **Edges: banks and walls** (Sam, 2026-11-29: calm banks, walls where the lidar shows a vertical
  edge).
  - Where the drop beside the deck is 6 m or less, one smooth bank (a half cosine, about twice as
    wide as the drop, 5–30 m) runs from the deck edge down to grade.
  - Where the lidar's own ground beside the deck is low (a sheer edge) and the drop is over 6 m,
    the edge is a retaining wall. Its line is the deck outline as a smooth contour, simplified to
    long straight runs (1.5 m), with corners mitred in one run. City grades the deck flat out to
    the wall top, cuts the low side to its foot, and draws the wall in the cut walls' concrete.
  - No wall yield comes within 9 m of a bridge (`nearDecks`), and roads split where they cross a
    wall (`clipAtWalls`). The service way west off Andrew Young's end stops at the wall: OSM joins
    it to the deck-level node, but the lidar puts it 24 m below at the foot of the wall.
- **Under bridges.** The lidar surface includes the real decks and footbridges, and City draws
  its own. Raised nodes are capped 0.2 m under the deck transport really draws: 293 caps in
  `web/src/city/fixtures/lost-deck-caps.json`. `web/src/city/lost-deck.transport.test.ts` fails on
  any node, or any wall yield, that would stand through a drawn deck.
- **Rail cuts.** The NS mains stay at their measured bed, in the open south cut to Centennial
  Olympic Park Dr and in the trench between the GWCC halls. The outer track on each side carries
  a straight cut wall 6.55 m out, down to the bed. Its coping follows a straight line along the
  deck's grade, and the deck is graded flat 15 m behind it. Scan gaps within about 20 m of the cut
  are filled to the deck.
- **Portals.** Only at the mapped mouths, which agree with the lidar deck edge: south z −307
  (lidar edge −307.5), north −532 (−530 to −535). The deck runs right up to each headwall, the
  headwall top meets the deck, and the NS beds are read on the arriving track 3 m outside the mouth.
  No NS lid block and no plaza fill.
- **The Gulch deck.** The scan found a 0.9 ha raised site over the Gulch (x −280…−135, z −315…35,
  surface +2.0 m). It is the Gulch garage roof, not a street or walk, so it is skipped.
- **Option 1** (the solid NS lid with an open west band) is kept at branch
  `samsolomon/gulch-undercroft-option1` (2daa51d21) as the fallback.

Sam's pass criteria: no podium (streets climb on graded approaches, walls only along rail cuts);
the plaza, Andrew Young, the arena forecourt and the GWCC entrances read as one level with the
buildings meeting it at their doors; no saw-tooth at a new edge; budget and ground audit within
limits.

### SEC District (GWCC/CNN Center) MARTA station

- **Fully covered in the scene.** City treats the Blue/Green line from the Ted Turner Dr trench
  portal through SEC District to Northside Dr as covered (OSM 702268368 `tunnel=yes`, layer −3,
  data-model.md 2026-11-21). It cuts no slot there, and the lost-deck ground only raises the surface over it.
- **Platform.** OSM 1034650217 (`railway=platform`, layer −3), the scene's `platform` ground
  polygon, spans x −658 … −471, z −281 … −234 (centre about (−565, −258)).
  - It lies under the Red Deck and the Centennial Olympic Park Dr bridge, beneath the NS tracks.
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
| Precinct ground | 2018 lidar surface, pits filled, 5×5 median | USGS 3DEP; 2018 predates later Centennial Yards work |
| Cut walls | 6.55 m off the outer NS track, bed − 0.5 m up to a coping on a straight line along the deck's grade; deck flat 15 m behind | estimated from the lidar edge |
| Retaining walls | where the lidar edge is sheer and drops over 6 m; contour simplified to 1.5 m | lidar |
| Banks | half cosine, about 2× the drop wide, 5–30 m | style (Sam: calm banks) |

## Segments

Coordinates are scene metres (x, z).

| ID | Segment | Tracks | Lid | Portals | Train |
|---|---|---|---|---|---|
| U1 | NS under Georgia International Plaza and the Red Deck, z −532 → −307 | 3 | lost-deck ground | at both mapped mouths | none (plan below) |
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
