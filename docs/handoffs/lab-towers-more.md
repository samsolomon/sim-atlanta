# Lab: eight more Buckhead towers (Refs #1228)

Branch `samsolomon/lab-towers-more`, cut from `main`. **Models lab only.** Nothing is placed in City,
the strip or any bake, and no PR is open. "Lab approved" would not mean "placed".

Code: `web/src/models/landmarks/buckhead-more.ts` (with its test) and eight entries in
`web/src/models/landmark-scene.ts`. No new material, texture or draw: each model is the lab's usual
body and lit-pane meshes.

## Status of every target

| Tower | State | Note |
| --- | --- | --- |
| Phipps Tower | modelled | `phipps-plaza.ts` covers One Phipps Plaza, Nobu and the fitness block, not this tower |
| The Pinnacle | modelled | |
| The Oaks at Buckhead | modelled | weakest footprint: see below |
| The Grandview | modelled | repainted white and charcoal; older photos show tan |
| The Concorde | modelled | |
| The Huntley Buckhead | modelled | |
| One Alliance Center | modelled | `lab-large-plain` lists it as not done (read only) |
| Gallery | modelled | |

**None of the eight was already modelled**: a name search of `web/src` on `main`, and of
`web/src/models` on the three sprint branches (heads `173b88541`, `dba5f6932`, `6e5751502`, fetched
09:59), found none of them. All eight still stand as distinct buildings in 2025 photos or aerials. Atlanta Plaza, Tower Place 100, Monarch,
Resurgens, Park Place, Elora, 2828 Peachtree, Realm and Two and Three Alliance were left to their owners.

## Model table

High and Low are the lab's triangles before shadows. Each model is 2 draws at both tiers. Far forms
(`…Far()`, not listed in the lab) are one 12-triangle box.

