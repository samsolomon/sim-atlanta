# K2b · Low admission estimate, 24 December 2026

**The whole strip fits in the strip selection. It cannot be added to the R16 peak.** These are planning caps for the offline comparison. No loader or train behaviour changes here. The train and station counts below are assumptions to test against the actual selections before B1. A fifth fully drawn consist, new train pool at the handoff, overlapping R16 and full strip, or costs over the allocations require a new calculation.

## Inputs

The [5A measurements at 92b59def7](https://github.com/samsolomon/sim-atlanta/blob/92b59def7444cfa981187d86e80bd3504d98c34a/docs/log/i285-tile-pr5a/README.md) agree with the 5A worker's archived Low 30-stop candidate day trace (`5a/b/low-route-candidate-day.json`, peak reservations, including pending resources). Stops 15 and 19 admit near/r16 with shared, two parents and strip-base only. They peak at **102,581,080 bytes and 1,393,466 triangles**. Without near/r16 the largest reservation is 90,570,274 bytes at stop 12. The allowance for 2 MiB spare under 100 MiB is 102,760,448 bytes. The R16 increment may therefore be at most **179,368 bytes**, despite 106,534 triangles remaining.

Staged MARTA paths 155235 and 155198 within the strip run approximately 5.62 and 4.79 km. Counting the common trunk once gives 2.56 km from the south seam to Canterbury, then 3.07 km on Red and 2.22 km on Gold. Lindbergh to Buckhead and Lenox respectively are about 3.3 and 2.9 km by timetable distance and overlap south of Canterbury. Round up to **8 km of double track**, 16 track-km including covered approaches. The separate yard allowance below includes its lead. The North Line elevation and station faces are unresolved.

## Geometry and consists

| Low allocation | Triangles | Basis |
|---|---:|---|
| Running track, supports, parapets and lamps | 37,600 | 8,000 m × 4.7, including headroom above 2,630 per curved fixture, no far savings credited |
| Three stations | 5,400 | 1,800 each including covers and access, unbuilt |
| Armour lead, ladder, sidings and stops | 5,000 | Unbuilt, no shops or parked stock |
| Canterbury switches | 1,500 | Unbuilt |
| Four six-car trains | 56,096 | 4 × (2 × 4,188 cab + 4 × 1,412 middle) |
| **All strip** | **105,596** | **1,499,062** even against the R16 triangle peak, leaving 938 |

Six cars follow vehicle-types.json. Four simultaneous consists are an estimate from the staged schedule, using a 100 m end buffer, interpolating arrival times at the strip edges and counting overlapping trips across active services from 12 December through 16 April. This does not bound live bunching, additional ghost passes or service changes. Do not cut trains to meet the estimate.

## Residency

* **Strip selection.** Charge 49,500 static triangles at the kit's 54 bytes per triangle (three vertices with float positions and byte normals and colours). Charge the red and gold CQ400 cab and middle geometry once per colour, 1,344,000 bytes. Add 1 MiB for samples, manifests and other overhead. Total 95,635,850 bytes including the 5A non-R16 peak, **8.795 MiB spare**. The all-strip allocation of 5,065,576 bytes also fits the full 36-leaf wide view. Far uses a prefix of the same buffers, with no residency discount.
* **R16 overlap.** Keep only a 600 m continuation capped at 152,280 bytes plus 24 KiB for handoff data. Reuse the existing train pool and keep station, yard and other strip packets out of this selection. Total 102,757,936 bytes, **2.002 MiB spare**, only 2,512 bytes beyond the margin. The larger selection must wait until R16 is released. Verify that carry and all train geometry really fit this cap on both transitions. This is a proposed admission condition, still to be implemented and measured.
* **If overlap is unavoidable**, adding everything at once would reserve 107,646,656 bytes. Recover at least **4,886,208 bytes** first or change the selection. Do not count a lower draw range as freed memory.

The [tests](low-guideway.test.ts) check both byte cases and the triangle sum. They do not certify integration. Check actual encoded bytes, overlaps, ghost passes, draws and heap in B1–B3. The 5A wide selection already reserves 218 of 220 draws, so standalone lab draws cannot simply be appended. Batch into existing materials and verify draws separately.
