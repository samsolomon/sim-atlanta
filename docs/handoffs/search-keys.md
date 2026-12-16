# Search from the keyboard (design audit R51, finding 5)

Branch `samsolomon/ui-search-keys`, for release 53.

The field is now a combobox and the results its listbox (`web/src/ui/next/search-keys.ts`):
Up/Down highlight a row with focus kept in the field, Enter picks it (else the first), Escape
closes and keeps the text, Tab goes from the field into the rows and on to the radio button, and
focus moving elsewhere closes the list. Pointer behaviour is unchanged. `keyboard.ts` now also
calls `preventDefault` on an Escape it consumes, so a search field's own Escape cannot clear the
text and reopen the list.

Tests: `web/src/ui/next/search-keys.test.ts` (key mapping) and `web/tests/search-keys.test.ts`
(desktop and phone sheet in Chrome; both fail without the fix; CI skips them).

Stills: `docs/log/search-keys/desktop.jpg`, `phone.jpg` (Map, pinned clock).

Not done: typed text still stays in the field after the list closes (noted in the audit, not in
its direction); no screen reader or real phone check; City view and dark theme not captured.
Finding 12 (narrow phone search field) is untouched.
