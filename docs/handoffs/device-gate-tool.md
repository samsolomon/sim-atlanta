# Device gate and Studio performance queue

Owner is the `device-gate-tool` worker. Integration owner is the dispatch coordinator.
The initial implementation was `5e4707dd7`. Queue crash recovery was tightened
in `0307dce5e` without changing the on-disk protocol.

- [Device commands and Studio queue](../perf.md#device-gate-commands)
- The eleven tooling tests passed on the Studio with temporary lock paths. CI runs the same
  tests with `node --test tools/*.test.mjs`.
- The shared queue uses the existing lock directory and owner file. Legacy mkdir callers
  still exclude queued callers and can still jump the queue.
- Next action is the Studio verification batch, then the Android and Safari runs by the
  device lead. The fixture tests simulate adb and require neither device.
- Deploy needs are none. The collector takes a built dist and injects the instrumentation
  at serve time. Data staging and baking are normal prerequisites when preparing a fresh
  build for a device run.
