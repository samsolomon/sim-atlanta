# Park people: handoff

- **Owner:** trail-density worker (Studio, worktree `park-people`, branch `park-people-trail-density`).
- **State:** step 1 merged in [#876](https://github.com/samsolomon/sim-atlanta/pull/876), step 2 in [#880](https://github.com/samsolomon/sim-atlanta/pull/880) (`01168335`). Step 3 is in
  [#883](https://github.com/samsolomon/sim-atlanta/pull/883), merged at `0671ad5f`. The
  [trail density follow-up](trail-density.md) is on code head `756539e85`.
- **Next:** coordinator review of the trail-density follow-up.
- **Owed:** the A16 run for step 2 (URLs in #880), when the phone is connected.
- **Known over-target (not this task's to fix, coordinator 2026-12-07):** the ungated Low full board at 22:00
  reads 2,062k triangles against 2.06M, with or without park people.
- **Evidence:** [step 3](../log/ui/park-people/step3.md), [step 2](../log/ui/park-people/step2.md), [step 1](../log/ui/park-people/step1.md).
- **Switch:** `?perf&people=off` removes the park people for A/B runs.
