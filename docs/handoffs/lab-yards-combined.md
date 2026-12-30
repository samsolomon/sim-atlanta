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

1. `yards` polygon `block(-315,-4100,-160,-4053)` becomes `block(-315,-4100,-162,-4056)`. It drives
   both the flat top and the ground query.
2. North of z -4100, keep the top at x -160: the 17th Street Bridge lands there. That leaves a 2 m
   lip over the model's face, which needs a soffit and edge, and a 2 m jog at z -4100. Check both
   by eye; this is the least certain part of the plan.
3. In `southernEdge` remove the items in the table (keep the stone faces west of Market).
4. In the far LOD remove the four `fascia` lines on these faces and add the garage far form's quads
   to the deck's own distant mesh.
5. The y -14.8 m cut would bury 0.8 m of the Fowler storefronts. Lower it to -15.65 m there. The
   `banks` polygon can stay; it is already wider than the new walls.
6. The north office's outline is split at z -4100 between two rows (`brookwood-south` and
   `midtown-upper`). Remove both shells when placing it.
7. This is a terrain edit: run `pnpm data:bake` and rebuild.

## City cost, on paper

Triangles are one main-pass submission each (the deck frames draw once a frame; their shadow pass
did not run on settled frames). Nothing was timed.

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
  about 21 km, so far forms are what draw there. Three separate far meshes would break the row.
  Garage far goes into the deck's distant mesh. For the offices, merge their far forms into
  Dillard's far mesh (same `atlanticFacade` shader and night uniform), or leave them out.
- **`high-visit`** (509 calls, 98 of 100 programs) and the other `open=centennial` rows: the probe
  at that opening view saw neither office. Programs for the High brick paint are not measured.
- Far switch: offices at 1,150 m (apartments and store), garage with the deck's 1,250 m.
- The far offices are still 232 triangles against a 160 share in the
  [south estimate](atlantic-deck-south.md).

Not checked: other budget rows, phone memory, programs, shadow passes, any timed run.

## Build log

Putting the two halves together showed that the City already draws a garage there, as a bare red
frame, and that the south tower stands 2 to 4 m inside it. The Lab garage had put its walls on the
tower's own line. Swapping one for the other frees 132 triangles on Low in the one view that has
no room, because that view draws the deck's whole frame while looking the other way.
