# A16 tab close verification

2026-12-23. Sol owns the tab-verify branch. The codex-lead coordinator owns integration.

- The Android device gate and A16 memory sweep share verified cleanup. The helper checks both target lists and retries a close once if Chrome still lists an owned target.
- If `/json/list` fails, cleanup uses the browser WebSocket and reports the HTTP listing failure after the close attempt. A verification poll that times out preserves the last observed lingering IDs.
- Ownership comes from the create reply or the unique run marker. An unmarked empty target with no create reply cannot be attributed safely. The fake endpoint exercises both a lingering HTTP entry and a marker visible only through the HTTP listing.
- Run `node --test tools/*.test.mjs` to reproduce the cleanup checks. The next device gate can confirm the behavior on Chrome 159.
