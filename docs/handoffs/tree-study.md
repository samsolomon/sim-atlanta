# Winter tree study (#1280)

Study only. Nothing under `web/` or `pipeline/` changes, so City's build, defaults and data are
untouched. The harness is in `scripts/tree-study/` and is not wired into any package script, test or release.

## How it works

`plugin.mjs` is a Vite plugin that patches `vignette/world.ts` and `trees/rollout-city.ts` in memory
when a study server or build runs. It throws if either source has moved. `study.ts` holds the variants,
chosen with `?treestudy=`:

| Variant | Meaning |
|---|---|
| none | today's trees |
| `g` | round 1: higher crown base, visible trunk, tallest tenth as large old trees, all year |
| `n1` | round 2: `g` on bare trees only. Crowns Ansley's rollout already enlarged keep today's winter height |
| `n2` | `n1`, with a third as many large trees among the enlarged crowns and the rest 22% slimmer |

The lab-oak variants from round 1 are gone; they are in this branch's history.

## Round 2 rules

- **Season.** Each tree's bareness follows its own leaf calendar (`leafState`, offset up to 14 days).
  It rises from 0 to 1 over own days 322 to 345 and falls from 1 to 0 over 75 to 105. Trunk, limbs,
  see-through crown and remaining leaves all follow it. It is exactly 0 in between.
- **Leaves.** The last five clumps shrink or grow together instead of vanishing whole. Spring clumps
  open from nothing over 12 days, and a flowering tree's crown over 16.
- **See-through crown.** 30%. It starts at 97% leaf, hidden by the leaves, not at 35%.
- **Limbs.** They narrow to a near point with the same triangle count, on every bare tree in
  the study, because an area's trees share one limb mesh. `&taper=0` keeps today's blunt limbs.
- **Width.** A large tree's bare crown is held to about its June crown. Only its height is an estimate.
- **Kendeda walk.** Trees within 18 m keep today's limbs and 56% crown, in two extra meshes per row.

## Checks

```sh
node scripts/tree-study/exact.mjs A.json high jan a       # then n1 to B.json
node scripts/tree-study/exact.mjs --compare A.json B.json # fails if summer or a Kendeda tree differs
node scripts/tree-study/transition.mjs OUT high n1 fall   # each tree's top and width, day by day
node scripts/tree-study/dump.mjs OUT/high-n1.json high n1 # also a, g and n2, then overlaps.py OUT high
bash scripts/tree-study/batch.sh OUT "high jan n1 ansley,ansley-close"
```

Summer (days 120, 172, 200, 290 and 307) and the Kendeda trees (12 days) match today exactly on both
tiers. Not run: `pnpm test`, `pnpm test:perf`, `pnpm review`, a phone. `study.ts` is not type-checked.
`perf2.sh` (cost) and `peak.sh` (peak heap) take a plain build and a study build; run them alone.

## If it goes ahead

1. Rewrite it in `vignette/world.ts`; don't port the plugin.
2. Extend `kendeda-walk.test.ts` to compare those trees with today's.
3. Measure on the phone, in January and in late March, when leaves, limbs and
   crowns all draw and High has up to 7% more triangles than today.
4. Low drops about half of the tallest trees (`city/neighborhood-trees.ts` draws the first
   `treeLowCount`, set by `expanded_canopy.py`). That is separate work.
