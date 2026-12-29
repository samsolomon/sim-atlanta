# Low strip opening screens · 29 December 2026

The original rule allowed at most 5% growth at every angle. The coordinator corrected it because a percentage alone overweights a small denominator. For example, a 100,000 triangle addition to 800,000 is 12.5% but leaves substantial room. The correction addresses the design of the rule. The original failures remain recorded here.

Apply the 5% ceiling wherever the strip-on median exceeds 1,500,000. At or below that level, investigate growth above 15%. Keep every newly over-2,060,000 pose as a failure. Compare all counts at the same actual target and angles. The shared-host allowance and Low admission limits remain unchanged.

34,272 pairs. Of 24,480 comparable targets, 353 breach the original rule, 0 breach the corrected percentage rule, 0 newly exceed 2,060,000 and 2 require a cause check. The Studio report retains settled.csv with both counts and the difference at every request, including clamped targets.

## Measurement

These are pre-garage figures from #1422 against the #1419 road overlay on repin2. Clear Low at 384 × 692 and 540 m, 8 January and 8 July 2027 at 14:00 and 21:00 Atlanta. Headings every 15°, integer tilts from 20° through 70°, median of three submitted frames with the shadow map held fixed. The samples can include moving objects and changes of residency. This screens submissions. It does not predict device timing.

W-down is (1000, −6400), W-entry (1800, −6400). East uses x = 2000 at −5300, −5320 and −5590. W-up at (1000, −6900) and E-exit at (2000, −6520) clamp to −6500 on the live board. The two clamped rows are diagnostic only. Peaks can occur at different angles.

| Position | Same target | Pairs | Peak off | Peak on | Worst delta | Worst % | Over 5% | Newly over 2.06M |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Edown | True | 4,896 | 2,779,040 | 2,501,564 | +53,836 | +10.5 | 3 | 0 |
| Eexit | False | 4,896 | 2,597,054 | 2,415,288 | +176,582 | +52.1 | 2,094 | 1 |
| Ereserve | True | 4,896 | 2,785,651 | 2,766,848 | +32,315 | +5.1 | 2 | 0 |
| Eup | True | 4,896 | 2,750,556 | 2,729,578 | +32,430 | +5.2 | 4 | 0 |
| Wdown | True | 4,896 | 2,719,650 | 2,634,166 | +130,671 | +16.3 | 344 | 0 |
| Wentry | True | 4,896 | 2,592,111 | 2,524,252 | +7,302 | +1.2 | 0 | 0 |
| Wup | False | 4,896 | 2,719,650 | 2,025,699 | -270,487 | -20.9 | 0 | 0 |

## Admission savings

The Brookwood and downtown culls save **zero** against admission. Shared host stays 486,990 triangles and 58 calls. Its cover is 276,941 from the 24 placeholder index counts in coverage.node.ts, plus 59,238 reserved for the four largest east parents, 787 rim and 150,024 from session.ts for moving objects, shadow refresh and post. A reduction in submitted meshes cannot change that reservation.

- Keep every train. With three full sets, replacing the 17 distant sets at 1,664 and 32 box sets at 144 by 49 six-car sets at 64 per car would free **14,080** (98,312 → 84,232). The 8 January sample found two full morning sets and three afternoon. Only the three nearest within 900 m qualify, with 50 m hysteresis and no reserved slot for a selection. Hold the old ticket until the new renderer and tests land together.
- Keep the permanent road, including both small crossings. The tapered packet reserves 11,099 triangles. Loading all 4,441 sharp Lenox triangles only after the second host releases keeps those 4,441 out of the handover. Releasing vertex arrays is a separate byte question.
- The joined 36-slot fixture reached 15 visible cars, 5,744 triangles and six calls. The padded Float32 peak is 920,532 bytes with no host and 656,805 with Brookwood Station and R16. Use the larger value unless the shared bodies are guaranteed. Stopping submissions before the second host can remove those triangles there, but the profiles remain charged. No saving from zero alpha alone.
- Keep Armour, landmark masses and the junction fallback. Omitting them would lose visible objects. No proposed reductions are banked here.

## The original 44 at W-down

