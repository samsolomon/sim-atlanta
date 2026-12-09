# Bounded full-board ground audit

Owner is the ground-audit tooling worker. Integration stays with the coordinator.

The solver retains 400 distinct deepest 8 m sites, matching the previous output cap.
It counts every penetration and preserves per-layer counts, depth histograms and each
layer's deepest hit. The CLI adds CDP deadlines, reports its phase and mounted boards,
and retries a failed tier once in a fresh Chrome at the same step. Completed tier
results are written after each success when `--out` is set.

[Verification](../log/ground-audit-bounded/verification.json) covers the 0.5 m full board
in private native headless Chrome. Both solver versions used the same main scene at
`ce0c34d4`, data, camera and viewport. Low observed JS heap peak fell from **4,090.4
MiB** at renderer crash to **422.0 MiB**, with 65,639,249 penetrating samples and a
completed run. The actual CLI completed Low in 17.6 s. The peak is the largest V8
heap value observed at a GC boundary or in the before/after CDP metrics.

High completed on both solvers with identical counts across all 208 board/layer
rows and identical 400 deepest sites. Downtown had 3,799,488 samples and 275,357
penetrations, and King Memorial had 845,559 samples and 66,273 penetrations.
These are audit observations, not an assertion that there are zero ground defects.

To reproduce with the Dev server running, use
`pnpm audit:ground --url http://127.0.0.1:5173 --q low --mode native --out /tmp/audit.json`.
The default mode remains SwiftShader. East-row readiness scope is unchanged and was
outside verification. No scene budgets apply. For the next release, run
`pnpm data:bake` before rebuilding `web/dist`. The bake fingerprints include the
changed terrain source, so an older bake would cause visitors to rebuild in the browser.
