# Station approaches and Armour Yard

**Buckhead and Lenox here are replaced, 28 December 2026.** See [the station handoff](buckhead-stations.md). Lindbergh and Armour still apply.

**Static fixture prices only.** The triangle, draw and geometry totals come from isolated lab meshes. Shader keys and texture counts compare lab renders. The City heap and selection figures below are historical baselines. **Nothing was measured live** in City or on a phone.

[**Buckhead bridge and both walks**](../log/station-fixtures/buckhead-bridge.jpg) · [Peachtree](../log/station-fixtures/buckhead-street.jpg) · [Lenox approach](../log/station-fixtures/lenox-west.jpg) · [second entrance](../log/station-fixtures/lenox-east.jpg) · [Lindbergh cut](../log/station-fixtures/lindbergh-cut.jpg) · [NX throat](../log/station-fixtures/lindbergh-nx.jpg) · [Armour berths](../log/station-fixtures/armour-fleet.jpg) · [switch](../log/station-fixtures/armour-points.jpg) · [ladder](../log/station-fixtures/armour-whole.jpg)

27 December 2026 · Refs #1228. Astra owns the offline fixtures on `samsolomon/station-fixtures`, based on 2b5a7f999. Studio lead owns integration. Stop here for costing. No City import, flag change, relocation, bake, phone run or deployment.

## What the pictures show

