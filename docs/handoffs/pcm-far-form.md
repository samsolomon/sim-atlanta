# PCM far form (task_1f6abcdd8f9f)

Branch `samsolomon/pcm-far-form`. `city/ponce-city-market-far.ts` draws Ponce City Market's far form
in `city/east-far.ts`, in place of the 13 baked masses of row S6. Detail is in
`docs/landmarks/ponce-city-market.md`, "Far form in the east strip"; stills in `docs/log/pcm-far-form/`.

- Views: `/?view=city&east=1&cam=2730,-1900,-65,70,700` (my reconstruction of Sam's view) and
  `cam=2900,-1750,-59,72,900` (about 1.5 km).
- The coordinator's view, looking north from the BeltLine: `cam=2540,-1905,-20,71,300` (stills 9 and 10).
  PCM is top left and its top is cut off; a reframed shoot was dropped because the perf lock queue was hours long.
- `test:perf`: only `low-east-walk-april` and `-july` failed, a known failure on main.
- PR #987.
- No pipeline rerun: the far file is unchanged. It needs a rebuilt `web/dist` and the release's usual
  `data:bake` (the downtown street bake covers all of `web/src`).
- Left: the white placeholder still shows the old boxes. Other landmarks in unbuilt east rows are
  still one colour per part. The near model's holiday tent and roof plant are not in the far form.
