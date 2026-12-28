# Box truck and trailer detail (Refs #1071)

Branch `samsolomon/box-detail`, from main `ac4964d8c`. Flat faces only; no new draw, program or texture.

| Form | Triangles before → after | Limit |
| --- | ---: | --- |
| Box truck, City Low | 330 → 372 | 900 and 36 KB (13,746 bytes) |
| Box truck, City High | 730 → 794 | 4 × Low, 1,488 |
| Semi, City High | 1,624 → 1,738 | +900 per rig; the two test ceilings move 1,700 → 1,850 |

- The semi's Lab close form is unchanged but for the darker rail colour, which both forms share.
- The colour band uses the cab's paint, so it shows on the red and silver box trucks. Coloured trailers were already in City (about one in seven).
- Stills are City dev-server views with the camera aimed at the road deck. The reference photo is linked in docs/road-trucks.md, not committed.

Stills: [box truck, day](../log/truck-boxes/box-day.webp) · [box truck, night](../log/truck-boxes/box-night.webp) · [semi](../log/truck-boxes/semi.webp).
