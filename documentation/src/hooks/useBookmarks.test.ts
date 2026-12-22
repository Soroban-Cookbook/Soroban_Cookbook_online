/**
 * Tests for useBookmarks: membership lookups (issue #1517) and the
 * localStorage write failure path (issue #1535).
 *
 * `toggleBookmark` must not crash when `localStorage.setItem` throws (e.g.
 * quota exceeded), and the in-memory state should still update optimistically.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBookmarks } from './useBookmarks';

describe('useBookmarks', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps the bookmarks array available while supporting membership checks', () => {
    localStorage.setItem('bookmarks', JSON.stringify(['/docs/one', '/docs/two']));

    const { result } = renderHook(() => useBookmarks());

    expect(result.current.bookmarks).toEqual(['/docs/one', '/docs/two']);
    expect(result.current.isBookmarked('/docs/two')).toBe(true);
    expect(result.current.isBookmarked('/docs/other')).toBe(false);

    act(() => result.current.removeBookmark('/docs/one'));

    expect(result.current.bookmarks).toEqual(['/docs/two']);
    expect(result.current.isBookmarked('/docs/one')).toBe(false);
  });
});

describe('useBookmarks — localStorage write failure', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('does not crash and still updates in-memory state when setItem throws', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });

    const { result } = renderHook(() => useBookmarks());

    expect(() => {
      act(() => {
        result.current.toggleBookmark('/docs/intro');
      });
    }).not.toThrow();

    expect(result.current.bookmarks).toEqual(['/docs/intro']);
    expect(result.current.isBookmarked('/docs/intro')).toBe(true);
    expect(setItemSpy).toHaveBeenCalled();
  });
});

describe('useBookmarks — write failures on every mutation (issue #1475)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('removeBookmark and clearBookmarks do not throw when setItem throws', () => {
    localStorage.setItem('bookmarks', JSON.stringify(['/docs/one', '/docs/two']));
    const { result } = renderHook(() => useBookmarks());
    expect(result.current.bookmarks).toEqual(['/docs/one', '/docs/two']);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });

    expect(() => act(() => result.current.removeBookmark('/docs/one'))).not.toThrow();
    expect(result.current.bookmarks).toEqual(['/docs/two']);

    expect(() => act(() => result.current.clearBookmarks())).not.toThrow();
    expect(result.current.bookmarks).toEqual([]);
  });

  it('falls back to an empty list when reading storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('SecurityError');
    });

    const { result } = renderHook(() => useBookmarks());

    expect(result.current.bookmarks).toEqual([]);
  });
});

