# Low winter trees at distance · 27 December 2026

Refs #1332. Codex tried the existing centre leader in the browser on `samsolomon/winter-leader` at main `844a0014c`. **Stop here on cost.** There is no live code change to publish. The lead owns any decision to reopen the trial.

## What the camera showed

[Ansley Park](../log/winter-leader/ansley.webp) · [Morningside](../log/winter-leader/morning.webp)

Use ordinary City on Low at 1440 × 900, DPR 1, clear, 4 January 2027 at 14:00 and 22:00 EST, speed 0.001. Cameras use `1128,-4347,-162,48` and `2800,-4400,0,48` with the orbit in each caption. Approach from 640 m to get the near form at 700 m. Low switches out past 800 m and back in at 680 m. The 700 m columns share one unchanged near frame.

The current geometry stores the centre leader last. The trial selected vertices 144–167 with `setDrawRange`, enabled the existing limb mesh and disabled its shadow. A second trial selected vertices 96–167 for the leader and two lateral limbs. These are the same triangles that would be placed first for a production implementation. No mesh, material or texture was added. The single leader reaches the crown but leaves a visible change from seven branches to a spike.

## Draw cost

The table counts submitted triangles and draws across the full frame, with the bare limb selection alone in parentheses. The baseline has zero limb triangles and draws at distance. A second capture after the area loads settled repeated the switches in one session. The selected meshes participated in the colour and foliage mask passes.

| Low at 850 m | Current | Leader | Leader and two limbs | Programs |
| --- | ---: | ---: | ---: | ---: |
| Ansley Park | 1,515,850 / 82 | 1,597,642 / 94 (+81,792 / 12) | 1,761,226 / 94 (+245,376 / 12) | 82 |
| Morningside | 621,415 / 37 | 648,247 / 41 (+26,832 / 4) | 701,911 / 41 (+80,496 / 4) | 82 |

Even the cheapest option added 5.4% at Ansley and 4.3% at Morningside. At Ansley, 5,112 trees × eight triangles × two passes accounts for the full difference. The first Ansley pair had 1,561,728 and 1,643,520 triangles with the same delta. The original scene has different totals as other rows settle.

TypeScript and the 232 focused winter and tree tests passed on the unchanged code. Summer stays as shipped. No timed performance gate or phone run was requested from this worker after the triangle stop. No limit changed.

[The 799 m to 801 m switch and the three-limb alternative](../log/winter-leader/switch.webp) show the remaining pop. At night at 1200 m, the settled Ansley pair went from 1,331,720 triangles and 77 draws to 1,406,840 and 91. Morningside went from 600,097 and 41 to 626,929 and 45. Both held at 82 programs. The first night captures were still loading, so the sheets use the repeat after settling. The investigation took 0.05 builder-hours.
