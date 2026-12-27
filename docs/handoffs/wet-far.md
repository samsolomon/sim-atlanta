# Wet ground across the Buckhead join · #1309

Codex owns `samsolomon/wet-far`, code `fe3bd6cd3`, including `origin/main` at `4e86dc17e`. Separate from #1306. A trial merge with #1312 at `38c0ab53e1e3` conflicted only in the build log. Keep both entries. Lead pushes. Stage the usual downtown transport bake (`pnpm data:bake`) and rebuild the web app. Strip defaults remain off.

City passes eased rain to the east and R16 far maps and, in a candidate build, to the strip bridge. Existing land and mass materials take the same linear multiplier as the near ground. The bridge registers materials during upload and removes them on disposal. The atlas and shared masses enter the Set once each. A slot loaded in rain inherits the last value before publication. No changes to shaders, geometry, draws, textures, admission or packet formats.

## Evidence

Local originals, scripts, per-shot camera and material JSON and logs are under `reports/wet-far`. The camera candidate used the pinned port-camera input. November 8, 2026 at 14:00 EST, autumn, looking north at 53° tilt. Night is 22:00. Rain 0.75 gives 0.775 linear RGB, clear 1 and storm 0.7. The stills compare identical poses within each pair. All tiers and distances retained those multipliers within 0.001.

- [Rain with detailed R16](../log/wet-far/detail-rain.webp) and [clear control](../log/wet-far/detail-clear.webp) at (1000, −6495), 540 and 150 m.
- [Rain with far R16](../log/wet-far/far-rain.webp) and [clear control](../log/wet-far/far-clear.webp) at (1000, −6525), 540 and 150 m. Both sides used to stay dry there.
- [Storm and night rain](../log/wet-far/storm-night.webp) on Low, both sides of the handoff. Lightning held off to compare steady illumination.
- The original probe incorrectly looked for children in the external budget charges. A separate live check of the published groups at (1000, −7070) found the shared masses, atlas and both private children at 0.775 on each tier. The first probe timed out after its captures.
- Final focused tests passed 99, with one optional pinned-index case skipped. Type check and ordinary app build passed. The camera candidate build passed before the Ponce correction. A browser mutation removing both City calls left two R16 and two strip materials dry, versus none on the branch (`mut.log`). No timed work on this branch.
- The separate L3 cache check did not reproduce the suspected defect. DowntownWorld cached 45 entries for 59 current Lambert mesh references, the same 44 distinct materials on both tiers. All 80 World instances sampled on each tier had zero missing materials in rain. Results in `reports/seasons-far/after-*-wet-*.json`.

## Ground measurement

The trees in the 53° High pose obscure most of the boundary. For the [ground comparison](../log/wet-far/ground.webp), shift to (945, −6499), bearing 0°, tilt 20° after clamping. Compare exposed grass on either side of the boundary in the same 1440 × 900 captures. At 540 m the strip and detailed host rectangles are (736,375)–(768,407) and (664,456)–(696,488). At 150 m they are (826,344)–(878,390) and (720,474)–(772,520). Coordinates start at the top left and exclude the last pixel. Linearise sRGB before averaging Rec. 709 luminance. The initial estimate of 1.29 was the material ratio 1 / 0.775. Actual rendered ratios include lighting, grading, rain and land colour. The same pixels are used before and after.

| Tier and orbit | Rain before, strip / host | Rain after, strip / host | Rain ratio before → after | Clear ratio before → after |
|---|---|---|---|---|
| Low 540 m | 0.20787 / 0.13667 | 0.13600 / 0.13733 | 1.521 → 0.990 | 0.956 → 0.956 |
| Low 150 m | 0.20633 / 0.14330 | 0.13740 / 0.14356 | 1.440 → 0.957 | 0.896 → 0.897 |
| High 540 m | 0.20842 / 0.13884 | 0.13612 / 0.13809 | 1.501 → 0.986 | 0.956 → 0.954 |
| High 150 m | 0.20980 / 0.14496 | 0.14116 / 0.14563 | 1.447 → 0.969 | 0.895 → 0.897 |

Low storm at 540 m went from 1.805 to 0.995. The underlying change in resolution, terrain and canopy density is still visible. No claim of a seamless join.

## Elapsed builder time · Atlanta, 27 December 2026

L2 estimate 1.5–3 hours and S3 estimate 2–3 hours plus 1–2 hours for proof. Shared setup and code 10:41–10:44, tests and capture scripts 10:44–10:46, untimed verification and image comparisons 10:49–10:57. Elapsed times rounded to minutes. Work overlapped the #1306 timing window for lightweight editing only. Western entry integration and 20 replacement far-side captures ran 10:57–11:00. Both tiers now show a live strip child alongside the atlas and far R16 at −6525. Review correction and verification ran 10:59–11:02. Lead to review the head before any push.

## Review

Claude flagged the Ponce City Market night meshes on `73163bdaf`. They include the tower brick and roof during the day. The new test failed on their initial wet shade before the fix. All five now take the rain multiplier at creation and on changes, with their emissive intensity preserved. This change affects east S6 only. The strip and R16 comparisons above remain applicable.

Ordinary City in rain confirmed S6 visible and all five diffuse multipliers at 0.775 on Low and High, with zero daytime emission. See `reports/wet-far/east-next-{low,high}-day.{png,json}`. Use the ordinary dev build, force all far rows and offset the camera as in `east.mjs`. Direct targeting at 3000 m mounted detailed S6 and the strip candidate capped the all-rows request at four east rows, so neither earlier probe reached this far model. Total elapsed builder time was about 21 minutes (10:41–11:02), including overlapping checks.
