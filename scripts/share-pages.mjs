// The /s/<id>/ entry pages and the sitemap, built from the finished homepage (share-previews.mjs).
const site = 'https://atlanta.solomon.io';
const escape = text => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

// Each tag is found by what it is, not by the homepage's wording, and must be there exactly once.
function replaceTag(html, pattern, value) {
  const found = html.match(new RegExp(pattern, 'g'))?.length ?? 0;
  if (found !== 1) throw Error(`Share page: expected one match for ${pattern.source}, found ${found}`);
  return html.replace(pattern, (_, before, after) => before + value + after);
}

export function sharePage(template, { id, name, cam }) {
  const title = escape(name + ' · Sim Atlanta');
  const url = `${site}/s/${id}/`;
  const image = `${site}/previews/${cam ? id : 'default'}.jpg`;
  return [
    [/(<title>)[^<]*(<\/title>)/, title],
    [/(<link rel="canonical" href=")[^"]*(")/, url],
    [/(<meta property="og:url" content=")[^"]*(")/, url],
    [/(<meta property="og:title" content=")[^"]*(")/, title],
    [/(<meta name="twitter:title" content=")[^"]*(")/, title],
    [/(<meta property="og:image" content=")[^"]*(")/, image],
    [/(<meta name="twitter:image" content=")[^"]*(")/, image],
  ].reduce((html, [pattern, value]) => replaceTag(html, pattern, value), template);
}

// Match the bare neighbourhood routes in eastShareCamera. Other pages open the default view.
export function sitemap(pages, barePlaceMinX) {
  const places = [...pages].filter(([id, { cam }]) =>
    !id.startsWith('view-') && cam && Number(cam.split(',')[0]) > barePlaceMinX);
  const paths = ['/', '/about', ...places.map(([id]) => `/s/${id}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `  <url><loc>${site}${path}</loc></url>`).join('\n')}
</urlset>
`;
}
