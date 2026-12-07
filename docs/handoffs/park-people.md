# Park people: handoff

- **Owner:** the park-people agent (Studio, branch `park-people-east`). Coordinator: the Air City-view Claude.
- **State:** step 1 merged in [#876](https://github.com/samsolomon/sim-atlanta/pull/876), step 2 in [#880](https://github.com/samsolomon/sim-atlanta/pull/880) (`01168335`). Step 3 is built, in a draft PR,
  **not performance-checked**: the check job waited two hours for the Studio perf lock and was stopped.
- **Next:** a Studio window of about 75 minutes for timings, stills, S6 memory and `test:perf`
  (the commands are in the draft PR). Then mark it ready for the coordinator's go.
- **Owed:** the A16 run for step 2 (URLs in #880), when the phone is connected.
- **Known over-target (not this task's to fix, coordinator 2026-12-07):** the ungated Low full board at 22:00
  reads 2,062k triangles against 2.06M, with or without park people.
- **Evidence:** [step 3](../log/ui/park-people/step3.md), [step 2](../log/ui/park-people/step2.md), [step 1](../log/ui/park-people/step1.md).
- **Switch:** `?perf&people=off` removes the park people for A/B runs.
