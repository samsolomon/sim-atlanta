# R87 · Manual camera across loading sections

Live 31 December 2026 at 19:07 Atlanta time. The release coordinator reported
1,035 matching live files, Worker `f4231c3e-357c-4837-9886-aae51552078e`,
rollback R86 `aaaf75a9`. [#1556](https://github.com/samsolomon/sim-atlanta/pull/1556)
ships [#1460](https://github.com/samsolomon/sim-atlanta/issues/1460).
Manual drag and inertia cross internal loading boundaries. The outer edge and
Follow rules remain. B eases eye and target together over 250–900 ms of motion,
limiting the vertical step after a slow frame. The ground itself is unchanged.

**Compare-squash PASS.** B `ce0eefb22` and main `179fbfe7d` share tree
`0098dc96721dbf71b5a5f6c3b8ba0af4d7c76f9c`. The two local build manifests
matched byte for byte, 1,037 entries each, SHA-256
`e2bf4a81c8a8009f5ce7aee6e02b363a5e6c2e14d8d87da9f0f8eecc64bc705c`.

## A16 Low

384 × 692 CSS px, 220 px gestures, 490 m orbit, 45° tilt. The harness delayed
responses until the fling settled. A (`1d385fa82`) recorded 32 passes and two
height checks for inspection in the 34-row table below. B repeated the four
arrivals here. Times run from releasing the response to mounting detail.

| Arrival | A peak step m | B peak step m | B height change m | B steps | B arrival s | B drag / fling / loaded control m |
|---|---:|---:|---:|---:|---:|---|
| R16 → strip | 8.053 | 0.944 | 27.700 | 64 | 1.81 | 60.56 / 60.49 / 60.42 |
| S1 → strip | 5.320 | 0.934 | 18.300 | 48 | 1.78 | 60.56 / 60.49 / 60.48 |
| R16 → S1, fresh | 0.245 | 0.244 | 1.848 | 18 | 1.91 | 60.56 / 60.49 / 60.43 |
| Downtown → King | 0.079 | 0.095 | 0.449 | 8 | 1.10 | 60.56 / 60.52 / 60.46 |

All four B arrivals passed. Horizontal drift was at most 0.002 m. The two
northbound publication gaps were still 576 and 596 ms. The original B S1
step was 0.438 m. A fresh fling started with R16 mounted after Low evicted
it on the drag. The S1 control stayed inside the destination.

### Release checks and exceptions

1. **S3 → S2 north.** From `2450,-4740,0,45,490`, drag and reverse each
   travelled 60.56 m. B flung 60.52 m and R86 60.53 m. Both settled 19.52 m
   beyond z −4900 and made zero S2 ground requests in 105 s.
2. **Adjacent east rows.** A crossed S1 → S2 and S2 → S1 with 60.56 m drags
   and 60.50 m flings in both directions. Detail arrived in 2.11 and 1.64 s,
   with maximum steps of 0.179 and 0.243 m respectively.
3. **S4 → S5 south.** From `2450,-3650,0,45,490`, drag, reverse, fling and
   three further flings ended at z −3098.76 on both builds. Both retained S4
   201.24 m inside S5 with zero S5 requests in 105 s. Drag and fling each
   travelled 60.56 m.
4. **Summerhill failure.** After HTTP 503 the camera remained free. Drag,
   fling and loaded control travelled 60.56 / 60.52 / 60.44 m. Retry mounted
   in 5.27 s, horizontal drift 0.000 m, rise 0.213 m over ten steps, peak 0.046 m.
5. **North edge.** Drag and fling stopped at z −11300 after 24.00 and
   24.01 m. The return travelled 60.46 m.

Rows 1 and 3 passed the R86 (`29809b096`) comparison only. Neither showed a
successful detail swap. [#1572](https://github.com/samsolomon/sim-atlanta/issues/1572#issuecomment-8268633547)
tracks both. The harness logged requests before delaying them. A mounted
partner can stay within 300 + 150 m. The traces alone cannot identify a
refused reservation. The Air also retained coarse S5 for 38 s just inside
the boundary and loaded S6 on a farther drag.

**Air desktop gate.** The coordinator reported a pass for the outer edges,
failure handling and runs slowed 4× and 8×. The phone figures above are
separate from those desktop checks.

### A detail table

Source reports under `reports/air-manual-pan-1556-<head>/phone-flings/` are
`partial.md` for A and `results.md` and `R87-phone-gate.md` for B.
Travel columns give drag / fling / loaded control in metres. Arrival columns
give seconds / horizontal drift m / absolute height change m / peak step m ×
step count. An asterisk identifies a fresh fling. Folder names identify traces.

| Row | Check | Travel m | Control | Arrival s / XZ / Y / step × count | Evidence |
|---|---|---|---|---|---|
| downtown → auburn | pass | 60.56 / 60.51 / 60.48 | loadedFling | 3.52 / 0.0 / 0.262 / 0.055 × 9 | auburn |
| south-band → east-s10 | pass | 60.56 / 60.5 / 60.42 | loadedFling | 5.29 / 0.0 / 0.61 / 0.154 × 8 | band-s10 |
| midtown-upper → brookwood-south | pass | 60.56 / 60.48 / 60.45 | loadedFling | 5.58 / 0.0 / 0.154 / 0.041 × 12 | brookwood-south |
| brookwood-south → brookwood-station | pass | 60.56 / 60.48 / 60.44 | loadedFling | 4.1 / 0.0 / 1.107 / 0.275 × 11 | brookwood-station |
| r16 → east-s1 | pass | 60.56 / 60.49 / 60.44 | insideFling | 1.67 / 0.001 / 1.848 / 0.245 × 17 | east-s1 * fresh/east-s1 |
| king → east-s10 | pass | 60.56 / 60.48 / 60.41 | loadedFling | 6.18 / 0.0 / 0.37 / 0.08 × 8 | east-s10 |
| summerhill-north → east-s11 | pass | 60.56 / 60.51 / 60.45 | loadedFling | 4.1 / 0.0 / 2.461 / 0.487 × 9 | east-s11 * fresh/east-s11 |
| brookwood-station → east-s2 | pass | 60.56 / 60.5 / 60.43 | loadedFling | 1.96 / 0.0 / 0.922 / 0.183 × 9 | east-s2 |
| brookwood-south → east-s3 | pass | 60.56 / 60.5 / 60.44 | loadedFling | 2.16 / 0.0 / 1.229 / 0.291 × 9 | east-s3 |
| midtown-upper → east-s4 | pass | 60.56 / 60.51 / 60.44 | loadedFling | 3.97 / 0.0 / 0.167 / 0.048 × 8 | east-s4 |
| midtown-central → east-s5 | pass | 60.56 / 60.5 / 60.43 | loadedFling | 2.5 / 0.0 / 0.164 / 0.034 × 8 | east-s5 |
| midtown-south → east-s6 | pass | 60.56 / 60.5 / 60.43 | loadedFling | 7.85 / 0.0 / 1.551 / 0.306 × 7 | east-s6 |
| north-band → east-s7 | pass | 60.56 / 60.5 / 60.44 | loadedFling | 3.89 / 0.0 / 0.583 / 0.126 × 7 | east-s7 |
| north-corner → east-s8 | pass | 60.56 / 60.51 / 60.43 | loadedFling | 4.98 / 0.0 / 1.174 / 0.241 × 8 | east-s8 |
| auburn → east-s9 | pass | 60.56 / 60.51 / 60.43 | loadedFling | 3.67 / 0.0 / 0.378 / 0.106 × 8 | east-s9 |
| king → auburn | pass | 60.56 / 60.49 / 60.42 | loadedFling | 3.58 / 0.0 / 0.343 / 0.072 × 8 | king-auburn |
| downtown → king | pass | 60.56 / 60.51 / 60.45 | loadedFling | 0.98 / 0.003 / 0.449 / 0.079 × 11 | king |
| midtown-south → midtown-central | pass | 60.56 / 60.49 / 60.44 | loadedFling | 3.0 / 0.0 / 1.808 / 0.531 × 12 | midtown-central |
| north-band → midtown-south | pass | 60.56 / 60.49 / 60.48 | loadedFling | 2.64 / 0.0 / 1.853 / 0.47 × 10 | midtown-south |
| midtown-central → midtown-upper | pass | 60.56 / 60.48 / 60.42 | loadedFling | 3.9 / 0.0 / 0.416 / 0.098 × 10 | midtown-upper |
| midtown-south → east-s7 | pass | 60.56 / 60.5 / 60.44 | loadedFling | 5.95 / 0.0 / 0.563 / 0.121 × 7 | mt-s7 |
| downtown → north-corner | pass | 60.56 / 60.49 / 60.43 | loadedFling | 2.49 / 0.0 / 0.359 / 0.099 × 12 | north-corner |
| downtown → north-band | pass | 60.56 / 60.49 / 60.47 | loadedFling | 2.42 / 0.0 / 1.068 / 0.31 × 12 | north |
| r16 → strip | inspect | 60.56 / 60.49 / 60.44 | loadedFling | 1.73 / 0.002 / 27.7 / 8.053 × 12 | index/r16-strip |
| brookwood-station → r16 | pass | 60.56 / 60.49 / 60.45 | loadedFling | 10.43 / 0.0 / 2.631 / 0.777 × 6 | r16 |
| east-s1 → strip | inspect | 60.56 / 60.49 / 60.43 | loadedFling | 1.95 / 0.001 / 18.3 / 5.32 × 13 | index/s1-strip |
| south-corner → east-s10 | pass | 60.56 / 60.5 / 60.43 | loadedFling | 2.47 / 0.0 / 0.436 / 0.087 × 9 | s10-corner |
| downtown → south-corner | pass | 60.56 / 60.51 / 60.45 | loadedFling | 3.62 / 0.0 / 0.339 / 0.084 × 11 | south-corner |
| downtown → south-band | pass | 60.56 / 60.49 / 60.46 | loadedFling | 2.98 / 0.0 / 1.578 / 0.341 × 12 | south |
| strip → r16 | pass | 60.56 / 60.51 / 60.43 | insideFling | 28.06 / 0.0 / 0.518 / 0.153 × 8 | strip-r16 |
| strip → east-s1 | pass | 60.56 / 60.51 / 60.44 | loadedFling | 12.61 / 0.0 / 0.095 / 0.017 × 14 | strip-s1 |
| south-band → summerhill-north | pass | 60.56 / 60.49 / 60.43 | loadedFling | 6.6 / 0.0 / 1.936 / 0.511 × 11 | summerhill |
| east-s1 → r16 | pass | 60.56 / 60.48 / 60.45 | insideFling | 10.76 / 0.0 / 0.0 / 0.0 × 0 | west-1 * fresh/west-1 |
| east-s11 → summerhill-north | pass | 60.56 / 60.53 / 60.46 | loadedFling | 5.55 / 0.0 / 0.298 / 0.088 × 10 | west-11 |
