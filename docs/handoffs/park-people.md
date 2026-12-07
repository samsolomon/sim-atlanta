# Park people: handoff

- **Owner:** the park-people agent (Studio, branch `park-people-east`). Coordinator: the Air City-view Claude.
- **State:** step 1 merged in [#876](https://github.com/samsolomon/sim-atlanta/pull/876), step 2 in [#880](https://github.com/samsolomon/sim-atlanta/pull/880) (`01168335`). Step 3 is in
  [#883](https://github.com/samsolomon/sim-atlanta/pull/883), checked on code head `7b3b4cfef`; later commits are docs.
- **Next:** the coordinator's go. Open question: whether the Eastside Trail should be busier than the parks.
- **Owed:** the A16 run for step 2 (URLs in #880), when the phone is connected.
- **Known over-target (not this task's to fix, coordinator 2026-12-07):** the ungated Low full board at 22:00
  reads 2,062k triangles against 2.06M, with or without park people.
- **Evidence:** [step 3](../log/ui/park-people/step3.md), [step 2](../log/ui/park-people/step2.md), [step 1](../log/ui/park-people/step1.md).
- **Switch:** `?perf&people=off` removes the park people for A/B runs.