| Target | UTC | Bearing | Tilt | Off | On | Change |
|---|---|---:|---:|---:|---:|---:|
| Wdown | 2027-01-08T19:00:00Z | 30 | 21 | 599,946 | 656,808 | 9.478% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 49 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 50 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 51 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 52 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 53 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 54 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 55 | 613,173 | 646,631 | 5.457% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 56 | 635,229 | 668,687 | 5.267% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 57 | 635,229 | 668,687 | 5.267% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 59 | 687,641 | 727,801 | 5.84% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 60 | 687,641 | 729,630 | 6.106% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 61 | 687,641 | 729,630 | 6.106% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 62 | 687,641 | 729,630 | 6.106% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 63 | 687,641 | 729,630 | 6.106% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 64 | 687,641 | 729,630 | 6.106% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 65 | 635,229 | 683,432 | 7.588% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 66 | 635,229 | 684,693 | 7.787% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 67 | 635,229 | 685,133 | 7.856% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 68 | 613,173 | 663,077 | 8.139% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 69 | 613,173 | 665,003 | 8.453% |
| Wdown | 2027-01-08T19:00:00Z | 30 | 70 | 615,989 | 667,819 | 8.414% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 58 | 667,997 | 701,993 | 5.089% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 59 | 667,997 | 703,007 | 5.241% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 60 | 667,997 | 703,007 | 5.241% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 61 | 667,997 | 703,007 | 5.241% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 62 | 667,997 | 704,836 | 5.515% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 63 | 662,417 | 699,256 | 5.561% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 64 | 610,005 | 646,844 | 6.039% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 65 | 610,005 | 646,844 | 6.039% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 66 | 610,005 | 648,105 | 6.246% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 67 | 610,005 | 648,105 | 6.246% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 68 | 610,005 | 648,956 | 6.385% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 69 | 610,005 | 649,421 | 6.462% |
| Wdown | 2027-01-08T19:00:00Z | 45 | 70 | 610,005 | 650,312 | 6.608% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 21 | 560,503 | 650,819 | 16.113% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 37 | 610,005 | 642,212 | 5.28% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 67 | 678,601 | 715,007 | 5.365% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 68 | 678,601 | 715,858 | 5.49% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 69 | 678,601 | 715,858 | 5.49% |
| Wdown | 2027-01-08T19:00:00Z | 60 | 70 | 678,601 | 716,749 | 5.622% |
| Wdown | 2027-01-08T19:00:00Z | 75 | 26 | 978,777 | 1,109,448 | 13.35% |
| Wdown | 2027-01-08T19:00:00Z | 315 | 20 | 554,160 | 644,663 | 16.332% |
| Wdown | 2027-01-08T19:00:00Z | 330 | 20 | 554,580 | 592,970 | 6.922% |

## Above 15% at or below 1.5M

| Target | UTC | Bearing | Tilt | Off | On | Change |
|---|---|---:|---:|---:|---:|---:|
| Wdown | 2027-01-08T19:00:00Z | 60 | 21 | 560,503 | 650,819 | 16.113% |
| Wdown | 2027-01-08T19:00:00Z | 315 | 20 | 554,160 | 644,663 | 16.332% |

### Replays and causes

At W-down 60°/21° and 315°/20° on the winter afternoon, the original increases did not repeat. Fresh three-frame medians were 565,315 → 586,533 and 564,349 → 583,296. The strip contributed 23,294 and 19,095. The first sweep did not retain draw owners for those frames, so the larger original differences remain unexplained. Keep them on the rerun list. At 75°/26° the replay was 989,350 → 1,110,695, including +168,324 Brookwood South, +23,294 strip and −71,520 outside named rows. This is why the phone check includes the lower tilt.

## Corrected gate failures

None among matched targets. Both builds still exceed 2,060,000 at 587 matched poses. At E-exit, 210° and 64° on the winter night, the strip drew 2,074,075 at −6520 against 2,042,617 at −6500. This crosses the ceiling at different positions. It needs a repeat on the new culls.

## Device follow-up

Pair on and off on A16 at 1000,−6400,75,26,540 and the largest strip-on submission at 2000,-5320,210,70,540 on 2027-01-09T03:00:00Z. Require both median and worst frame within 5%. The Studio runs did not use the phone.
