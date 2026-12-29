# Tacoma, remodelled surfaces

Refs #1071. Study, photo links, stills, cost and known differences: [road-tacoma.md](../road-tacoma.md). Follows [tacoma-2026.md](tacoma-2026.md), whose dimensions, axles and solved cameras are kept.

- **Scope:** Model Lab only (`/?view=models&v=midsizePickup`). No City or traffic change.
- **Price:** High 2,428 triangles (87.1 KB), Low 680 (25.1 KB), City form 422 (14.7 KB). One draw a form, no new programs or textures. City and visitors: zero.
- **Changed:** a new mesh with the flares, lamps and grille built in. The previous branch's additions to the shared car shell are gone, so `car-body.ts` matches main.
- **Tyre:** 265/70R17 from the study, not the brief's 265/65R18. The radius is 0.401 m either way.
- **Dashes over the far bed rail:** these came from the tailgate lip's open front edge. It is closed, with a test.
- **Deploy:** shipping the new Lab model needs a web rebuild and redeploy of `web/dist` (the Worker serves the existing assets until then); no data build. Visitors see no change in City.
- **Waiting on:** the coordinator's look at the sheet, then the Codex review run by the lead.
- **Gap:** no lit night photo, so night lighting is illustrative.
