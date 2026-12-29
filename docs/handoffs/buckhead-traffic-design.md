# Buckhead traffic and people design · 28 December 2026

Refs #1309. Branch `samsolomon/buckhead-traffic-design`, from main `94eece258`. Design only: [the plan](../plans/buckhead-traffic-people.md). No code on this branch. The far-car stills came from the test branch. No phone time.

- **Owner:** the traffic design worker, now finished. The lead owns review and the next step.
- **Price:** Low 766 triangles at the join and up to 14,544 at Phipps. High 5,792 at the join and up to 66,602 at Phipps, using the Low car body past 400 m. Draws: at most 2 at the join and 12 at a station on Low, and at most 33 on High. Memory: about 1 MB of lane heights at most, unless GA 400's interchange paths repeat. No new programs or textures planned. All totals are estimates.
- **Next:** the coordinator picks near-only or far cars (decision 5) from the test results in the plan. The test build is on `samsolomon/buckhead-far-cars-test`, never to be merged. The other five decisions are settled. PR 1 can start once the GA 400 geometry is fixed.
- **Ledger:** strip cars and people are not covered by the 150,024 lump. They need their own `street` charge.
- **Not checked:** anything timed, people and parked cars on screen, GA 400 lanes and heights, traffic signals, station entrances, and how empty Low looks.
- **Sources:** Overture 2026-11-18.0 from the pinned strip archive, and FHWA HPMS 2024 read on 28 December. The measuring scripts were throwaway and are not committed.
