# Box truck and trailer detail (Refs #1071)

Branch `samsolomon/box-detail`, from main `ac4964d8c`. Flat faces only; no new draw, program or texture.

| Form | Triangles before → after | Limit |
| --- | ---: | --- |
| Box truck, City Low | 330 → 372 | 900 and 36 KB (13,746 bytes) |
| Box truck, City High | 730 → 794 | 4 × Low, 1,488 |
| Semi, City High | 1,624 → 1,738 | +900 per rig; the two test ceilings move 1,700 → 1,850 |

- The semi's Lab close form is unchanged but for the darker rail colour, which both forms share.
- The colour band uses the cab's paint, so it shows on the red and silver box trucks. Coloured trailers were already in City (about one in seven).
- Worst case with every truck slot drawn at once, from the slot counts in the running map: Low +1,260 triangles (30 box trucks), High +9,110 (23 box trucks, 67 semis).
- Stills are City dev-server views at 150 m, the closest the production orbit comes. The High box truck has no clear side view by day (it is under a bridge), so its side shows in the quarter view. The reference photo is linked in docs/road-trucks.md, not committed.
- `test:perf` was not run.

Stills: [150 m, all](../log/truck-boxes/city-150m.webp) · [box truck, day](../log/truck-boxes/box-day.webp) · [box truck, night](../log/truck-boxes/box-night.webp) · [semi](../log/truck-boxes/semi.webp).
