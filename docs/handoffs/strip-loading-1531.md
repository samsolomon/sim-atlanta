# Buckhead loading notice · 31 December 2026

Codex owns `samsolomon/strip-loading-1531`, Refs #1531. The draft PR records the reviewed
head and results. The coordinator owns review and the A16 gate. Studio evidence goes in
`reports/strip-loading-1531`. This changes only the strip-enabled web app. Rebuild for
deployment and refresh the usual transport bake for the code fingerprint.

For the A16, keep Chrome in front. Use the paired camera-test origin as the phone sees it
and the local port forwarded to Chrome DevTools. Run under the timed Studio lock.

```sh
node web/scripts/tiles/buckhead-ground.mjs "$CDP_PORT" "$APP_ORIGIN"
```

The script owns and closes two new tabs, disables their HTTP cache and applies no network
or CPU emulation. Each JSON line measures milliseconds to the strip's cover-ready event.
The first starts at the Midtown jump. The second includes navigation and City startup.
