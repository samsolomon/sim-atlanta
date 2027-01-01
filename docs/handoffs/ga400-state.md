# GA 400 today · 1 January 2027, release 91 · Refs #1244, #1309

**GA 400 is already open.** Buckhead was switched on for visitors in release 86, and the road came with it. Release 91 is live now. What is missing is traffic, night light and a few repairs.

**New since release 88.** Release 90 brought a new road pack (strip index `8b9ecacd`), and release 91 serves the same one:
- **The black line at the I-85 merge is gone** on High, by day and night, and its lane dashes are back (#1589). It was a crack up to 3 cm wide between the two roads.
- Ramp columns (#1542), bank lamps (#1595) and plain I-85's piers (#1599) stand on the ground. One pier edge still clears it by 13 cm, which was accepted (#1607).

The stills and the cost table below are from before that pack. Joined with City, it adds at most 56 triangles on Low and no draws or programs. Low's worst pose is now 1,494,762 triangles.

![GA 400 on release 87, by day, Low left and High right](../log/ga400-state/built.jpg)

## What is built
- The main road from I-85 to the north edge of the map (z −11300), with the Red Line in its median, walls, guards, lane lines and piers.
- The ramps to I-85 and at Lenox Road. I-85 and GA 13 are drawn too: in full on High, with a plain deck on Low and at a distance.
- Decks for Lenox Road, Peachtree Road and Bynum, and the tunnel under the Financial Center. All 13 crossings on the list in `tile_gate.json` are drawn.

Low keeps a simple form of the whole road loaded, so it never disappears.

## What is still off
| Part | Why |
|---|---|
| Cars on GA 400 and I-85 | Only in test builds, on High. Cars dissolve in the open road at x 1820 (#1484). Low has no version yet. |
| Street cars crossing the Midtown line | Only in test builds (#1557). |
| Lamp light on the road at night | High only, draft #1442, left for after the opening. Low has none. |

Cars on the ramps were left out by decision (#1309).

## What Sam sees today
Open [Lenox Road](https://atlanta.solomon.io/?view=city&cam=2020,-10910,30,55,300) or [the I-85 interchange](https://atlanta.solomon.io/?view=city&cam=2815,-7484,65,72,595). The road is complete and continuous on both tiers, and **empty**: no cars on the highway, and none on the Lenox Road and Peachtree Road decks.

![No highway cars, and the faults at the I-85 merge](../log/ga400-state/missing.jpg)

The lower pair shows [the merge with I-85](https://atlanta.solomon.io/?view=city&cam=2702,-7170,22,45,180) as it was on release 87. Release 90 repaired both faults on High.

## Cost at the worst pose
All of City and Buckhead together, measured on main `3a2f94fef` (the commit release 88 was built from) with the live road, at 1440 × 900. Each figure is the highest of a spring day and a winter night run.

| | Low | Limit | High | Limit |
|---|---:|---:|---:|---:|
| Triangles | 1,494,706 | 1,500,000 | 2,533,977 | 5,500,000 |
| Draws | 214 | 220 | 218 | 220 |
| Programs | 83 | 83 | 98 | 98 |
| Strip memory, MiB | 97.7 | 98 | 191.7 | 208 |
| JS heap after clean-up, MiB | 352 | 370 | 443 | 460 |

- **Where:** Low's triangles peak on the way back north at x 2000, toward z −6900. Every other peak is at `1000,-6400,0,53,540`. Both are at the Midtown line, not on GA 400.
- **Settled on GA 400** the most was 875,121 triangles and 120 draws on Low, and 1,256,965 and 159 on High (11 close views, by day).
- **The road's own share** is at most 16,308 triangles, 1 draw and 2.3 MiB on Low, calculated from the pack. High adds the detailed I-85 and GA 13, which I did not price separately.
- **Limits:** triangles, draws and strip memory are the strip's own caps. The program limits are those of its checks; High's hard ceiling is 100. The heap limits come from `test:perf`, which I did not run.
- **Two warnings.** Before clean-up the heap reached 703 MiB on Low and 1,018 on High in these runs. That is not the `test:perf` peak (400 on Low), so it is no pass or fail. Low also draws over 1.5M triangles for single frames in Midtown when shadows redraw (#1574).

## What is missing to finish it
1. **Small road repairs (#1607, #1597).** Two thin seam slits, a Low merge dash partly under the pavement, the 13 cm pier edge and the northbound split line. They wait for the next road pack.
2. **Highway cars (#1557, #1484).** The plan is agreed (#1591) and High is next: cars must carry on past x 1820. High has 2 draws and no programs spare. Low has 5,294 triangles, 6 draws and no programs spare, so its cars need room found first.
3. **Street cars over the decks.** Their routes stop about 130 m from the middle of each deck. The two west lanes at Lenox Road wait in #1536.
4. **Night:** #1442 for High, and a decision for Low.
5. **Sharp road meeting soft paint:** #1463 and #1517. The GA 13 end (#1559) is merged and live in release 88.

**Next:** 2 on High. 1 goes with the next road pack.

**Not checked:** night, a phone, a moving drive, and the decks against street photos.

**How:** the stills are the exact release 87 files served locally, clock held at 1:00 PM, clear sky. Peaks: `web/scripts/tiles/join-budget.mjs`, all 8 runs passed. Docs only: nothing to bake or deploy.
