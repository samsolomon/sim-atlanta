# Low east opening admission · 30 December 2026

Refs #1309. Squares owner, branch `samsolomon/low-east-room`. The return from −5300 to −6900 peaks at 2000,−5310,0,53,540 with S2 held and S1 staging. Spring 30 March 2027 at 18:02:22 UTC, 1440 × 900, road overlay 9972984e. The limit is 1,500,000 triangles. Keep at least 500 free.

| Item | Change | Running triangles | Spare | Evidence |
|---|---:|---:|---:|---|
| Main 949490fee | baseline | 1,498,460 | 1,540 | Measured. Shared 578,356 + base 91,604 + S2 490,707 + S1 337,793 |
| Bores 58 + Canterbury 332, packed way and index | 0 | 1,498,460 | 1,540 | Already in #1483. No second credit for 466 triangles or 125,652 B |
| R16 84 m dash option | 0 | 1,498,460 | 1,540 | Held. −336 and −32,256 B in the trial, visible at 1850,−6362,270,53,540. All paint retained |
| Lab Batch 1 far only | 0 | 1,498,460 | 1,540 | Reject. All five leaves charged. 235 replace 633 with no automatic refund. Elora vanishes on near takeover |
| Low distant trees | −611 | 1,497,849 | 2,151 | Measured 92,862,458 B, 187 draws and 82 programs. Base 90,993. At most 81 of 128 at 13 each. No roof edits |
| Far Red SHORT | +218 | 1,498,067 | 1,933 | #1496 replaces #1492 price 264 |
| Far Gold | +120 | 1,498,187 | 1,813 | #1501, 2,546 near replace 120 outside the return |
| Far stations | +210 | 1,498,397 | 1,603 | #1502, 230 before assembly, 210 after packing, 27,260 B shared. The earlier 201 was 230 less the old 29 spare |
| NS | +294 | 1,498,691 | 1,309 | Rail owner, 290 emitted. Near rail absent at this handover |
| Street ends including ground | +152 | 1,498,843 | 1,157 | #1494 7c9445ec7, road +88 and terrain +64. Supersedes 179/220 |
| Plain I-85 | +472 | 1,499,315 | 685 | #1494 |
| Inner median barrier | −154 | 1,499,161 | 839 | #1494. Full paint |
| GA 13 plain | +274 | 1,499,435 | 565 | bc54a677. 248 deck + 8 ground + 18 Sidney Marcus coarse |
| Two ramp links, compact | +29 | 1,499,464 | 536 | #1499. 29 deck, 4 ground withdrawn. Full 64 instead leaves 501 |

**Reconciliation.** The old road allowance of 632 was 1,540 − 264 Red − 120 Gold − 230 stations − 294 NS, before any tree or dash cut. Add 611 trees, 46 from SHORT Red and 20 from packed stations to get 1,309. Roads on bc54a677 take 773, up 18 from 59c66609, leaving 536. With the withdrawn four ramp triangles, 777 would leave 532. Station assembly uses 230 before the dual return. Even with those 20 held, 516 remain. Hold all reserves (336 dashes, 20 alternative Red and 528 camera paint). Recheck the joined pin before publication.

**Implementation.** Sort each merged pair’s tree runs to the outside so one draw range can retain all buildings and cut either end. Low draws a fallback tree row only within 1,200 m of the target in z, so orbiting in place keeps the same rows. Charge the heaviest possible 2,400 m window after packing, including all trees even if the frustum misses them. The six counts are 1, 25, 28, 22, 31 and 21. The largest three consecutive counts sum to 81. The 47 others save 611 triangles. All vertices and indices stay resident. High, visitor geometry and near trees are unchanged.

**Deployment.** Rebuild the transport bake and app together to refresh the verified S1 bound. Use the matched strip pin. The visitor switch stays off. No change to feeds or server work.
