# Studio perf lock aging

Owner is the `perf-lock-aging` worker. The dispatch coordinator owns integration and
updates the Studio's shared wrapper after merge.

The queue keeps the existing directory names, leases, kind marker and ISO owner
timestamps. New untimed tickets carry an optional `aging` marker that older wrappers
ignore. Older timed tickets retain their place. An aging-aware untimed ticket that has
waited over 20 minutes has priority over later aging-aware timed tickets. Processes
already running a wrapper without aging still acquire according to their old rules.

- [Queue commands and status format](../perf.md#studio-performance-lock)
- Checks run with `node --test tools/*.test.mjs` and `pnpm test`. Queue fixtures use
  temporary paths and advance a fake clock.
- Next action after merge is updating the shared copy from main. No application
  build, data rebuild or deployment is required to use the new wrapper.
