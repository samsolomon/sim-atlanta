# Search basics (#1075), replaces PR #667

Branch `samsolomon/search-basics`.

- Homepage title and description, og and twitter text in step; `<noscript>` text pointing to `/about`.
- `/about` keeps its address and has a canonical. The menu's About row is a link; a plain click opens the panel.
- `scripts/share-pages.mjs` builds the `/s/<id>/` pages (tags matched by name, failing unless each is found
  once) and `dist/sitemap.xml`, which lists `/`, `/about` and the neighbourhood pages (not `/s/view-*`). Test: `tools/share-pages.test.mjs`.
- `web/public/robots.txt` is new. The live one is Cloudflare's comment-only Content Signals text, served
  because the origin has none; per Cloudflare's docs, ours replaces that standalone text.

Open: a bare `/s/<place>/` address opens City's default view unless the place is in the eastern strip
(`eastShareCamera` in `web/src/ui/share.ts`). Not changed here.

Deploy needs a rebuild of `web/dist` (`pnpm build`); no `pnpm data`.

## Live checks after deploy

- `curl -s https://atlanta.solomon.io/ | grep -E '<title>|description|noscript'`: new title and text.
- `curl -s https://atlanta.solomon.io/s/midtown/ | grep -E '<title>|canonical|og:'`: one Midtown title and canonical.
- `curl -s https://atlanta.solomon.io/about | grep canonical` returns `https://atlanta.solomon.io/about`, status 200.
- `curl -sI https://atlanta.solomon.io/sitemap.xml`: 200, XML; its URLs answer 200 without a redirect.
- `curl -s https://atlanta.solomon.io/robots.txt`: the `Sitemap:` line is there (Cloudflare may prepend text).
- Submit the sitemap in Search Console.
