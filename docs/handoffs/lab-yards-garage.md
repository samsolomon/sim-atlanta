# Lab: Atlantic Yards garage base · 30 December 2026 · Refs #1457 #1370

Model Lab only: `/?view=models&v=yards-garage` or `/models.html?v=yards-garage` (`&night=1`, `&q=low`).
Nothing is placed in City, the strip or any bake. Code: `web/src/models/landmarks/yards-garage.ts`.

## Cost (the Lab's own counter)

| Form | Triangles | Draws | Packed geometry bytes |
| --- | ---: | ---: | ---: |
| Low | 538 | 2 | 29,052 |
| High | 1,532 | 2 | 115,272 |
| Far (`createYardsGarageFar`, not registered in the Lab) | 34 | 1 | not measured |

No textures. Library brick and precast on High only. The far form has not been drawn on screen.

## What is in it

- **Fowler Street (east):** six bays between brick piers, three parking levels behind horizontal slats under a
  brick parapet and rail. At street level, north to south: storefront, open drive, two storefronts, two
  roll-up loading doors with yellow bollards, ribbed siding with a door. Blank plates stand in for the street
  signs; no lettering.
- **16th Street (south):** brick with screened openings. Townhouses hide most of it.
- **Market Street (west):** solid brick cheek with a stair block above the deck, a stepped coping, a door and a vent.
- **17th Street underside (northeast):** pale open decks at x −169.3, the slab over them and, on High, its cross
  beams. No bridge girders or piers (#1458).
- **Top:** a level paved surface at y 0 for the offices.

## Interface for the offices and for placement

`YARDS_FRAME` is origin City (−237.5, −4094), no rotation. y 0 is the deck top, 276.25 m NAVD88, the same
datum as the office models. `TOP` covers City x −315 to −160, z −4127 to −4053; a test checks y 0 at points
inside both office footprints (OSM ways 943416885 and 1078513137).

Checked against `lab-yards-offices` at `60e6c56f5` by reading it, without rendering the two together. Their
frames are centred on each office. Fitted from their plan extents to the OSM rings, the origins are about:

| Office | City x, z | Position in this model's frame | Fit on the top |
| --- | --- | --- | --- |
| North, `createYardsNorth` | −269.2, −4109.9 | −31.7, −15.9 | x −313.4 to −216.5, inside by 1.3 m or more |
| South, `createYardsSouth` | −220.8, −4071.3 | 16.7, 22.7 | x −288.6 to −162.0, z to −4056.1, inside by 2 m or more |

**Overlap to resolve:** that branch also has `createYardsGarage` in `atlantic-yards.ts`, a parking base under the
south office's Fowler and 16th faces (foot at −15.4 m), shown in its Lab view only. This model covers those
faces and the rest of the base, so placement should use one of the two, not both. The two share the export name
`createYardsGarage`, and both branches add entries to `landmark-scene.ts`, so expect a small merge conflict there.

Placement still has to:
- remove the crude brick garage that `southernEdge` in `web/src/terrain/atlantic-deck.ts` draws on these faces,
  and the parts of its `flatTop` that this top would duplicate;
- fit the flat lower street (−15.6 m) and the flat foot of the Market face to City's terrain. The Lab stage has
  no climbing Market Street, so that face shows its full height.

Not modelled: the stone garage faces west of Market (arena and hotel side), parked cars, street lamps, trees.

## Sources (links only, look-only, nothing copied)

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

**Night imagery is a gap.** One web search found no night photograph of this garage, and the Commons night
picture named in the deck handoff was not opened or dated. Every night light is estimated: warm strips inside
the three parking levels and the open decks, a small lamp on each pier and over each loading door, a strip in the
drive and about a third to a half of the storefront panes lit.

By day, the photos show clear sun, mid-grey metal screens, red-orange brick, pale concrete and grey storefront
screening. In the Lab's light the Fowler face is in shadow and reads much darker than in the photos.

## Dimensions

- **From the deck survey:** deck top 276.25 m; Fowler ground 260.83 to 260.35 m (one level, −15.6 m, used here);
  Market Street's fall from 274.37 to 270.20 m.
- **From OSM:** the two office footprints that the top has to cover.
- **Estimated from the photos:** six 12.3 m bays, 1.3 m piers, 5 m ground floor, 0.7 m beam, three 2.47 m screened
  levels, 1.8 m brick parapet, rail to 1.12 m, drive 7 m deep, stair block 3.6 m above the deck, the order of the
  street-level bays, the four 3.9 m open levels under 17th, the faces at x −315, x −160 and z −4053.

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

## Checks

`yards-garage.test.ts` and the narrow-stage framing test for `yards-garage` pass, and `tsc --noEmit` is clean.
The full test suite, `test:perf` and City renders were not run.

## Build log

**The garage under the offices.** Atlantic Yards' two office blocks sit on a deck about 15.6 m above Fowler
Street, and from below the building is mostly parking: three screened levels between brick piers over a street
floor of storefronts, a drive and two loading doors. The Lab model draws it in 538 triangles on Low and 1,532 on
High, two draws either way. The surprise was how little the night view needs: thin warm strips seen between
slats read as a lit garage without modelling a single car. No night photograph turned up, so that look is a
guess.
