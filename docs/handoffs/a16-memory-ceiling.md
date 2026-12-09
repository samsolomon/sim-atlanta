# A16 memory-ceiling experiment

Owner is the `a16-memory-ceiling` worker. The coordinator owns the phone sweep and
interprets each axis independently.

- [Exact Air commands, setup and output](../perf.md#a16-memory-ceiling)
- [Desktop proof](../log/a16-memory-ceiling/desktop-proof.json) and
  [six-step transcript](../log/a16-memory-ceiling/desktop-transcript.jsonl)
  verify 8 MiB each of GPU buffer and texture storage, fourfold pixel count
  at `pr=2`, isolation from production assets and preservation of the
  pre-existing Chrome target.
- [Tooling unit output](../log/a16-memory-ceiling/unit-tests.txt). Local
  `pnpm test` and `pnpm build` passed in an untimed Studio batch.
- The tool leaves production code and existing Chrome tabs alone. It tests independent
  geometry, texture and backing-store pixel pressure on the same Low view.
- Physical GPU residency is driver-managed. Results bound this application, and the
  separate WebGL context in the same renderer may differ from pressure from other tabs.
- Run the sweep on the Air after building and freezing `web/dist`. Allow about 60 minutes
  for three staircases per axis, with 40–80 minutes typical and a longer tail near timeouts.
- Deploy needs are none. A built dist and the matching local data are needed for a sweep.
