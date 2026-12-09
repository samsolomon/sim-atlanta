# Device gate and Studio performance queue

Owner is the `device-gate-tool` worker. Integration owner is the dispatch coordinator.
Tooling head `805518e8` passed Studio verification for [PR #902](https://github.com/samsolomon/sim-atlanta/pull/902).
The shared queue is compatible with the earlier Studio copy at `0307dce5e`.

- [Device commands and Studio queue](../perf.md#device-gate-commands)
- [All 15 tooling tests passed](../log/device-gate-tool/unit-tests.txt) on the Studio.
  Queue tests used temporary paths and exercised both acquisition orders against the old
  wrapper. CI runs the same tests with `node --test tools/*.test.mjs`. Studio `pnpm test`
  and `pnpm build` passed after restaging the stale square-board data and running
  `pnpm data:grade` and `pnpm data:bake`.
- The shared queue uses the existing lock directory and owner file. Legacy mkdir callers
  still exclude queued callers and can still jump the queue. Pass `--timed` for exclusive
  runs. Untimed runs share three slots once the timed queue drains.
- [Chrome summary](../log/device-gate-tool/desktop-summary.jsonl) and
  [desktop still](../log/device-gate-tool/desktop.jpg) show the pinned Low Bank of America
  Plaza opener at 14:00. Camera query is
  `/?view=city&q=low&t=2026-11-20T14:00:00-05:00&perf=run&open=bofa` on
  `http://device-gate.test:5306`. Chrome reported an insecure context and the SHA-256
  fallback was active. It posted 60 FPS, ready at 1,133 ms, and its largest frame gap
  was 183 ms. These figures verify the collector on desktop. The separate
  [Orca browser run](../log/device-gate-tool/orca-timeout.jsonl) posted a phase
  checkpoint and timed out after `city:data`.
- Next action is the Android and Safari runs by the device lead. The fixture tests
  simulate adb. The Studio has no attached test phone for this task.
- Deploy needs are none. The collector takes a built dist and injects the instrumentation
  at serve time. Data staging and baking are normal prerequisites when preparing a fresh
  build for a device run.
