# Low east-row admission · Refs #1608

R91 (`321d3b964`) reproduced the fault in July and December. The full-board run settled with R16, moved from (400, −6100) through (2300, −6100) to (2300, −4500) in 75 s, then held the destination. In July S2 was in from 99.14 to 121.55 s and R16 returned at 134.81 s. In December those times were 102.17, 123.92 and 138.06 s. Both finished on S3's far form. Clocks were July 14, 2026 at 14:00 EDT and December 29, 2026 at 14:00 EST.

Desktop July reproduced the four refusals at 73.289, 73.443, 80.927 and 88.782 s after navigation. S3 asked for 20,971,520 bytes, 470,000 triangles and 52 draws each time. Available admission room was:

| Refusal | Bytes | Triangles | Draws | Other near charge | Renderer programs |
| --- | ---: | ---: | ---: | --- | ---: |
| Bytes | 20,500,895 | 193,242 | 58 | S1 + S2, R16 out | 81 |
| Triangles | 34,349,519 | 451,023 | 83 | S2, R16 out | 81 |
| Bytes | 240,283 | 11,147 | 6 | R16 reserved | 81 |
| Bytes | 1,552,007 | 151,001 | 21 | R16 mounted | 82 |

The Driver reserves before the build queue grants a turn. On Low with strip active, Show full board still requests R16, and the mosaic visits it first. R16 reserved 0.5 ms after S2 released and 0.3 ms before S3 retried. R16's full-board hold also bypasses the refused-neighbour check. Without R16 or other near rows, the fixed bill is 50,605,397 bytes, 672,684 triangles and 104 draws. S3's peak fits with 31,183,531 bytes, 357,316 triangles and 64 draws to spare. Low car triangles yield in admission. Programs are a renderer count.

## Fix plan against #1596

1. Give the row under the target first claim on Low. Have SquareMosaic pass the latest camera target and existing explicit destination to the strip Driver. Give the current row its claim before its first refusal. Use the explicit destination to order preparation for a move. Check the claim before any managed row reserves, and again when queued work takes its turn. Respect genuine prerequisites and explicit train seeks. The turn queue already ranks work by destination, but the Driver reserves before a turn is taken. A full-board or look-ahead request for R16 must defer while its charge would consume room for the camera row.
2. Let the Driver use the Selection ledger to test the target peak against the current charges and against the smallest permitted state. Use one shared admission calculation, including the Low street triangle allowance. Reclaim optional detail and yield far rows with ready backing, one at a time, until the peak fits. Keep jobs charged through drain. Include validated peak growth in this check. If another target still exceeds the limit at minimum residency, record the binding cost and preserve its backing until the target's staging or geometry is reduced.
3. Hold the claim through mount or a genuine target change. Reuse the existing seam reversal margin and confirm eviction permission at handover. Once the camera row mounts, admit background detail only alongside its resident cost. If optional detail is still draining, retry on the ledger change with the latest target. A stationary visitor should get sharp ground without another gesture. Keep the existing coloured far and white backing transitions and the existing retry path for fetch failures.
4. Guard the existing detach and rail handover with complete-consist coverage. Keep the track-owning row until shared or far track can carry the entire consist, or until the last car clears the seam. Keep the camera claim while waiting. Extend the Crescent and Norcross seam checks in brookwood-through.test.ts to cover the real swap order. The current test produces fewer than nine Crescent cars with strip rail disabled, so verify nine cars with unclipped endpoints on both sides of R16 during the swap.

The draft regression fails because S3 stays out after four refusals (bytes, triangles, bytes, bytes). Make it pass, then show S3 mounting and remaining mounted on both eastwalk clocks. Repeat the normal starts, direct links, a deliberate return to R16, and short reversals at S2/S3. Check the #1596 stand-alone row and S7 dependencies. Capture matched renders and verify existing Low bytes, triangles, draws and renderer-program limits.

**Plan reviews · 2027-01-01.** Architect review added the pre-reservation check, retained the drain rule and required complete track coverage before the handover. Product design review kept the backing visible during the wait and made stationary recovery and seam reversals acceptance checks.
