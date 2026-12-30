# Lab: Atlantic Yards garage base · 30 December 2026 · Refs #1457 #1370

Model Lab only: `/?view=models&v=yards-garage` or `/models.html?v=yards-garage` (`&night=1`, `&q=low`).
Nothing is placed in City, the strip or any bake. Code: `web/src/models/landmarks/yards-garage.ts`.

## Cost (the Lab's own counter)

| Form | Triangles | Draws | Packed geometry bytes |
| --- | ---: | ---: | ---: |
| Low | 538 | 2 | 29,052 |
| High | 1,444 | 2 | 108,696 |
| Far (`&v=yards-garage-far`) | 34 | 1 | not measured |

No textures. Library brick and precast on High only.

## What is in it

- **Fowler Street (east):** six bays between brick piers, three parking levels behind horizontal slats under a
  brick parapet and rail. At street level, north to south: a shopfront bay behind grey mesh screens, the open
  drive, two more screened bays, two
  roll-up loading doors with yellow bollards, ribbed siding with a door. Blank plates stand in for the street
  signs; no lettering.
- **16th Street (south):** brick with screened openings. Townhouses hide most of it.
- **Market Street (west):** solid brick cheek with a stair block above the deck, a stepped coping, a door and a vent. The Lab stage
  carries Market's pavement up beside it on its fill, so only the part above the road shows.
