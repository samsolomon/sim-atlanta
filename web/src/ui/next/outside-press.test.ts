import { describe, expect, it } from 'vitest';
import { closeOnOutsidePress } from './outside-press';

// Node's EventTarget runs listeners in the order added, as the window's capture phase runs before
// the page's: the card's first, then a stand-in for the scene behind it.
function setup() {
  const target = new EventTarget();
  const card = { open: true, inside: false };
  const press = closeOnOutsidePress({
    on: target, open: () => card.open, inside: () => card.inside, close: () => (card.open = false),
  });
  const seen: string[] = [];
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'touchstart', 'touchend', 'click', 'dblclick'])
    target.addEventListener(type, () => seen.push(type));
  const send = (type: string, init: object = {}) => {
    const e = Object.assign(new Event(type, { cancelable: true }), { button: 0, isPrimary: true, ...init });
    target.dispatchEvent(e);
    return e;
  };
  const tap = () => ['pointerdown', 'touchstart', 'pointerup', 'touchend', 'mousedown', 'mouseup', 'click'].map((t) => send(t));
  return { card, press, seen, send, tap };
}

describe('a press outside the open card', () => {
  it('only closes it: nothing of that tap gets through, and the next one does', () => {
    const { card, seen, tap } = setup();
    const events = tap();
    expect(card.open).toBe(false);
    expect(seen).toEqual([]);
    expect(events.every((e) => e.defaultPrevented)).toBe(true);
    tap();
    expect(seen).toContain('pointerdown');
    expect(seen).toContain('click');
  });

  it('eats the double click a quick second tap makes, and no later one', () => {
    const { seen, send, tap } = setup();
    tap();
    tap();
    send('dblclick');
    expect(seen).not.toContain('dblclick');
    tap();
    send('dblclick');
    expect(seen).toContain('dblclick');
  });

  it('lets the next press through after a drag, which ends without a click', () => {
    const { card, seen, send } = setup();
    send('pointerdown');
    send('pointerup');
    expect(card.open).toBe(false);
    send('pointerdown');
    send('pointerup');
    expect(seen).toEqual(['pointerdown', 'pointerup']);
  });

  it('still eats the click when a key is pressed mid-press', () => {
    const { seen, send } = setup();
    send('pointerdown');
    send('keydown');
    send('pointerup');
    send('click', { detail: 1 });
    expect(seen).toEqual([]);
  });

  it('lets a keyboard click through after a press that ended without one', () => {
    const { seen, send } = setup();
    send('pointerdown');
    send('pointerup');
    send('click', { detail: 0 });
    expect(seen).toEqual(['click']);
  });

  it('eats a second finger of the same press', () => {
    const { seen, send } = setup();
    send('pointerdown');
    send('pointerdown', { isPrimary: false });
    expect(seen).toEqual([]);
  });

  it('leaves presses alone inside the card, with another button, or with the card closed', () => {
    const inside = setup();
    inside.card.inside = true;
    inside.tap();
    expect(inside.card.open).toBe(true);
    expect(inside.press.startedInside()).toBe(true);
    expect(inside.seen).toContain('click');

    const right = setup();
    right.send('pointerdown', { button: 2 });
    expect(right.card.open).toBe(true);
    expect(right.seen).toEqual(['pointerdown']);

    const closed = setup();
    closed.card.open = false;
    closed.tap();
    expect(closed.seen).toContain('click');
  });
});
