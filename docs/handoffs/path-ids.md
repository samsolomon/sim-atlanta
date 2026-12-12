# Stable path ids (2026-12-12)

MARTA's feed of 2026-12-07 (sha256 `f6a02f3b32a1`, 2026-12-12 to 2027-04-16) renumbered every `shape_id`.
`pipeline/path-ids.json` keeps the old names by geometry; `docs/data-model.md`, "Identifiers", has the rules.

- Checked against release 47's dist: all 29 paths have identical ids, coordinates and routes; new ones are
  `marta:path:157987` (Red northbound, service of 2026-12-31 only, pinned) and `marta:path:157996` (a Red
  twin used only that day, not pinned; everyday shape 157997 takes `155242`).
  Routes and stops are identical.
- Six date-pinned tests that need MARTA trains moved from 2026-11-20 to 2026-12-18, a Friday. Assertions
  are unchanged. `follow-north` moved from 14:01 to 13:49, where the Gold train is at the same metre.
- `projection.test.ts`'s real-feed suite now skips (it covers only the feed that ended 2026-12-11); the
  synthetic calendars still pin the rules.
- When the build stops with "no shape matches pinned path(s)", MARTA changed the track: compare the new
  shape, check the code that names the id, then update the table with the printed fingerprint. `157987`
  runs only on New Year's Eve: a later feed without it will stop the build, and dropping its row is right.
- Not done: the corner word still reads Timetable before 2026-12-12, where no train runs (backlog).
