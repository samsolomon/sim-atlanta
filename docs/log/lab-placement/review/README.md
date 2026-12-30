# Buckhead review · 30 December 2026

[Opening fit and what to defer](fit.md) · [Ground checks](ground.md) · [Placement](../../../handoffs/lab-placement.md)

## Windows

[High night before and after](../night-before-after.webp)

stills kept on the Studio in the lab-placement-stills reports folder

Left is 5e679d604, right is 361493907. Same cameras and clock, 30 March 2027 at 22:02 Atlanta time. I inspected all 18 pairs at full size. The new rooms use the existing City glass shader at night, its roughly one-third lit share and its variation by room. The authored lights mix amber with ivory, with about 8% ivory in apartments and 32% in offices outside the accents. Two Alliance’s curve, Three Alliance’s base and the green Tower Place verticals remain distinct. Recessed balconies still shade some windows. Lighting is estimated. Village is unchanged.

Each tier shows **triangles / draws / extra programs / reserved bytes** for the admitted near form. No increase to any ticket.

| Tower | Camera | Low | High |
|---|---|---|---|
| 2828 Peachtree | `519,-8845,307,48,600` | 1,027 / 1 / 0 / 258,804 | 2,269 / 1 / 0 / 571,788 |
| Elora | `2263,-10612,350,48,600` | 514 / 1 / 0 / 129,528 | 1,584 / 1 / 0 / 399,168 |
| Monarch Tower | `2459,-10937,315,48,600` | 1,094 / 1 / 0 / 275,688 | 2,660 / 1 / 0 / 670,320 |
| Park Place Peachtree | `248,-8155,250,48,600` | 1,478 / 1 / 0 / 372,456 | 5,088 / 1 / 0 / 1,282,176 |
| Realm | `2098,-10281,30,48,600` | 1,296 / 1 / 0 / 326,592 | 3,966 / 1 / 0 / 999,432 |
| Salesforce Tower | `3217,-10396,22,48,600` | 372 / 1 / 0 / 93,744 | 762 / 1 / 0 / 192,024 |
| Three Alliance | `2289,-10869,128,48,600` | 482 / 1 / 0 / 121,464 | 1,768 / 1 / 0 / 445,536 |
| Tower Place 100 | `1959,-10457,42,48,600` | 592 / 1 / 0 / 149,184 | 1,338 / 1 / 0 / 337,176 |
| Two Alliance | `2278,-10743,205,48,600` | 258 / 1 / 0 / 65,016 | 798 / 1 / 0 / 201,096 |

The [84 still-route samples](revised.jsonl) peaked independently at Low 981,063 / 117 / 82 / 101,351,293 and High 1,477,847 / 174 / 96 / 217,432,161, leaving 671,647 B at the tightest High view. The strip reserves 252 B per triangle. RGB plus style and base take five bytes per vertex in place of six bytes of half-float colour. The default build matched all 492 files again with the same fixed preview JPEGs. TypeScript and focused tests passed, 56 enabled and 55 default with one enabled-only skip.

## 2828 and balconies

Low 2828, placement off and on, camera `519,-8845,307,48,600`. The lower-right diagonal is in both settled frames. The [off sample](wedge-off.jsonl) and the enabled replay each held the target for 75 additional stable frames, detail active, zero jobs and no pending or missed target. This is a pre-existing ground detail transition. Ask the ground imagery owner to inspect the boundary.

I kept the Low balcony geometry. At four triangles per repeated slab and face, restoring every row costs an estimated 504 more triangles for Elora (6 runs × 21 extra rows × 4 = 1,018 total including the current 514) and 3,152 for Park Place ((20 × 29 + 8 × 26) × 4, giving 4,630 total). Both exceed their current tickets.
