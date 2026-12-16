# Key row for solid and outlined Map trains (follow-up to #1018)

**Change.** Key has a "Trains on the Map" group with two swatches drawn from the Map's capsule
in city-rail blue (`trainRows` in `web/src/ui/next/panel.ts`; test `panel-key.test.ts`).

**Wording.** "Solid = live position" is not strictly true, so the Key says "live feed". A solid
train is MARTA rail at the real present, but it is placed between reports (its card says
`Inferred`, about 40 s behind); a raw unsnapped one can be `Reported`. The streetcar and Crescent
are always outlined, as is MARTA rail on a changed clock, with the feed down, or past the last
published date (inferred). The row names the Map because City uses outlines for trains under
ground. `docs/data-model.md` (Colour) now says the same.

**Note.** The swatches are both city-rail blue. On the Map the streetcar uses a lighter blue
and the Crescent violet.

**Stills** in `docs/log/ui-key-trains/`. **Deploy:** `pnpm build` only. Not checked on a real phone.
