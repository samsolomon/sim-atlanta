# Low North Line and Armour reservation · 29 December 2026

The Low squares owner measured the joins scratch pack 62c5a2bf on cafa2cc26 with this change. The full joined index uses 14,950 triangles of the 9,216 + 6,200 allowance. Keep the original allowance until the geometry exists, then charge all its indices, including the suffix hidden by R16. The shared ticket falls from 577,736 to 577,270 with unchanged bytes, draws and picture. This frees 466 admission triangles and saves zero rendered triangles.

| Low route | Peak admitted | Draws | Route byte peak | Largest frame during overlap or R16 | Of which shadow depth | Largest non-depth count |
|---|---:|---:|---:|---:|---:|---:|
| Spring east | 1,497,374 | 187 | 92,838,772 | 1,919,017 | 1,052,457 | 866,560 |
| Winter east | 1,460,522 | 186 | 92,815,668 | 2,099,964 | 1,082,767 | 1,017,197 |
| Spring west | 1,485,043 | 208 | 102,498,874 | 1,364,229 | 685,663 | 847,819 |
| Winter west | 1,485,043 | 208 | 102,498,874 | 1,342,869 | 676,672 | 877,696 |

The maxima can occur on different frames. Low Chrome at 1440 × 900 followed the join-budget return at x 2000 from z −6900 to −5300 and back in 10 m steps, plus R16 at x 1000, z −6400. Both east refresh peaks exceed 1.5M across passes. The 1.5M admission test checks reservations. No ceiling changed.

The bake test in web/scripts/low-way.bake.ts rejects a smaller saving for either initial host state and checks reversals. The bridge tests cover both charge orders. Typecheck and the bake guard passed, plus 97 focused tests with one skipped. Leave the visitor switch off. Run pnpm data:bake and rebuild the candidate for the final joined pack, then rerun both routes before counting the saving there. New track must be priced separately if the bake guard trips.
