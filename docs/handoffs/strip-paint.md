# Textured strip ground · 27 December 2026

[Inside Buckhead · Low daylight](../log/strip-paint/low-day-inside.webp) · [First landing](../log/strip-paint/low-day-landing.webp) · [R16 seam](../log/strip-paint/low-day-seam.webp)

Refs #1259 #1255 #1157 #1076. Codex owns samsolomon/port-qualify. The coordinator owns publication. Keep City strip off. Run pnpm data:bake and rebuild for the source fingerprint. No packet format or hosting change.

## What to inspect

Compare the frozen textured study at 1d92fa5e28ba6f528e735606fcc4026b1e975125 with the candidate. All shots use 384 × 692 CSS at DPR 2.8125, bearing 0, tilt 53, speed zero, Atlanta 13:20 and 23:00 on 20 November 2026. Rows are matched centre crops at 1600, 540, 800 and 2200 m. Inside is (200, −9300), edge is (1000, −6450). Day seam crops use 180 m at z −6495. Landing holds detail requests after the jump, with the study's settled view as reference.

| Tier | Inside | R16 edge | Additional checks |
|---|---|---|---|
| Low | [Day](../log/strip-paint/low-day-inside.webp) · [Night](../log/strip-paint/low-night-inside.webp) | [Day](../log/strip-paint/low-day-edge.webp) · [Night](../log/strip-paint/low-night-edge.webp) | [First day](../log/strip-paint/low-day-landing.webp) · [First night](../log/strip-paint/low-night-landing.webp) |
| High | [Day](../log/strip-paint/high-day-inside.webp) · [Night](../log/strip-paint/high-night-inside.webp) | [Day](../log/strip-paint/high-day-edge.webp) · [Night](../log/strip-paint/high-night-edge.webp) | [Seam](../log/strip-paint/high-day-seam.webp) |

## Candidate

Mixed Low gives the six southern cells 192 px and the other 30 cells 96 px. Camera-test accepts &packing=uniform to compare all 128. High uses 192 throughout. Near maps are 800/1152 px for the closest two and 512 for up to two additional High cells. R16 yields before near admission. One atlas and up to two banks of four maps use the existing ground material. The candidate-only GPU ceiling including mips is 40,981,848 B. Public budgets stay fixed. One block spans four cells and fits 16-bit positions. Hiding a cell writes degenerate triangles into its own index range and hides its skyline. The 5 m boundary samples of all six southern coarse meshes match detailed XYZ at all 3,720 vertices.

Use the [camera build and tests](port-camera.md), then run node web/scripts/tiles/check-paint.mjs web/dist "$OUT/camera" and the history and shots rows. The candidate diagnostic projects the original ground positions and checks the indices actually submitted. Low history gave 3,026 frames and 6,652 projected leaves with zero bare, holes or lost standbys. Low peaked at 101,695,266 B, 1,350,099 triangles and 212 draws. High stopped and return peaked at 190,678,050 B, 2,150,099 triangles and 212 draws. These are provisional selection prices. The High replacement run sampled programs on every animation frame. Its peak was 97. The prior integrated residency and High East Walk failures remain separate qualification gates.
