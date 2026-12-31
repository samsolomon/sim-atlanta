# Ground beneath the I-85 join · 30 December 2026

Refs #1461. Squares owner. This covers the terrain wedge only. Keep the Buford-Spring bridge runs separate.

R16 and East S1 share 25 ground samples from x 1800, z −6380 to −6260. Each distant row now follows the same bends as the detailed row, skipping only collinear points. The triangles fan from the opposite corner of each 40 m cell. The straight skirt stays below the lowest point in each span. The adjacent ground remains the original grid.

The first trial kept 11 bends per side and left specks. With all 14 the brown wedges are gone on the visitor path in the settled day and night views on High and Low at 1850,−6362,270,53,540. The texture still changes resolution where a sharp square meets coarse paint. Both tiers keep the existing ground meshes and materials. Both rows together require 28 more triangles and 4,256 bytes at four copies of 32 vertex and six index bytes per bend. This leaves 504 projected on the Low east ledger with compact ramps and the approved tree cut. Recheck the joined candidate.

Visitors see this change at the R16 and East S1 join even with the strip off. Run the transport bake and rebuild the visitor and strip apps. No feed, worker or pack change. The strip switch stays off. Tests cover the mesh edge, height queries, late rim installation and real far rows with CITY_STRIP_ROOT. [Low view](../log/east-s1-wedge/low.jpg)

The blocked-download case remains open. On Low at 1850,−6362,270,53,540 with both detailed rows and East S1 far blocked, white S1 meets coloured R16. A narrow brown wedge and a cut highway are visible. The white surface follows a 40 m chord. Whether the ground has a through-hole there is unproven. The extra 28 triangles to change both white rows are on hold because they would leave 476 against the 500 floor. [Blocked view](../log/east-s1-wedge/cut-matched-low-east-s1-edge-far.png)

The white neighbour can appear during normal loading or eviction as well as a failed download. While S1 is white beside coloured R16 the opening can reach about 2 m. Four local cold starts on Low at the west-facing camera showed zero frames of that pairing. A slow response can extend it.

On the rebaked rows the endpoint heights in both grids agree with the mesh at x 1800. They are −68.4 m at z −6380 and −63.8 m at z −6260. At z −6300 the grids differ by 20 cm (−65.7 m and −65.9 m). Both drawn edges and the edge queries use −65.8 m there.
