# Live camera study · Refs #1259

Stack on i285-tile-s1-retry (35f01b44f). City observes its resolved orbit after Follow. The optional strip build supplies the adapter. Default builds compile the observer out, but the source fingerprint for transport changes. Run `pnpm data:bake` and `pnpm build` together.

Run the strip study with the existing matching packet directories and `--mode camera-test` for the simulated fix. Against its local preview run `node web/scripts/tiles/live-camera.mjs http://127.0.0.1:5524 low`, then repeat with high. The test masks coverage for a drag, checks the old edge and resumption, and exercises manual takeover and lost-fix handback. Use normal study mode for the 30-stop route.

Before merge, check Low day on device with a join drag both ways, pinch through both overview thresholds, fixed-target orbit and 60 seconds of Follow with manual takeover. Further profiling and the shipping port await approval. No strip assets ship here.
