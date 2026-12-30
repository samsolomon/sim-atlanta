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
| GA 13 plain packet | +248 | 1,499,409 | 591 | #1498 7e98ef7a0. Extra terrain pending |
| Two ramp links, compact | +29 | 1,499,438 | 562 | #1499 7561946e2. Full 64 instead leaves 527 |

**Projection after the tree cut.** The compact links leave 62 triangles for all remaining changes before the reserve. The full links leave 27. Do not add the 201 again. The previous 179 and 220 road-end cases including stations and rails gave 1,499,973 and 1,500,014 before our saving. No credit for optional paint grouping, roof edits, traffic, tower changes or another rail cut. Recheck all terrain, link and road deltas on the joined pin before publication.

**Implementation.** Sort each merged pair’s tree runs to the outside so one draw range can retain all buildings and cut either end. Low draws a fallback tree row only within 1,200 m of the target in z, so orbiting in place keeps the same rows. Charge the heaviest possible 2,400 m window after packing, including all trees even if the frustum misses them. The six counts are 1, 25, 28, 22, 31 and 21. The largest three consecutive counts sum to 81. The 47 others save 611 triangles. All vertices and indices stay resident. High, visitor geometry and near trees are unchanged.

**Deployment.** Rebuild the transport bake and app together to refresh the verified S1 bound. Use the matched strip pin. The visitor switch stays off. No change to feeds or server work.
