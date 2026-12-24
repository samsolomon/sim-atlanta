# Rail kit · K1 · 24 December

Astra owns the kit on `samsolomon/rail-kit-k1` from `0f740652f`. Studio lead owns integration. Refs #1157, #1228.

[Directed fork study](../log/rail-kit-k1/paths.png). From web, `pnpm exec tsc -p scripts/rail-kit` and `pnpm exec vitest run --config scripts/rail-kit/config.ts` pass (27 tests). No production import or geometry. Both tiers add zero triangles and draws.

Next up are paired default builds and City proof after the R75 window, review triage, draft and exact-head CI. Keep the kit outside src until promotion. K2 follows K1. No B work authorised.
