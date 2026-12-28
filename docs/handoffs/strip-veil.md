# Buckhead winter crown contact · 27 December 2026

Refs #1308. Codex prepared `samsolomon/strip-veil` on `9aee532bd` after #1342. The rebase preserved the web patch from `bdce56d13` without conflicts. The lead owns review and publication. The strip stays off in shipping builds.

[Low and High before and after](../log/seasons-near/07-contact.webp) show a 2× crop of the same 1280 × 800 camera-test build view with the stage 2 strip data. Use `?view=city&clean&east=1&eastfar=all&q=low&weather=clear&speed=0.001&t=2027-01-04T14:00:00-05:00&cam=415,-7060,0,53,540` and repeat on High. The trunk just right of the red house is the easiest to see.

Both builds already use 40% opacity and a lowered pole. City and the strip now construct the veil in the same function. City keeps six sides and the walk keeps its original shape. The strip keeps five sides. Its thin trunks have fixed heights in the packed mesh. When the winter shape needs a taller trunk, fit the veil to the actual packed tip with City’s overlap and preserve the top. Summer and the detailed trees keep their existing transforms.

| 540 m picture, identical before and after | Veils | Selection triangles | Selection draws | Rendered triangles | Programs | Textures |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 588 | 819,348 | 125 | 604,915 | 82 | 86 |
| High | 2,455 | 1,171,398 | 129 | 1,288,401 | 97 | 104 |

At the original winter camera (913, −6656), veil counts also stayed at 585 and 1,605. No join budget rerun was needed. At (1300, −7005), comparing each loaded veil’s pole against its packed trunk found 32 gaps among 448 on Low and 185 among 2,069 on High, up to 3.037 m. After fitting there were none. The smallest overlaps were 0.66 m and 0.60 m respectively.

TypeScript and the shipping build passed. The switch-off scan found zero leaks across 43 outputs in 9.6 ms. The tiles, trees, build flags and bundle scan suites passed 526 tests with one skip, including the real mesh corpus and a short, wide synthetic tree compared with City’s geometry and overlap. Refresh the normal downtown street bake before a release build, as the shared source changed. No strip packet or texture changes.