| Model | OSM way | Footprint | Height | Height source | Low | High | Draws |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `phipps-tower` | [887985370](https://www.openstreetmap.org/way/887985370) | OSM, squared to a centre block and two end bays | 96 m | #1228 table (no linked source) | 364 | 1,484 | 2 |
| `pinnacle` | [536892782](https://www.openstreetmap.org/way/536892782) | OSM, squared | 115 m | [Wikipedia](https://en.wikipedia.org/wiki/The_Pinnacle_(Atlanta)), weak: see below | 418 | 1,236 | 2 |
| `oaks-buckhead` | [268512097](https://www.openstreetmap.org/way/268512097) (whole complex) | **estimated** 30 × 34 m, bowed end | 104 m | #1228 table (no linked source) | 534 | 1,758 | 2 |
| `concorde` | [536721622](https://www.openstreetmap.org/way/536721622) | OSM, every bay at High | 93.5 m | [CTBUH](https://www.skyscrapercenter.com/building/the-concorde/38884) | 350 | 1,708 | 2 |
| `grandview` | [268515257](https://www.openstreetmap.org/way/268515257) | OSM, squared to a rectangle | 102 m | [CTBUH](https://www.skyscrapercenter.com/building/the-grandview/20647) | 586 | 2,282 | 2 |
| `huntley` | [887985369](https://www.openstreetmap.org/way/887985369) | OSM | 92 m | [CTBUH](https://www.skyscrapercenter.com/building/the-huntley-buckhead/35591), itself estimated from floors | 714 | 1,978 | 2 |
| `one-alliance` | [536707789](https://www.openstreetmap.org/way/536707789) | OSM | 94 m | #1228 table (no linked source) | 408 | 1,312 | 2 |
| `gallery` | [267772795](https://www.openstreetmap.org/way/267772795) | OSM, simplified to two volumes | 101.9 m | the OSM way's `height` | 572 | 1,606 | 2 |

High is 2.8 to 4.9 times Low for every model, inside the 2-5x guide, and the test holds it there.
The Concorde was 5.9x until its Low got a floor line every third floor instead of every fourth
(290 to 350 triangles; High unchanged).

## Heights and footprints

Published heights disagree. **Estimated** marks a number no source gives.

### The Pinnacle: 115 m to the crown (103 m discarded)

Settled on **115 m**, the roof and spire figure in
[Wikipedia](https://en.wikipedia.org/wiki/The_Pinnacle_(Atlanta)), the only linked source found that
gives a height to the top. **Discarded: 103 m** from the #1228 table, which names no source.
[OSM way 536892782](https://www.openstreetmap.org/way/536892782) says 90.1 m for 23 levels, read
here as the top occupied floor without the sail.

Treat 115 m as weak. The [Cousins sheet](https://web.archive.org/web/20120518145116/http://cousinsproperties.com/sites/default/files/The%20Pinnacle.pdf)
that Wikipedia cites gives 22 storeys and **no height**. The 2025 drone photo shows those 22 storeys,
and reading it at 4 m a floor allows anything from about 100 to 115 m, so it does not rule out 103 m.

Other published figures, not used: OSM gives The Grandview 141.1 m, The Concorde 121 m and One
Alliance 116 m (SkyscraperPage gives One Alliance 22 floors, its architect 20 storeys).

An earlier version of this handoff said Phipps Tower had no OSM outline. It does (way 887985370,
20 levels). The first model was about 51 × 30 m from aerial imagery; it is now about 72 × 43 m on
that outline, with new stills.

Every crown, podium height, floor height, bay width, balcony depth and roof piece is **estimated** by
eye from the photos. Podiums are simple blocks and parking decks are left out.

## The Grandview: which era

The model is the **current, white and charcoal** building. The newest photo used is
[ATheGrandviewBH2511-0746](https://commons.wikimedia.org/wiki/File:ATheGrandviewBH2511-0746.jpg),
taken **2 November 2025**. The tan colouring is the earlier state: the
[listing photo](https://www.allatlantacondos.com/grandview-buckhead-atlanta-condos/) showing it was
uploaded in October 2017 (from its file path), and the architect's drawing is undated. When it was
repainted was not found.

## Photos and sources

Nothing third-party is committed. Aerial outlines were checked against
[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (look only).

| Tower | Day photos | Night photos |
| --- | --- | --- |
| Phipps Tower | [drone, 2025-10-25](https://commons.wikimedia.org/wiki/File:APhippsTowerBH2510-0375.jpg); aerial (top down) | **none found** |
| The Pinnacle | [drone, 2025-11-02](https://commons.wikimedia.org/wiki/File:AThePinnacleBH2511-0713.jpg); [Wikipedia](https://en.wikipedia.org/wiki/The_Pinnacle_(Atlanta)) | [2008-03-07](https://commons.wikimedia.org/wiki/File:The_Pinnacle_night,_Atlanta,_GA.jpg) |
| The Oaks | [drone, 2025-11-02](https://commons.wikimedia.org/wiki/File:AOaksAtBH2511-0744.jpg); aerial (top down) | **none found** |
| The Grandview | [drone, 2025-11-02](https://commons.wikimedia.org/wiki/File:ATheGrandviewBH2511-0746.jpg); older tan colours: [listing](https://www.allatlantacondos.com/grandview-buckhead-atlanta-condos/), [architect](https://sites.google.com/diap.com/diap-old/diap-projects/residential/high-density/the-grandview) | **none found** |
| The Concorde | [drone, 2025-10-25](https://commons.wikimedia.org/wiki/File:ATheConcordeBH2510-0410.jpg); aerial (top down) | **none found** |
| The Huntley | [drone, 2025-11-02](https://commons.wikimedia.org/wiki/File:ATheHuntleyBH2511-0723.jpg); [listing, undated](https://www.aptamigo.com/GA/Atlanta/Apartment/the-huntley) | **none found** |
| One Alliance | [drone, 2025-10-25](https://commons.wikimedia.org/wiki/File:AOneAllianceCentrBH2510-0380.jpg); aerial (top down) | **none found** |
| Gallery | [drone, 2025-10-25](https://commons.wikimedia.org/wiki/File:ATheGalleryonPTBH2510-0415.jpg); [architect, undated](https://smallwood-us.com/projects/gallery/) | **none found** |

Gaps against the landmark rule: only The Pinnacle has a night photo. Phipps Tower, The Oaks, The
Concorde and One Alliance have one angle each plus a top-down view.

### Lighting notes

- **Seen:** The Pinnacle's glazed sail and its struts are floodlit a cool white, the lobby is a tall
  bright band, and many office floors are lit. The photo is from 2008.
- **Estimated:** every other night render. Offices get cool or neutral panes and homes warm ones, at
  10–35% of windows. No crown lighting was invented for the other seven.

The Phipps Tower photo shows a tenant's name sign at the top. It is not the building's name, so it is
not lettered.

## Stills and cameras

Lab preset `¾ front`, High, one by day and one at full night from the same camera, in
`docs/log/lab-towers-more/<id>-d.webp` and `<id>-n.webp`. URL:
`/models.html?v=<id>&night=0&q=high` (or `night=1`), then press `¾ front`. The preset's camera
(`towerViews` in `landmark-scene.ts`; bearing clockwise from north, tilt as camera height and range
as ground distance, both in multiples of the model's height; target at 0.48 of the height):

| Model id | Bearing | Tilt | Range |
| --- | --- | --- | --- |
| `phipps-tower` | 185° | 0.75 | 2.85 |
| `pinnacle` | 235° | 0.75 | 2.4 |
| `oaks-buckhead` | 335° | 0.8 | 2.4 |
| `concorde` | 220° | 0.8 | 2.4 |
| `grandview` | 200° | 0.75 | 2.4 |
| `huntley` | 130° | 0.75 | 2.4 |
| `one-alliance` | 210° | 0.75 | 3.1 |
| `gallery` | 220° | 0.75 | 2.4 |

## Build log

2026-12-30. Eight more Buckhead towers joined the Models lab, 1,236 to 2,282 triangles each at High and
350 to 714 at Low, two draws apiece. The surprise was The Grandview: listing photos and the architect's
rendering show a tan tower, and a drone photo from November 2025 shows it white with charcoal stripes.
The first model was built tan and had to be redone, and two more drone photos then recoloured The
Huntley and Gallery. Published heights were no steadier: OSM gives The
Grandview 141 m and The Concorde 121 m where CTBUH gives 102 m and 93.5 m. Phipps Tower grew by about 40% each way when its
OpenStreetMap outline turned up after the first version. The one night photo found,
of The Pinnacle, turned an open steel frame into a glowing glass sail.

## Checks

`npx vitest run src/models/` (233 tests) and `npx tsc --noEmit -p .` pass on the final code. No
`test:perf` or timed run. City was not opened: these models are not placed there.
