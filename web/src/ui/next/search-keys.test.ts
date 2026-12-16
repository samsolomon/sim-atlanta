import { describe, expect, it } from 'vitest';
import { searchKey } from './search-keys';

describe('search field keys', () => {
  it('moves the highlight and wraps', () => {
    expect(searchKey('ArrowDown', true, -1, 3)).toEqual({ type: 'highlight', index: 0 });
    expect(searchKey('ArrowDown', true, 2, 3)).toEqual({ type: 'highlight', index: 0 });
    expect(searchKey('ArrowUp', true, -1, 3)).toEqual({ type: 'highlight', index: 2 });
    expect(searchKey('ArrowUp', true, 0, 3)).toEqual({ type: 'highlight', index: 2 });
  });
  it('picks the highlighted row, or the first', () => {
    expect(searchKey('Enter', true, -1, 3)).toEqual({ type: 'pick', index: 0 });
    expect(searchKey('Enter', true, 2, 3)).toEqual({ type: 'pick', index: 2 });
  });
  it('does nothing with no results or a closed list', () => {
    expect(searchKey('Enter', true, -1, 0)).toBeNull();
    expect(searchKey('ArrowDown', true, -1, 0)).toBeNull();
    expect(searchKey('Enter', false, -1, 3)).toBeNull();
  });
  it('reopens on an arrow and clears a closed field on Escape', () => {
    expect(searchKey('ArrowDown', false, -1, 0)).toEqual({ type: 'open', from: 'first' });
    expect(searchKey('ArrowUp', false, -1, 0)).toEqual({ type: 'open', from: 'last' });
    expect(searchKey('Escape', false, -1, 0)).toEqual({ type: 'clear' });
    expect(searchKey('Escape', true, -1, 3)).toBeNull();
    expect(searchKey('a', true, -1, 3)).toBeNull();
  });
});
