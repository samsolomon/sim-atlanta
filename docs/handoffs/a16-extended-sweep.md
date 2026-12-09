# A16 extended memory sweep

Owner is the device-gate tooling worker. The coordinator runs and interprets the
phone sweep on the MacBook Air.

Geometry, texture and JS heap accept up to 768 MiB. The heap axis keeps ordinary
double-element arrays on V8's managed heap and verifies that the arrays still
contain the requested payload. The recommended total heap comes from a live CDP
heap reading, alongside the City's own reported heap. A killed heap tab can reflect
V8's renderer limit or system memory pressure.
Buffer, texture and pixel pressure remain separate.

The runner stops a repeat when an in-run sample reports less than 60 MiB of
MemAvailable or Chrome confirms the owned tab crashed or closed. A `cliff` record
names that step and reason and includes the available memory and latest GPU and
renderer PSS readings, with nulls where those readings were unavailable. A timeout
without either signal remains inconclusive. The runner can continue with later
repeats after closing its target. If it cannot verify cleanup, it ends the sweep
after writing the cliff evidence.

From this check-out on the Air, with the local scene data staged, an authorized
A16 attached and Chrome open in the foreground:

```sh
pnpm build
memory_dist=$(mktemp -d)
cp -R web/dist/. "$memory_dist/"
node tools/a16-memory.mjs --dist "$memory_dist" --port 5306 \
  --axes geometry,texture,pixels,heap \
  --steps-mib 0,64,128,192,256,320,384,448,512,576,640,704,768 \
  --pixel-ratios 1,1.125,1.25,1.375,1.5,1.625,1.75,1.875,2 --repeats 3 \
  --output /tmp/sim-atlanta-a16-768.jsonl \
  '/?view=city&q=low&t=2026-11-20T14:00:00-05:00&perf=silent&open=bofa' \
  > /tmp/sim-atlanta-a16-768-summary.jsonl
```

`sim-atlanta-a16-768.jsonl` holds raw telemetry and the axis summaries.
`sim-atlanta-a16-768-summary.jsonl` holds the shorter stdout transcript.
Use a fresh filename for each sweep. Allow about 2 to 2½ hours for all 144 possible
steps at roughly one minute each. Early cliffs shorten the run and repeated
timeouts can extend it. There is no Studio lock wrapper on the Air.

The change is local tooling. It adds no production draws, programs or allocations.
