/**
 * Close a surface on a press outside it, and eat that whole press: nothing behind (a train tap,
 * a map drag, a double-tap zoom) may act on it. The decision is made on pointerdown, at the
 * window's capture phase, because City and the Map act before a click exists.
 */

/** The rest of a press, as the browser reports it for mouse and touch. */
const REST = ['pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu'];

export function closeOnOutsidePress(o: {
  /** The window: it hears a press before anything on the page does. */
  on: EventTarget;
  open(): boolean;
  inside(path: EventTarget[]): boolean;
  close(): void;
}) {
  let eating = false; // the current press is being eaten
  let swallowed = false; // it was eaten, even after its click
  let before = false; // so was the one before it
  let startedInside = false;
  const eat = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const listen = (type: string, run: (e: Event) => void) => o.on.addEventListener(type, run, { capture: true, passive: false });
  listen('pointerdown', (e) => {
    const p = e as PointerEvent;
    // A second finger belongs to the press already under way.
    if (!p.isPrimary) return void (eating && eat(e));
    before = swallowed;
    startedInside = o.inside(e.composedPath());
    // Other buttons turn or pan the camera; they are not a click or a tap.
    eating = swallowed = p.button === 0 && !startedInside && o.open();
    if (!eating) return;
    eat(e);
    o.close();
  });
  for (const type of REST) listen(type, (e) => { if (eating) eat(e); });
  listen('click', (e) => {
    // A keyboard or scripted click (detail 0) is never part of the press, even when the press
    // ended without one of its own. A key pressed mid-press changes nothing.
    if (!eating || (e as MouseEvent).detail === 0) return;
    eating = false;
    eat(e);
  });
  // A quick second tap pairs with the eaten one: it still clicks, but must not zoom.
  listen('dblclick', (e) => { if (swallowed || before) eat(e); });
  /** The last press began inside: a release outside it is not a click outside. */
  return { startedInside: () => startedInside };
}
