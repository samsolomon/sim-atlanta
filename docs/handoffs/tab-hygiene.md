# Device gate tab cleanup

2026-12-23. The tab-hygiene worker owns the branch. The Studio coordinator owns device verification and merge.

- Android device gate now creates and closes its own Chrome DevTools target for each URL. Open Chrome on the A16 before the next gate and re-measure the baseline under the running-browser conditions.
- The A16 memory sweep uses the same cleanup and checks the target's current URL before closing it.
- For manual Safari gates, open a fresh tab for each URL and close it when that run ends.
- The remaining browser helpers in `tools/` and `web/tests/` use private Chrome processes with PID-scoped cleanup. No additional shared-browser opener was found.
- Run `node --test tools/*.test.mjs` for the fake endpoint coverage. On the next A16 gate, check that the pre-existing tabs survive and the gate leaves no run tabs.
- Cleanup failures preserve posted run data in the summary and optional JSONL. When cleanup recovers a lost connection, the device gate reuses the live connection for later URLs.
