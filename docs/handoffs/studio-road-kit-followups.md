# Handoff: row 1 follow-ups on today's board

Branch `samsolomon/row1-followups`, off main after #796. Owner: road-kit agent. Deploy: `pnpm data:bake` + rebuild + redeploy.

- Done: Hill Street junction box (south band ramp 949953909); 38964506's cut end capped and its left parapet run to the slid corner (`steepEnds` guard in `opens`, `transport.ts`).
- Not done: Shirley Clarke Franklin junction (the ramp joins along its street, near-parallel, `junctionBox` returns null: not small). The long point is the 26-degree geometry, not a bug: asked the coordinator whether to dress it (current) or end square when row 1 can't mount. The speckle did not show as a measurable flicker in my 150 m frames either side (noise floor equal), so the cap is a plausible fix, not a proven one.
- Checks: geometry hash of every mesh base vs branch (one mesh, +24 vertices, both tiers); lint:roads passes both tiers, only south-band moves; 10-camera pixel compare at threshold 40: controls 0 to 0.001%.
- #793 adds three entries beside this one in `JUNCTIONS`: merge main after it lands.
- Stills: `docs/log/ui/road-kit/row1-followups/`.
