# City shader program folding

The program-audit worktree owns the branch. The Studio coordinator owns the merge decision and the Galaxy A16 run. The base is `dbb302509` (#904), and the renderer implementation and frozen phone build are `b370955f29afa2d1700e74e646c6cd2e87d539d5`.

At High Centennial, the base, fold enabled and fold disabled used 99, 95 and 99 programs at 14:00 and 22:00. They each drew 194 calls and 3,783,276 triangles at 14:00 and 222 calls and 3,813,633 triangles at 22:00. `&perf=1&nopass=program-fold` disables both folds. The count runs left the grade pass enabled.

City shares the solid foliage mask program between four-plane DoubleSide and previously unclipped FrontSide draws. A per-material uniform preserves front-face-only coverage. Already-clipped materials continue to supply the actual boundary planes. In the PCF shadow pass, stock RGBA BackSide materials reuse the four-plane variants. The padding applies to shadow depth only. The replacement keeps Three.js's BackSide cull mode, the draw list and the original geometry. One depth material per source permits its program references to be released when the white placeholder or near world is disposed.

Each padding plane's signed distance is `worldY + 10,000,000 m`. The board uses metres, and even at y = −1 km the point is 9,999 km inside the kept half-space. The ray clipping edge and the actual scenery clip planes are unaffected. The depth draws still compile with Three's `FLIP_SIDED` for BackSide, which preserves the existing back-face rendering for FrontSide casters. The shadow capture records the Georgia State platform and MARTA tie draws at 1,092 and 20,256 triangles, respectively. The 14:00 and 22:00 shadow pairs have zero RGB difference. Neither pair shows new acne or light leaks. [Day pair](../log/programs-fold/shadow-pair-14.jpg) · [Night pair](../log/programs-fold/shadow-pair-22.jpg)

The full camera and pixel matrix, raw `__perf.programs()` captures, review logs, budget logs and frozen build are in `~/Developer/ref/codex-batch/reports/programs-fold/` on the Studio. The pixel runs use `open=centennial`, `open=bofa`, `open=ansley` or `open=board`, `t=2026-11-20T{14,22}:00:00-05:00`, `speed=0.001` and `perf=1&nopass=grade` at High and Low. The shadow stills use `cam=736,556,35,55,430`.

Copy the frozen `sim-atlanta-programs-fold-b370955f2` directory to the same path on the Air. From a checkout of main, with the Galaxy A16 connected and authorized, alternate the two views twice:

```sh
opener='/?view=city&q=low&open=centennial&t=2026-11-20T14:00:00-05:00&speed=0.001&perf=run'
board='/?view=city&q=low&open=board&t=2026-11-20T14:00:00-05:00&speed=0.001&perf=run'
node tools/device-gate.mjs --mode android \
  --dist "$HOME/Developer/ref/codex-batch/reports/programs-fold/sim-atlanta-programs-fold-b370955f2" \
  --port 5306 --output /tmp/programs-fold-a16.jsonl \
  "$opener" "$board" "$opener" "$board"
```

Phone results, other camera paths, and other weather and clock states are outside the matched still capture.
