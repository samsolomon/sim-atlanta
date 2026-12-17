# Place card: open and close (2026-12-16, for R53)

Branch `samsolomon/place-card-toggle`. Not merged, packaged or deployed; needs the coordinator's go.

- The header row toggles Time & weather; its chevron is at the right end.
- A first press outside only closes it (`web/src/ui/next/outside-press.ts`). This includes the
  app bar and camera buttons, so Menu or zoom take two taps from an open card.
- Esc uses the shell's existing handler and returns focus to the header.
- The scene word `Live trains` is now `Live`; `Timetable` and `Inferred` are unchanged.
- Release note: `web/dist` must be rebuilt and redeployed.
- Not checked: the native date picker (headless Chrome cannot drive it).

Stills: [desktop](../log/2026-12-16-place-card-desktop.jpg), [phone](../log/2026-12-16-place-card-phone.jpg).
Live data in them came through the production `/api`.
