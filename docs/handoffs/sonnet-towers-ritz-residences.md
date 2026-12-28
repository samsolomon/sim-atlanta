# The Ritz-Carlton Residences Buckhead (Model Lab)

Refs #1228. `?view=models&v=ritz-residences` (or `/models.html?v=ritz-residences`). Lab only: no City placement.
Cherry-pick after the Waldorf commit, which holds the shared tower kit, and in the order
Ritz, Park Avenue, Paramount, Buckhead Grand (each adds a line to `landmark-scene.ts`).

![High day and night, Low day and night](../log/sonnet-towers/ritz-residences.webp)

**Photo sources:** [Peachtree view, the matched angle](https://www.aboveatlanta.com/wp-content/uploads/2016/06/Ritz.jpg) ([its page](https://www.aboveatlanta.com/atlanta-high-rise-condominiums/3630-peachtree-condos-buckhead.htm)); [dusk at the pool terrace](https://www.atlantaskyrise.com/condo/ritz-carlton-residences-buckhead-atlanta).

## Sources (linked, not copied)

- Day, from Peachtree (the massing and sharp corner): <https://www.aboveatlanta.com/atlanta-high-rise-condominiums/3630-peachtree-condos-buckhead.htm>
- Day, aerial views of the office wing and pool terrace: <https://www.apartments.com/ritz-carlton-residences-atlanta-ga/llfnkfe/>
- Dusk at the pool terrace: <https://www.atlantaskyrise.com/condo/ritz-carlton-residences-buckhead-atlanta>
- Outline: OpenStreetMap way 536724189.

**Night light seen.** I found **no reliable full-night photo** of the tower. A dusk terrace picture shows warm light in the lower floors. The night look (about one window in five lit, warm) is an estimate.

## Dimensions

- **Height 143 m** (469 ft, 40 floors): the published figure in #1228. Cross-check: 40 floors × 3.6 m = 144 m. Other listings say 34 floors. Not surveyed and no lidar used. OpenStreetMap's height tag on this outline says 65 m; the photographs put the office wing at roughly half the height or more, so I used 74 m for it.
- **Estimated** from the photographs: the office wing (74 m), shaft outline (which runs to the
  ground), balcony slots, crown (walls rising from the 133 m roof to the 143 m corner), 3 m base, pool and planting, and colours. Floor pitch 3.6 m.

## Cost

| Form | Triangles | Draws | Geometry bytes |
|---|---:|---:|---:|
| Low | 733 | 2 | 39,582 |
| High | 1,953 | 2 | 105,462 |
| Far (shared box) | 12 | 1 | 648, one buffer shared by all towers |

Floor lines follow the rows of lit bays, so none splits one (`towers.test.ts`).
No textures, no library paint and no new programs in the Lab. Colours and normals are bytes
(`compactAttributes`). City batching and the far form are not yet tried in City.

**Running total against 21,932 Low triangles** (towers so far, full form): 1,770 (Waldorf 1,037 + 733). Far forms: 24.

## Checks

`cd web && npx vitest run src/models/landmarks/towers.test.ts` and `npx tsc --noEmit -p web`.
Builder time: about 0.15 hours.

## Matched view and open points

The Lab's opening view (`¾ front`) is set by eye to the angle of the day photograph. Which real
compass direction each feature faces is **not** checked against a map or imagery: check it before
City placement. Low was rendered by day and night (bottom of the sheet above). The far form is one
box in `StaticLandmarkMaterial` with the tower's colour; it has no Lab view and is untried in City.
No `docs/build-log.md` entry was added. Some listing sites refuse scripted requests (403), so open
those links in a browser.