- **17th Street underside (northeast):** pale open decks at x −169.3, the slab over them and, on High, its cross
  beams. No bridge girders or piers (#1458).
- **Top:** a level paved surface at y 0 for the offices.

## Interface for the offices and for placement

`YARDS_FRAME` is origin City (−237.5, −4094), no rotation. y 0 is the deck top, 276.25 m NAVD88, the same
datum as the office models. `TOP` covers City x −315 to −162, z −4127 to −4056, with the Fowler and 16th faces on the
south office's own wall lines; a test checks y 0 at points
inside both office footprints (OSM ways 943416885 and 1078513137).

Checked against `lab-yards-offices` at `60e6c56f5`: read, then rendered once on top of this base from a temporary
copy that was deleted afterwards ([offices on the garage](../log/lab-yards-garage/with-offices-day.webp); the office
models are the other modeller's unmerged work). The south tower sits flush over the Fowler face, as the Uzun+Case
photograph shows. Their frames are centred on each office. Fitted from their plan extents to the OSM rings, the
origins are about:

| Office | City x, z | Position in this model's frame | Fit on the top |
| --- | --- | --- | --- |
| North, `createYardsNorth` | −269.2, −4109.9 | −31.7, −15.9 | x −313.4 to −216.5, inside |
| South, `createYardsSouth` | −220.8, −4071.3 | 16.7, 22.7 | x −288.6 to −162.0, z to −4056.1, flush on the east and south |

**Overlap to resolve:** that branch also has `createYardsGarage` in `atlantic-yards.ts`, a parking base under the
south office's Fowler and 16th faces (foot at −15.4 m), shown in its Lab view only. This model covers those
faces and the rest of the base, so placement should use one of the two, not both. The two share the export name
`createYardsGarage`. Both branches add entries to `landmark-scene.ts`, so expect a small merge conflict there.
Their branch head `01c0b1a12` changes their far forms and adds their handoff, which also says placement should not
add their parking base. The office plans and frames used for the fit did not change.

Placement still has to:
- remove the crude brick garage that `southernEdge` in `web/src/terrain/atlantic-deck.ts` draws on these faces,
  and the parts of its `flatTop` that this top would duplicate;
- fit the flat lower street (−15.6 m) and the flat foot of the Market face to City's terrain. The Lab stage's
  Market pavement is a stand-in.

Not modelled: the stone garage faces west of Market (arena and hotel side), parked cars, street lamps, trees.

## Sources (links only, look-only, nothing copied)

Project pages, opened 30 December 2026:
- [Uzun+Case](https://uzuncase.com/projects/atlantic-yards/): completed 2021; a low-sun photograph (credit Franklin
  Espino) of the offices over the brick base. It says five parking levels.
- [PAC-CLAD, 12 January 2023](https://pac-clad.com/?p=26135): graphite solid and perforated metal panels hiding the
  deck. It says a four-storey deck. Three screened levels over a ground floor, as modelled, matches that.
- [Hines](https://www.hines.com/properties/atlantic-yards-atlanta): a dusk image, apparently a rendering.
- [HPA](https://hparchitecture.com/?p=4999): a dusk elevation of the south office above the deck.

Google Street View, captured dates as shown on screen:
- [Fowler at the drive, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7908171,-84.3932333&heading=270&pitch=8&fov=100)
  (and the same point at pitch 28 for the upper levels)
- [Fowler at the loading doors, January 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7904664,-84.3932333&heading=270&pitch=8&fov=100)
- [16th and Fowler corner, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7900887,-84.3932333&heading=310&pitch=8&fov=100)
- [Market Street, December 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7905383,-84.3951370&heading=90&pitch=8&fov=100)
- [Under the bridge from the Connector, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3927724&heading=244&pitch=2&fov=100)
  and [the second angle](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7914964,-84.3929660&heading=250&pitch=4&fov=80)
- [17th Street bridge deck, March 2025](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=33.7911702,-84.3929000&heading=225&pitch=10&fov=90)

## Lighting

**Night imagery is a gap.** The [Commons night picture](https://commons.wikimedia.org/wiki/File:Atlantic_Station_office_buildings_at_night_-_panoramio.jpg)
was taken on 2 April 2016, before these buildings. The Hines dusk image, apparently a rendering, shows a dim warm
garage with small lamps on the piers. No night photograph of the garage turned up. Every night light is therefore
estimated: thin warm strips inside the three parking levels and the open decks under 17th, a small lamp on each
pier and over each loading door, and a strip in the drive. The mesh-screened shopfronts stay unlit.

By day, the photos show clear sun, mid-grey metal screens, red-orange brick, pale concrete and grey storefront
screening. In the Lab's light the Fowler face is in shadow and reads much darker than in the photos.

## Dimensions

- **From the deck survey:** deck top 276.25 m; Fowler ground 260.83 to 260.35 m (one level, −15.6 m, used here);
  Market Street's fall from 274.37 to 270.20 m.
- **From OSM:** the two office footprints that the top has to cover.
- **Estimated from the photos:** six 12.3 m bays, 1.3 m piers, 5 m ground floor, 0.7 m beam, three 2.47 m screened
  levels, 1.8 m brick parapet, rail to 1.12 m (left off where the south office stands on the edge), drive 7 m deep, stair block 3.6 m above the deck, the order of the
  street-level bays, the four 3.9 m open levels under 17th, the faces at x −315 and, from the OSM office rings, x −162 and z −4056.

## Stills

Renders of the model at 1500 × 900, clipped to the canvas (1180 × 814), in `docs/log/lab-yards-garage/`.
Camera presets are in `landmark-scene.ts`. "Close" is the Front preset after twelve wheel steps in.

| Still | URL | Preset |
| --- | --- | --- |
| [quarter day](../log/lab-yards-garage/quarter-day.webp) · [night](../log/lab-yards-garage/quarter-night.webp) | `/models.html?v=yards-garage` (+ `&night=1`) | ¾ front |
| [front day](../log/lab-yards-garage/front-day.webp) · [night](../log/lab-yards-garage/front-night.webp) | same | Front |
| [Fowler close day](../log/lab-yards-garage/fowler-close-day.webp) · [night](../log/lab-yards-garage/fowler-close-night.webp) | same | Front, close |
| [front, Low](../log/lab-yards-garage/front-day-low.webp) | `&q=low` | Front |
| [Market face](../log/lab-yards-garage/market-day.webp) | same | Rear |
| [under 17th](../log/lab-yards-garage/under-17th-day.webp) | same | Side |
| [far form](../log/lab-yards-garage/far-day.webp) | `/models.html?v=yards-garage-far` | ¾ front |

| Preset | Position | Target | fov |
| --- | --- | --- | ---: |
| ¾ front | 262, 92, 118 | 20, −10, −10 | 36 |
| Front | 250, 8, 0 | 78, −8, −4 | 34 |
| Side | 215, 8, −160 | 66, −8, −42 | 40 |
| Rear | −245, 135, 100 | −30, −8, −4 | 36 |
| Top | 0, 330, 0.01 | 0, −10, −16 | 36 |

## Checks

`yards-garage.test.ts` and `landmark-scene.test.ts` pass, and `tsc --noEmit` is clean.
The full test suite, `test:perf` and City renders were not run.

## Build log

**The garage under the offices.** Atlantic Yards' two office blocks sit on a deck about 15.6 m above Fowler
Street, and from below the building is mostly parking: three screened levels between brick piers over a street
floor of storefronts, a drive and two loading doors. The Lab model draws it in 538 triangles on Low and 1,444 on
High, two draws either way. The surprise was how little the night view needs: thin warm strips seen between
slats read as a lit garage without modelling a single car. No night photograph turned up, so that look is a
guess. Stacking the separately built offices on top was the useful check: it showed the base had to meet the
south tower's wall line, not sit 2 to 3 m outside it.
