# Lab: Atlantic Yards combined check · 30 December 2026 · Refs #1457 #1370

Branch `samsolomon/lab-yards-combined`: the offices branch with `samsolomon/lab-yards-garage`
(6f9ca9c52) merged in. Lab only; nothing is placed, no PR. Model details are in
[offices](lab-yards-offices.md) and [garage](lab-yards-garage.md).

## Merge

- One `createYardsGarage` (in `yards-garage.ts`) and one `yards-garage` entry. The offices' simpler
  parking base is removed.
- The `yards-south` Lab view now stands on the shared base (scenery there, not counted). Its Front,
  Side and Rear cameras moved back to fit it. Its day, night, Low and Rear stills are re-shot.
- `vitest run src/models`: 240 of 240 pass. `tsc --noEmit` is clean. No `test:perf`, no full suite.

## Recommendation: replace the deck's garage with the model

Checked in City dev view with the deck on (the strip is off by default), at `-219,-4094,-67,68,410`
and at 150 m. The deck draws an open brick frame on these faces today, so keeping both would put
two walls 2 to 3 m apart, and keeping only the deck leaves the south tower set back from it.

Today's City: [the Yards camera](../log/atlantic-deck-on/high-14-yards.webp),
[Fowler from 150 m](../log/lab-yards-combined/deck-today-east-150m.webp) and
[from above](../log/lab-yards-combined/deck-today-top.webp), which shows the ledge outside the towers.

| Part | Deck draws today (`atlantic-deck.ts`) | Combined Lab models | Placement |
| --- | --- | --- | --- |
| Fowler face, x -160, z -4127 to -4053 | Brick frame, 6 + 3 bays, three 4 m levels of open black slots, plain brick to -17 m | Face at x -162: six bays, metal slats, shopfronts, drive, loading doors | Replace |
| 16th face, z -4053, x -315 to -160 | Same frame, 12 bays to x -290, then plain wall | Face at z -4056: brick with screened openings | Replace |
| Market cheek, x -315 | Plain brick wall, 15 m | Brick cheek, stair block, door | Replace z -4127 to -4053; keep the deck's 8 m from -4135 to -4127 |
| Under 17th, x -169.3, z -4165 to -4127 | Pale open frame and a soffit at -1 m | Pale open decks, slab and beams | Replace, including the soffit |
| Top | Flat deck with board paint (the oval drive) | Plain slab to x -162, z -4056 | Keep the deck's top; drop the model's 2 triangles |
| Offices | Generic shells from OSM | `createYardsNorth`, `createYardsSouth` | Replace |
| Lower terrain | Cut to -14.8 m out to x -160, z -4053 | Feet at -15.6 m | See below |

### South tower inset

From the City scene's OSM ring for way 1078513137:

| Face | Tower wall | Deck wall (now) | Inset now | Model wall | Inset with model |
| --- | --- | --- | --- | --- | --- |
| East | x -162.0 to -162.3 | x -160 | 2.0 to 2.3 m | x -162 | 0 to 0.3 m |
| South | z -4055.9 (east) to -4057.2 (west) | z -4053 | 2.9 to 4.2 m | z -4056 | -0.1 to 1.2 m |

Move the walls to the tower, not the tower to the walls: the footprint is the mapped one, and the
Uzun+Case photograph shows the tower flush over Fowler.

### Footprint correction (placement work, not done)

1. South row: the `yards` polygon `block(-315,-4100,-160,-4053)` becomes
   `block(-315,-4100,-162,-4056)`. It drives both the flat top and the ground query.
2. North row: `block(-315,-4126.86,-160,-4100)` also moves to x -162. In the deck code x -160 from
   z -4127 to -4100 is ordinary Fowler frontage (the second run of three bays); the bridge soffit
   and pale frame are north of it, around x -170. This removes any jog at z -4100. So the change
   touches both rows' cuts and bakes. Check the bridge end by eye.
3. In `southernEdge` remove the items in the table (keep the stone faces west of Market).
4. Remove four far `fascia` lines: in the south branch `(-160,-4100 to -160,-4053)` and
   `(-160,-4053 to -315,-4053)`; in the north branch `(-170,-4165 to -170,-4135)` and
   `(-160,-4135 to -160,-4100)`. Add the garage far form's quads to the deck's distant mesh.
5. The y -14.8 m cut would bury 0.8 m of the Fowler storefronts. Lower it to -15.65 m there. The
   `banks` polygon can stay; it is already wider than the new walls.
