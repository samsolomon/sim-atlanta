# Lab: The St. Regis Atlanta (Refs #1228)

Model Lab only: `/?view=models&v=st-regis`. No City placement.
Code: `web/src/models/landmarks/st-regis.ts`.

## Cost
| Form | Triangles | Draws | Geometry bytes (packed) |
|---|---|---|---|
| Low (ceiling 900 / 2 / 45 KB) | 777 | 2 | 45,750 |
| High | 2,972 | 2 | 175,860 |
| Far (`createStRegisFar`) | 60 | 1 | 3,240 |

Low has 330 bytes to spare under 45 KB, so any added Low detail has to replace something.
No textures. The night light is a Lab-only copy of the City hook (`web/src/models/lab-night-wash.ts`) with a
second tint: negative weights glow in the surface's own colour. City code and shared shaders are unchanged.
**Placement in City must either reuse the shared hook (folding the second tint into it, as its own reviewed
change) or price one extra program: High would be 98 of 100.** The washed mesh is outside the static batch.

City program count on this branch (`__perf.programs()`, clock pinned 14:00): Low 81 at the default open and 80
on the full board; High 96 and 94. No City module imports these models, so this is unchanged by them; what
placement would add is still unmeasured.

## What is in it
The tower as it stands today: two end pavilions proud of the middle, the three great crown arches,
slate mansard with dormers and chimneys, arched lobby windows, the motor court portico and fountain,
and the two low green-roofed wings around the pool.

**Left out:** Elyse Buckhead, the condo tower under construction next door
([Rough Draft](https://roughdraftatlanta.com/2025/03/29/elyse-buckhead-luxury-condo/),
[Urbanize](https://atlanta.urbanize.city/post/elyse-buckhead-condo-tower-vertical-climb-begins-crane-watch)).
Also left out: flags, balconies and their railings, trees, and the neighbouring buildings. No name sign,
crest or operator mark.

## Sources (links only, nothing copied)
- Dusk front: [88 West Paces Ferry](https://www.88westpacesferry.com/) (the same picture appears on
  Marriott and buckhead.com).
- Front drive and fountain, day corner view:
  [Marriott photos](https://www.marriott.com/en-us/hotels/atlxr-the-st-regis-atlanta/photos/).
- Day aerial from the front: [Atlanta Skyrise](https://www.atlantaskyrise.com/condo/st-regis-residences-buckhead-atlanta).
- Day aerial from behind, pool and wings:
  [Travoh](https://www.travoh.com/stays/the-st-regis-atlanta-hotel-atlanta-ga-usa/).
- Sunset crown, second angle:
  [Forbes Travel Guide](https://www.forbestravelguide.com/hotels/atlanta-georgia/the-st-regis-atlanta).

## Dimensions
- Position and facing: centroid of OSM way 536844677 (`REGIS_FRAME`). The outline covers the whole
  complex and is tagged 4 levels, so the tower plan is not taken from it.
- All sizes are estimates from photo proportions: tower 64 × 24 m, eaves 83 m, ridge 90 m, chimneys 94 m,
  wings, portico, motor court and pool. A listing figure of 334 ft (about 102 m) could not be verified
  and was not used.

## Lighting
Photos show dusk: warm-white uplight on the pale stone of the crown and base, most windows lit warm, a column
of orange-lit balconies on the side, and a dark mansard. No late-night photo was found. The model washes the
crown and base in the stone's own pale colour, washes the shaft dimly (measured 19 to 25 % of the crown in the night render), and lights about 62 % of
windows amber in a fixed random pattern. The orange balconies are not modelled.

## Wash colour and strength (for the move to the shared hook)
All in `web/src/models/landmarks/st-regis.ts`. Each lit vertex carries one `aWash` weight; the size is the strength,
the sign picks the colour. Positive is the City's warm amber `(.76, .32, .08)`; negative is the surface's own
vertex colour. To move: give each negative weight that surface's colour as the per-vertex wash colour, use its
size as the strength, then swap `labNightWash` for the shared hook (one call, at the end of the create function)
and delete the Lab copy once nothing imports it.

All in `WASH`. Stone is `STONE` `#d9d2c3`, trim is `TRIM` `#eee9dc`; negative glows in the surface's own colour.

| Surface | Key | Weight |
|---|---|---|
| Crown wall | `crown` | -.95 |
| Base wall, foot to head (graded) | `base` to `baseTop` | -.62 to -.36 |
| Shaft wall, foot to head (graded) | `shaftFoot` to `shaftTop` | -.31 to -.22 |
| String courses (trim) | `baseTop` at the base, `shaftTop` above | -.36, -.22 |
| Wing walls | `shaftTop` | -.22 |
| Dormer fronts (stone) | `crown` | -.95 |
| Portico roof edge (trim) | `crown` | -.95 |
| Portico underside (trim) | `canopy` | -.8 |
| Lit windows (`GLASS`) | `lit`, and `lit` x .6 in the wings | 15, 9 (warm) |
| Dark windows | `dark` | 0 |

## Placement notes
Front (local +z) faces north-northeast to West Paces Ferry Road. The grounds are flat at y = 0 and need
draping or carving on real ground.

## Stills
`docs/log/lab-village/regis-*.jpg`: `regis-day-front.jpg` beside the 88 West Paces Ferry dusk front,
`regis-rear.jpg` beside the Travoh aerial, `regis-night.jpg` against the same dusk front,
`regis-low.jpg` and `regis-low-night.jpg` from the same camera at Low. Builder hours: about 0.6 (estimate).
