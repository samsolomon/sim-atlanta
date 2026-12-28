# Buckhead skyline pairs

[Matched 540 m views](../log/skyline-pairs.webp)

On the Armour and Resurgens strip `d19c259c`, 35 populated leaves become 16 pairs and three singles. An empty neighbour leaves one single. The other two span 1,640.7 m together at the join, beyond 65,535 steps of 25 mm. They keep independent draws. No new strip bake or packet format is required. Rebuild the app and its data proofs. Normal builds keep the strip off.

## What gets counted

The opening reservation covers every input plus CPU and GPU copies as before. Pairing writes each signed or unsigned attribute into the final array and reindexes directly. Only the X origin changes. The ledger releases one draw per successful join at publication. No geometry byte or triangle credit is taken. A wider future packet falls back to independent draws. Each frame uses the original bounding spheres and published atlas visibility to select the first, second or both index ranges. With neither visible the mesh is hidden. These skylines do not cast into the sun map.

## Untimed Studio comparison against 9fd95200c

Use a camera-test build with the paired strip, without the distant masses cut. Run the spring routes from `web/scripts/tiles/join-budget.mjs` at 1440 × 900 with the clock at 2027-03-30T18:02:22Z and speed 0.001. Settle at bearing 0, tilt 53 and orbit 540 m. West lands at (1000, −6400) over R16. East returns to (2000, −6900) after S2. In each case all 25 successive frames gave the same calls and triangles before and after. Only draws changed in the ledger.

| View | Resident draws | Peak draws | Resident triangles | Resident bytes | Programs | Frame calls | Frame triangles |
|---|---:|---:|---:|---:|---:|---:|---:|
| Low west | 209 → 193 | 220 → 204 | 1,471,124 | 98,285,140 | 83 | 71 | 1,444,112 |
| Low east | 125 → 109 | 199 → 183 | 814,097 | 63,638,808 | 82 | 31 | 200,574 |
| High west | 212 → 196 | 220 → 204 | 2,421,819 | 187,030,585 | 98 | 88 | 3,270,637 |
| High east | 125 → 109 | 162 → 146 | 1,038,890 | 105,694,304 | 97 | 37 | 274,524 |

Both Low stills matched pixel for pixel with grain held. High west had 534 pixels with a channel difference above 25 out of 1,296,000, mostly among trees. Two original loads differed by 509 above the bottom 80 rows. High east had 997 such pixels, all in the bottom toolbar. The control had 998 there. The High comparisons show small variation across loads.

At 100 orbit stops per tier, the active ranges agreed with the original unpaired spheres and mounted children in all 3,200 pair checks. The sweep included 540 m, 8 km, a reversal and a return to the join. Every half appeared. Both tiers had 50 checks with at least one half replaced by detail. The tests in `skyline.test.ts` also exercise eviction, overflow and exact packed coordinates.

## When the saved draws actually show up

[Whole strip at 8 km](../log/skyline-wide.webp) uses `cam=1500,-8600,0,53,8000`. Both tiers went from 110 to 94 resident draws. The captured Low frame went from 76 to 60 calls with 353,155 triangles and 82 programs. High went from 92 to 76 calls with 1,758,178 triangles and 97 programs. All channel differences above 25 were in the bottom toolbar. These Studio measurements give no phone timing or heap clearance.
