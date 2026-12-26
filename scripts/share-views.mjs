// The staged views that get a share picture, and the time each is taken at.

/** A view's own Atlanta time: 24-hour HH:MM, with seconds when a train is only briefly in frame. */
export const AT = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** `[page id, view]` for every view in web/src/ui/share-cameras.json. */
export function viewPages(cameras) {
  for (const v of cameras.views) if (v.at !== undefined && !AT.test(v.at)) throw Error(`${v.name}: "${v.at}" is not a time like 14:05 or 14:05:20`);
  return cameras.views.map(v => ['view-' + v.id, v]);
}

/** Minutes from the pictures' clock to the view's own time that day; 0 when it has none. */
export const offsetMin = (view, feed, clock) =>
  view.at ? (Date.parse(feed.at(view.at, view.name, { plain: true })) - Date.parse(clock)) / 60_000 : 0;