6. Row seam at z -4100. The garage model runs from z -4165 to -4056, and the north office's outline
   is in both `brookwood-south` and `midtown-upper`. Recommended: the south row's deck instance
   mounts the garage and both offices, each whole, and both rows drop their shells. Splitting the
   garage at the seam instead would make near cost +8 draws, not +6.
7. These are terrain edits: run `pnpm data:bake` and rebuild.

## Stills: together, and today's insets

| Still | What it shows |
| --- | --- |
| [together, day](../log/lab-yards-combined/together-day.webp) · [night](../log/lab-yards-combined/together-night.webp) | Garage and both offices, High, one camera, at their mapped positions on the model's walls (x -162, z -4056). 6,899 triangles, 6 draws before shadows |
| [City today, insets](../log/lab-yards-combined/city-today-insets.webp) | Top-down, deck on, with drawn lines: the deck wall (yellow), the OSM south footprint (cyan), the Lab garage wall (white dashes, not placed) and the insets of 2.0 to 2.3 m, 2.9 m and 4.2 m |

The together view was a temporary Lab entry, removed after capture: the three High models in the
garage frame (north office at -31.5, -15.6; south at 16.7, 22.9), raised 15.6 m, camera
`(235, 135, -195) → (-12, 4, -6)`, field of view 34°. Night lights are estimated, as in each model.

## City cost, on paper

Triangles are one main-pass submission each (each deck frame was asked to draw once a frame). The
near shells and the garage far form cast shadows; shadow redraws are outside this estimate.
Nothing was timed.

| Form | Low | High | Draws | Geometry bytes, Low / High |
| --- | ---: | ---: | ---: | ---: |
| North office | 735 | 1,943 | 2 | 39,690 / 144,114 |
| South office | 902 | 3,512 | 2 | 48,708 / 259,104 |
| Garage, without its top | 536 | 1,442 | 2 | 29,052 / 108,696 (with top) |
| Deck faces removed | -132 | -324 | 0 | not counted |
| **Net, near** | **+2,041** | **+6,573** | **+6** | about +117 KB / +512 KB |
| Far: two offices + garage - deck fascia | +250 | +250 | 0 if merged | about 18 KB |

The office shells the models replace are not credited, so the net is a ceiling. The 132 is counted
from the deck code (the same formula gives the 134 triangles measured on the south row's frame,
which includes the stone faces): 76 from the south row's frame, 56 from the north's.

### Against the budgets

- **`low-atlantic-ne` (1,275,254 of 1,280,000): net -132, so 1,275,122.** This camera does not see
  the offices or the base (0 of 405 sample points each), but both deck frames draw whole. The
  condition: the offices and garage are their own meshes, culled by the frustum, as the apartments
  and Dillard's are. Merged into a deck or board mesh they would be counted here.
- **Any Low view that contains the Yards: not <= 0.** About +2,041 near, less the old shells.
- **`high-night-board` has no spare call (495 of 495).** The board view sees both offices from
  about 21 km, so their far form is what draws there; the
  [deck-on handoff](atlantic-deck-on.md) shows far meshes counting in that view (489 to 495 calls).
  Each separate office far mesh is +1 call, which breaks the row. `lab()` removes a site's shell,
  so an office with no far level would either vanish or draw its two-call near form. The choices:
  plain massing for both offices in the deck's `distant` mesh (no new call, no lit windows past
  the switch), or recover two calls elsewhere and keep the lit far forms. The first is the safer
  one. The garage far quads go into the same mesh.
- **`high-board-april`** has 30 calls spare (445 of 475). **`low-board`** has about 510,000
  triangles and 77 calls spare (1,549,902 of 2,060,000; 358 of 435), so +250 and +3 would fit.
  `low-north` and `low-zoomout` limit task time only, which was not measured.
- **`high-visit`** has a program ceiling only (98 of 100). Its opening view saw neither office;
  programs for the High brick paint are not measured.
- Far switch: offices at 1,150 m (apartments and store), garage with the deck's 1,250 m.
- The far offices are still 232 triangles against a 160 share in the
  [south estimate](atlantic-deck-south.md).

Not checked: other budget rows, phone memory, programs, shadow passes, any timed run.

## Build log

Putting the two halves together showed that the City already draws a garage there, as a bare red
frame, and that the south tower stands 2 to 4 m inside it. The Lab garage had put its walls on the
tower's own line. Swapping one for the other frees 132 triangles on Low in the one view that has
no room, because that view draws the deck's whole frame while looking the other way.
