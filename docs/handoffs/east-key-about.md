# Key and About lines for the eastern strip (release 53)

Branch `samsolomon/east-key-about`. Do not merge without the coordinator's go.

- `web/src/ui/next/panel.ts` (`eastCopy`): one Key note, an About section "The eastern strip" and four
  credit rows. They show only when `eastRowsOn` is true (`?east=1`, streaming, a Midtown-board view),
  so a default visitor isn't told about places they can't see. Without it, Key and About HTML is
  identical to main's at desktop and phone width.
- Tiers: heights from an OSM height tag are used as mapped; floor counts and Overture estimates are
  inferred; defaults are illustrative. Ground, drawn track height and tree crowns are inferred. Trail
  lamps and panels, Hulsey cars and containers and most night lighting are illustrative. Nothing on the
  strip is `reported`.
- If the east strip's sources change (Overture release, elevation tiles), update `eastCopy`.
- Left out: the plan's Key line "White areas aren't loaded yet" (white areas also exist without the flag).
- Stills: `docs/log/east-key-about/` (`desktop-key`, `desktop-about`, `phone-key`, `phone-about`).
- Deploy: a rebuild of `web/dist` only. No `pnpm data`, no `data:bake`, no worker change.
