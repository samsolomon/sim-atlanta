# Live camera study · Refs #1259

Stack on i285-tile-s1-retry (35f01b44f). City observes its resolved orbit after Follow. The optional strip build supplies the adapter. Default builds compile the observer out, but the source fingerprint for transport changes. Run `pnpm data:bake` and `pnpm build` together.

Run the strip study with the existing matching packet directories and `--mode camera-test` for the simulated fix. Against its local preview run `node web/scripts/tiles/live-camera.mjs http://127.0.0.1:5524 low`, then repeat with high. The test masks coverage for a drag, checks the old edge and resumption, and exercises manual takeover and lost-fix handback. Use normal study mode for the 30-stop route.

Before merge, check Low day on device with a join drag both ways, pinch through both overview thresholds, fixed-target orbit and 60 seconds of Follow with manual takeover. Further profiling and the shipping port await approval. No strip assets ship here.

Review regressions cover scene replacement, a search glide superseding a pending strip link and a same-selection stop reusing an old delay. A Graphics rebuild in the study logs the replaced scene and closes the extension until reload. Full session recreation is a shipping gate. The final transport fingerprint is `4e8e7d45060a9351`.

If downtown arterial assertions fail, check the road count before debugging the camera. The local index referenced 4,067 roads and the scene had 4,069. Regenerating the index with `pipeline/scripts/arterials.py` against the matching vignette and Overture inputs restored all 155 runs.
