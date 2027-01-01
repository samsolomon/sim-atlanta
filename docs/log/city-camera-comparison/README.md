# City viewing angle comparison

[Captioned composite](comparison.webp) · [Capture index](INDEX.md)

The four columns compare 70°, 78°, 85° and 88° from vertical. Each place has one fixed camera at a 400 m orbit. High and Low use the same clear daylight clock, December 29 at 14:00 EST. Source stills are 1200 × 750 at DPR 1.

The capture uses the existing strip-enabled station camera-test build at `1f575999e` for all three places. Buckhead requires that build because the default app has the strip flag off. The script raises OrbitControls' limit in the disposable page and moves the eye around the existing ground target. It checks the settled angle, distance and target for each frame. The app files and shipped limit are untouched.

From the repo root with dependencies, Chrome and Python with Pillow installed, run after the Studio coordinator clears renders and the perf lock list shows no timed job waiting. Set `camera_build` to the frozen camera-test app directory that includes the strip data.

```sh
report=$(mktemp -d)
python3 -I ~/Developer/ref/codex-batch/perf-lock.py list
python3 -I ~/Developer/ref/codex-batch/perf-lock.py run --name city-camera-captures -- node docs/log/city-camera-comparison/capture.mjs "$camera_build" "$report"
python3 -I ~/Developer/ref/codex-batch/perf-lock.py run --name city-camera-composite -- python3 docs/log/city-camera-comparison/composite.py "$report" "$report/comparison.webp"
```

The capture script accepts optional place or place-and-tier names for retakes. It starts an owned Vite preview and disposable Chrome process and closes both after the run. The output includes individual stills and measured eye and target coordinates. The Studio report folder `city-camera-comparison/` holds the full-size stills.
