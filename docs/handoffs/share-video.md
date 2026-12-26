# Share clip (#1281)

The main link can carry an 8 s clip; see [share-video.md](../share-video.md) for the release commands.

- Approved clip: `curve`, 2,702,359 bytes, SHA-256
  `6b0f4c4e2b7f1b379b122b65de20c279f32a17fdc863ca7b50c6fde1fca723c6`. Kept outside git with the release
  files. For the next release, pass that file as `SHARE_CLIP`.
- Cloudflare's static files ignore range requests: they answer 200 with the whole file. The Worker
  answers them for `/previews/share-*.mp4`, reading only up to the end of the range asked for. The
  four commits that do this can be reverted together.
- That Worker (route and handler) must be deployed once before the first release with a clip. After
  that a new clip needs only `web/dist`: the mp4, `_headers` with `X-Clip-Bytes`, and the pages.
- An upload without `X-Clip-Bytes` silently goes back to reading the whole file for every range. After
  each deploy, check for that header and read Cloudflare's own CPU time. On a local Worker script time
  is 1.2 to 2.5 ms per request, against 1.4 to 2.4 ms when it read the whole file; the command and the
  table are in [share-video.md](../share-video.md).
- Playback in Messages and Discord can only be tested at a public address.

## Open question: the Five Points name in search

The new Five Points picture is titled "A train near Five Points" and is taken at 14:05:20. The same
name now appears in the app's search, but the app opens at the visitor's own time, so the entry
promises a train that need not be there. Two ways to settle it:

- keep the old name in search, and title only the share picture this way; or
- accept it.

Nothing has been changed for this yet.