Each sheet pairs the merged station study with the revised approach, or the final chord of the existing yard lead with the trial fan. High daylight and full night come first, then Low. The [cameras](../log/station-fixtures/cameras.json) record label, local target, direction from target to eye, distance in metres and vertical field in degrees. Use the normalized direction times distance, no view offset, near 3 m and far 3,000 m at 1,120 × 720. All details use a 150 m orbit. The yard overview uses 645 m. [Photographs, dimensions, lighting and survey gaps](../../web/scripts/rail-kit/references.md#street-approaches-and-minimum-yard--27-december-2026).

| Site and owner | Physical interface | What still needs solving |
|---|---|---|
| Buckhead 0/41/27 | 160 m island, two faces, 9.05 m spare per end with six centred cars. Open median between covers at z −91 and 74. Two bridge landings and Peachtree aprons. | Walks reach x ±54. The south deck ends at z 216. Both exceed a single 210 × 36 m pad. Fit the streets, walls and separate hall yields. Red stop projections 147 and 164 m south cannot set the berth. |
| Lenox 0/42/27 | 174 m island, two faces, 16.05 m per end. Doorways recessed under the vaults at z −12 and 149. Portal soffits 5.1 m above rail at −241.5 and 269.5. | The promenade reaches x 40. Price the cover separately from the platform. Preserve the east parking cut. The second arch is inferred. No shaft or connection through the office slab is claimed. |
| Lindbergh 0/40/30 | 189 m island and side platform, three physical faces, 23.55 m per end. Deck −109…41, exposed south canopies, cut returns to z 210 outside NX. | The 53 m cross section fits a 54 m pad in width only. Continue the cut beyond it. Validate the NX switches, short turns and all through paths independently of the Canterbury fork. |
| Armour 0/40/31 | Local tangent of way 429222724 ending at 4283507019, two opposed shared turnouts, three terminal roads. Two fixed six-car sets. Each berth reserves 8 m at either end. | Fit the surveyed fan to the R16 lead and both sides of z −6500. Retain the existing switch at 4283507014. Trial lengths and levels cannot substitute for the 9.9 km yard survey. |

The 70 × 90 m hall areas and 6 m track buffers are reservations. Require separate ground yields for protrusions, sample the actual terrain triangles and confirm the railhead datum, portal, road and deck clearances. All seven faces carry null service assignments. B1/B2 need surveyed stop anchors, directed paths and train ownership, with centred-door checks in each direction, reversals and short turns. Keep passenger routes out of the yard. Parked-car metadata and the lab title say illustrative. Any future pick card must carry that label. There is no new City selection UI. B3 still needs matched camera, approach, overlap, heap and A16 gates.

## Price

Geometry bytes count distinct backing buffers once per fixture. Triangles and draws count visible submissions, without culling or shadow passes. The core includes the station and its fittings or the lead, ladder, stops and yard lights. Full studies also include temporary scenery, running tracks, NX and each station's scale car. Day and night share the allocation.

| Study | Core night triangles Low / High | Core bytes Low / High | Full bytes Low / High | Full day triangles Low / High | Full night triangles Low / High | Draws day / night |
|---|---:|---:|---:|---:|---:|---:|
| Buckhead | 1,796 / 4,508 | 98,574 / 245,022 | 646,494 / 792,942 | 6,294 / 9,006 | 6,824 / 9,536 | 3 / 4 |
| Lenox | 1,800 / 4,032 | 97,200 / 217,728 | 630,216 / 750,744 | 6,336 / 8,568 | 6,552 / 8,784 | 4 / 4 |
| Lindbergh | 1,740 / 2,724 | 93,960 / 147,096 | 716,940 / 976,464 | 7,778 / 12,584 | 8,158 / 12,964 | 4 / 5 |
| Armour with stock | 928 / 3,202 | 50,112 / 172,908 | 725,352 / 848,148 | 28,748 / 31,022 | 29,036 / 31,310 | 14 / 15 |

Each core has two night draws. Low station cores total 5,336 of 5,400. **Charge the approaches too.** New context adds 552, 384 and 768 triangles respectively, bringing stations with approaches to 7,040. With the 928 yard triangles that is 7,968 against the combined 10,400 static allowance. This depends on moving 1,640 triangles from unused yard capacity or simplifying the approaches. Keep the NX and ordinary guideway charges separate. Two illustrative sets cost 672,000 bytes for shared cab and middle shapes, 28,048 triangles and 12 draws at either tier. No credit for sharing with moving stock.

With all context retained and three station scale cars removed, the night sum is **1,211,322 / 1,860,618 bytes, 38,006 / 50,030 triangles, 25 draws**. This is a conservative fixture sum, without the rest of the strip. The port estimate's separate Low and High selection peaks leave 229,347 / 1,841,040 bytes inside 98 / 208 MiB after reserve. Adding this whole sum would exceed those margins by 981,975 / 19,578 bytes. The respective 1,367,247 / 2,295,937 triangle peaks plus the studies would stay under 1.5M / 5.5M. With 218 / 220 draws already reserved against 220, standalone admission fails on both tiers. Retain only the priced continuation at R16 overlap, stage after release, reuse existing batches, price parked stock independently and repeat actual peak selection before baking.

Across all controls and all revised views, the union of Three program cache keys was identical at eight per tier and the renderer reported six textures per page. The empty Armour control uses five programs and the populated study reaches seven by reusing CQ400 and lamp programs already in the station controls. Zero new shader keys or textures across the kit. Recheck the City variants under the High 98/100 cap. The baseline HEW comparison was 450/460 MiB. Separate Low geometry, after-GC and peak readings were 198.2/210, 350/370 and 363/400 MiB. These are historical inputs. A fixture buffer sum cannot establish heap peaks or simultaneous residency.

## Deferred prices

Planning estimates only. All three need separate approval, visual references and a new measurement before placement. Assume existing materials and no new shader keys or textures.

| Deferred piece | Hours | Additional cost |
|---|---:|---|
| 247 × 139 m shop shell and doors | 6–10 | 1,800 / 4,500 triangles, 97,200 / 243,000 bytes at 54 B per triangle, up to two draws |
| Wash enclosure, railside equipment and lights | 3–5 | 600 / 1,500 triangles, 32,400 / 81,000 bytes, up to two draws |
| Changing illustrative fleet | 5–9 | Each additional visible set adds 14,024 triangles and six draws, zero extra shared shape bytes. Allow 16 KiB for a small occupancy table. Verify day, night, rush transitions, pick cards and release. |

## Repeat

From web, use the usual staged GA routes and vehicle types. Run `pnpm exec tsc --noEmit -p scripts/rail-kit/tsconfig.json` and `pnpm exec vitest run --config scripts/rail-kit/config.ts`. Both passed, 161 tests in 14 files. The budget test prints control and fitted counts. Start `pnpm exec vite --config scripts/rail-kit/config.ts --host 127.0.0.1 --port 5584 --strictPort`. Open `/?view=models&dev&clean&whole&q=high&kit=fit&site=buckhead`, substitute `lenox` or `lindbergh`, or use `&kit=armour` in place of the kit and site. Try `&before`, `&night=1`, `q=low` or the yard's `&mirror`. Only the dedicated dev configuration installs these fixtures.
