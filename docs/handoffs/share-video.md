# Share clip (#1281)

The main link can carry an 8 s clip; see [share-video.md](../share-video.md) for the release commands.

- Approved clip: `curve`, 2,702,359 bytes, SHA-256
  `6b0f4c4e2b7f1b379b122b65de20c279f32a17fdc863ca7b50c6fde1fca723c6`. Kept outside git with the release
  files. For the next release, pass that file as `SHARE_CLIP`.
- Cloudflare's static files ignore range requests: they answer 200 with the whole file. The Worker
  answers them for the clip in a commit of its own, which can be reverted if that is not wanted.
- Playback in Messages and Discord can only be tested at a public address.
