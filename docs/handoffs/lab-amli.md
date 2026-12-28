# Lab: AMLI Atlantic Station (Refs #1370)

Model Lab only: `/?view=models&v=amli-atlantic-station` (or `/models.html?v=amli-atlantic-station`). No City
placement. Code: `web/src/models/landmarks/amli-atlantic-station.ts`, registered in
`web/src/models/landmark-scene.ts`.

**Deploy:** the web bundle needs a rebuild (`web/dist`) and a redeploy before the Model Lab URL can select AMLI
Atlantic Station; the registry entry reaches visitors only then. No data rebuild is needed.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low | 1,471 | 2 | 79,434 |
| High | 9,795 | 3 | 746,346 |
| Far (`createAmliAtlanticStationFar`) | 94 | 1 | 5,076 |

No textures. Library surfaces (precast, brick, concrete) on High only. High's third draw is the violet roof
strip, which needs its own night colour. The Lab-only street blocks are not counted.

## What is in it
- A U of white apartments round a courtyard deck that opens east: a ten-floor west wing along Market Street, a
  north wing, an eight-floor south wing over Tower Street, and five terraces stepping down nine floors to five
  along Fowler Street.
- Deep continuous balconies on the Fowler face over dark navy walls, wrapping the north-east corner; recessed
  balcony stacks and stacked corner balconies elsewhere, and long bands on seven floors of the Tower Street face.
- Grey roof houses on each terrace, rows of condensers, the court's lawn, pool and pavilion.
- Its own podium: a concrete base with the 20th Street garage entrance and three roll-up doors, open parking
  bays with columns, a recessed, lit back wall and the recessed fascia: a white slab edge under the apartments.
- The two-storey dark brick shopfront plinth on Market Street and the Tower Street entrance with its canopy.
- Low is painted: a dark strip up each window column, cut by a white band at every floor, with a few lit cells.
  Balconies are a single white face, parking columns and condensers single quads, and it has no violet strip,
  sconces or pavilion posts. Windows sit on a regular grid, wider spaced than High's.

## Heights (the deck builder rebases these)
Local y = 0 is the retail deck, taken as 276.25 m NAVD88 (City y about -47.55), from the Atlantic Station plan.

| | Local y | NAVD88 |
|---|---|---|
| Podium foot (about Fowler Street, north-east corner) | -8.3 | 267.95 |
| Parking floor | -4.1 | 272.15 |
| Deck | 0 | 276.25 |
| West and north wing parapets | 33.0 | 309.25 |
| South wing parapet | 26.8 | 303.05 |
| Terrace parapets, north to south | 29.9, 26.8, 23.7, 20.6, 17.5 | 306.15 to 293.75 |

Roof decks sit 0.7 m under each parapet top. Roof houses and condensers stand up to 2.6 m above the roof deck.
AMLI and Urbanize call it 12 storeys; the model reads that as ten floors above the deck over two parking
levels (one open bay level over a base). OSM's `building:levels=6` and `height=19` are out of date, and the
2018 lidar predates the building, so neither was used for height.

## Sources (links only, nothing copied)
- [AMLI's property page](https://www.amli.com/apartments/atlanta/midtown-apartments/amli-atlantic-station), with
  its [dusk exterior from the north-east](https://images.prismic.io/amli-website/aIz6EaTt2nPbZrjJ_atlanticstation_exterior_0046.jpg)
  and [day exterior from the south-west](https://images.prismic.io/amli-website/aIz6E6Tt2nPbZrjL_atlanticstation_exterior_0047.jpg).
- [Urbanize Atlanta photo tour, 2025](https://atlanta.urbanize.city/post/amli-atlantic-station-midtown-apartments-photo-tour-next-facet-arrived):
  daytime aerials from the east and north.
- [Urbanize Atlanta topping-out photos, 2024](https://atlanta.urbanize.city/post/amli-atlantic-station-development-photos-topped-out):
  the stair-stepped shape and east face under construction.
- OSM way 1469757369 for the footprint, and Esri World Imagery for the roof plan.

No Street View was consulted.

## Lighting
The dusk photo shows warm windows scattered over all faces, a violet LED line along the parapets of the tower
and terraces, a lit parking level behind the open bays, and sconces along the garage base. High has all
four; Low has no violet strip or sconces. The lit windows' positions are random, and the parking glow is one warm
strip on the back wall.
**Night gap:** no reliable full-night photograph was found. The evidence is that one dusk photo and an evening
rendering, so the night brightness and the unseen south and west faces are estimates.

## Dimensions
- From OSM: the footprint outline (simplified to rectangles and two slanted faces).
- From the plan: deck elevation, and one parking level readable along Fowler.
- Estimated from photos: the 4.2 m ground floor and 3.1 m floors, terrace step positions, block depths, balcony
  depths (1.5 m on Fowler), parking levels, window rhythm, roof plant, court layout and all colours.

## Left off, and left for placement
- The AMLI roof letters and all signs and lettering, until Sam says otherwise.
- The round raised parking apron to the south-east (a separate piece of the deck), the Dillard's building,
  street furniture and trees.
- `AMLI_FRAME` gives the OSM way, centre, axis and deck elevation. The west and south sides assume the deck is
  level with y = 0. The far form has not been drawn on screen.

## Stills
All are renders of the model; no photo is committed. The model is new, so the "before" in the High pair is the first
render of this branch; in the Low pair it is the form before the triangle cut.

- [High, before and after, day and night](../log/lab-amli/high-before-after.jpg)
- [Low, before and after the cut from 2,999 to under 1,500 triangles, day and night](../log/lab-amli/low-before-after.jpg)
- [High, the other views](../log/lab-amli/high-views.jpg)

Matched views: the `¾ front` view matches the dusk photo from the north-east, `Side` the day photo from the
south-west, `Front` the 2025 aerials over the Connector, and `Rear` the aerial from the north.

Where the model still differs: faces out of the Lab's sun read grey rather than white, the brick plinth has no
pier relief or shop signs, window and balcony positions are a regular approximation, and the night scene is darker than the dusk photo.
