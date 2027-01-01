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

## First step on main

Low's Driver exposes `cameraClaim` for the #1596 backfill gate. The current row claims admission while absent, until it mounts, its load fails, or the camera leaves. SquareMosaic checks admission before starting a managed row and again at its queued turn. Driver checks before reserving and before growing a reservation. Pinned dependencies can proceed.

If the claimed row is refused, Driver uses the existing Low ledger to wait for room or yield one backed row at a time. When the ticket changes and the claim fits, it retries the latest view even if the camera has stopped. Eviction permission is checked again after the backing is shown. The 40 m reversal margin keeps a freshly mounted partner through short moves back across the seam.

City gives Brookwood the painted track alignment before disposing detailed R16 rail. If the alignment is unavailable, the detailed row stays while a Crescent or Norcross car still needs it. The seam tests cover complete consists through that order.

The existing byte, triangle and draw limits apply. Release needs the usual production build and a fresh bake, since the transport and ground fingerprints changed.
