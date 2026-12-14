# Season row

The winter-art worker owns `season/toggle`, stacked on `season/summer` (PR 977). The coordinator owns the merge. Retarget to the branch below, then to `main`, before each base merges. Plan: `docs/season-plan.md` on `season/plan`.

**Release:** no bake or data step beyond winter's.

**How it works:** `seasonChoice` in `web/src/landscape/season.ts` picks the day the scenery is dressed for (3 April, 14 July, 8 November, 15 January). The clock, sun, weather and trains keep the real date. City links carry `?season=`; Auto adds nothing. Back to now clears the pick. The row is hidden in Map view.

**Evidence** in `docs/log/season-row/`: the expanded panel on desktop and two phone sizes, Map view, one camera in each season, close-ups Auto against Spring, and the 29 share-preview cameras on Auto before and after.
