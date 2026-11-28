# The Gulch undercroft (2026-11-28)

Sam's direction (2026-11-28): around the Sports, Entertainment and Convention District station
(the old Dome/GWCC/Philips Arena/CNN Center station) and through the Gulch, street level is a
platform. It is a deck on a forest of columns, and the NS and CSX freight mains run in the open
undercroft beneath it. City should draw it that way, not as tunnel portals in grass.

This page records what the deck is over each covered stretch, what City draws, and what is
estimated. The code is `web/src/city/undercroft.ts`. The fixture is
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

## What City draws

- **Track.** Each covered span is a freight run on an illustrative bed. The bed is graded
  straight between the two drawn mouths, so it meets the visible track. The transport draws it with the
  other freight. It never carves the ground, and it never lifts a crossing deck.
- **Floor and sides.** Under the deck there is a dark floor. Where the ground beside it stands
  higher, a retaining wall rises to meet it. Where the ground falls away more than 1.5 m, the floor
  is a slab on columns.
- **Deck.** The soffit is 7 m over the bed. Columns run down both sides, one bay apart (8–9 m,
  wider on Low).
  - Over The CTR and Five Points, the drawn ground already stands that high over the track, so
    the ground is the deck top. A terrain slot opens the void up to the soffit, with a fascia at
    each open end.
  - Elsewhere, a 1.2 m slab with fascias is drawn at that height.
- **Garages.** The Gulch deck and the 90 Central Ave garage stood on the track at grade. They are
  redrawn as a slab at their roof over a 9 m column grid (13.5 m on Low). Columns stay 2.9 m clear
  of every track.

Everything is merged into the transport's structural mesh, so it adds no draw call or program.

### Estimated, not measured

| Value | City | Basis |
|---|---|---|
| Soffit over bed | 7.0 m | AREMA's 23 ft minimum freight clearance; no deck survey |
| Slab depth | 1.2 m | typical post-tensioned garage deck |
| Column bay | 8 m (CTR, Five Points), 9 m (plaza, garages) | parking-structure bays; not counted from imagery |
| Column size | 0.8 m square | — |
| Corridor width | tracks ± 2.1 m, plus 3 m each side | — |
| Bed | straight grade between the drawn mouths | — |
| Plaza deck height | bed + 8.2 m | **The bare-earth DEM dropped the Red Deck garage**, so the drawn plaza lawn sits 2–7 m *below* the track. City draws the deck as a strip over the tracks at its real height, not the whole plaza. Raising the plaza is a follow-up. |

## Segments

Coordinates are scene metres (x, z). `T` numbers index `terrainTransport.rail` in the
2026-11-18 bake, as in the [investigation](log/gulch-tracks-investigation.md).

| ID | Segment | Tracks | Length | Deck | Mouth beds (m) | Joins | Train |
|---|---|---|---|---|---|---|---|
| U1 | NS under Georgia International Plaza and the GWCC concourse, (−567,−532)→(−567,−307) | 3 (Overture cb111ee0, 82d909d1, 93cbb978) | 225 m each | level: strip deck, track slab on columns over the low lawn | −12.5→−10.8, −10.7→−12.4, −12.5→−10.9 | T2/T3, T17/T0, T1/T5 | none (NS: plan below) |
| U2 | CSX under the Omni and The CTR, (−368,−592)→(−274,−345) | 1 (e87db0cb) | 264.9 m | terrain: lidar deck top, slot void | −11.6→−10.6 | T9 → T10 | CSX, s 1880.04→1615.15 |
| U3 | CSX under the Gulch deck, (−251,−288)→(−199,−202) | 1 (e87db0cb) | 101.6 m | level, plus the Gulch garage on columns | −10.7→−10.0 | T10 → T11 | CSX, s 1553.85→1452.21 |
| U4 | CSX under Underground Atlanta, (10,−41)→(171,118) | 1 (425c2519) | 226.7 m | terrain | −8.9→−12.7 (east-cut bed) | T21 → east cut (T22) | CSX, s 1188.38→961.72 |
| U5 | CSX under 90 Central Ave and Courtland St, (248,192)→(392,283) | 1 (425c2519) | 171.1 m | level, plus the garage on columns | −12.7 (east-cut bed)→−10.5 | east cut → T25 | CSX, s 855.49→684.43 |
| S12 | North band, z −1700→−1300 | 7 at z −1300, 8 at z −1700 (OSM) | — | open track | — | downtown and Midtown South to the cm | none |

After U1–U5, every standard-gauge end on the downtown board meets another run or a board edge,
except two real ends of track (`undercroft.test.ts`):

- the yard track at (−371,−620), which continues as disused track that City hides;
- a spur at (−624,−1275), which continues onto the north band.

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
