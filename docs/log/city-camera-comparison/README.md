# City camera comparison

Start from main ae73249d7 with the City strip flag off. Capture the same clear-weather camera in High day, High night and Low day, at 1200 × 750 and DPR 1. Use Dec 28 at 14:00 and 22:00 EST, with the clock paused. Each sheet has four angle rows (70°, 78°, 85°, 88° from vertical) and two orbit-distance columns (150 m and 400 m).

The City URL parser takes five camera fields, x, z, bearing, tilt and distance. It samples target height from the board. Open each place at 70°, then use the existing dev controls handle to raise the per-page cap and the existing __setView hook to place each shot. Check the actual angle, distance and target for each frame. No source edits are needed.

Compare the 12 sheets at native resolution. For each place and tier, record the first angle and distance with a visible board edge, empty backdrop, distracting blur, or an obstructed camera. Send the coordinator the report for Sam's angle choice before tuning.

Phase B will check the same views plus zoom behavior, ground clearance, Follow and the tilt slider. Use matched Low phone runs to measure the wider view against the current camera. Keep the existing shader and Low triangle ceilings.

From the repo root with dependencies, City data, Chrome and Python with Pillow installed, run after the Studio coordinator clears renders:

```sh
report=$(mktemp -d)
python3 -I ~/Developer/ref/codex-batch/perf-lock.py run --name city-camera-captures -- node docs/log/city-camera-comparison/capture.mjs "$report"
python3 -I ~/Developer/ref/codex-batch/perf-lock.py run --name city-camera-composites -- python3 docs/log/city-camera-comparison/composite.py "$report"
```

The capture script also accepts one or more place or place-and-variant names after the output directory for retakes. It starts a local Vite server and a disposable Chrome process, and closes both when it finishes. The output includes the individual stills, measured camera poses and captioned JPEG sheets.
