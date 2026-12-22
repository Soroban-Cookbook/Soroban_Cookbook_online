import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearHistory,
  getHistory,
  saveHistory,
  trackDocVisit,
  type UserHistory,
} from '../../../../lib/recommendations/tracker';

const emptyHistory: UserHistory = {
  visitedDocs: [],
  preferences: {
    categoryPreferences: {},
    tagPreferences: {},
    difficultyPreferences: {},
  },
};

describe('recommendation tracker', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('returns an empty history when localStorage has no saved value', () => {
    expect(getHistory()).toEqual(emptyHistory);
  });

  it('saves and reads history from localStorage', () => {
    const history: UserHistory = {
      visitedDocs: ['patterns/basic-token'],
      preferences: {
        categoryPreferences: { patterns: 2 },
        tagPreferences: { tokens: 3 },
        difficultyPreferences: { intermediate: 1 },
      },
    };

    saveHistory(history);

    expect(localStorage.getItem('soroban_recommendations_history')).toBe(JSON.stringify(history));
    expect(getHistory()).toEqual(history);
  });

  it('parses saved history once and invalidates the cache after tracking a visit', () => {
    const history: UserHistory = {
      visitedDocs: ['patterns/basic-token'],
      preferences: {
        categoryPreferences: { patterns: 1 },
        tagPreferences: { tokens: 1 },
        difficultyPreferences: { beginner: 1 },
      },
    };
    localStorage.setItem('soroban_recommendations_history', JSON.stringify(history));
    const parseSpy = vi.spyOn(JSON, 'parse');

    expect(getHistory()).toEqual(history);
    expect(getHistory()).toEqual(history);
    expect(parseSpy).toHaveBeenCalledTimes(1);

    trackDocVisit('concepts/storage', 'concepts', ['storage'], 'intermediate');

    expect(getHistory().visitedDocs).toEqual(['concepts/storage', 'patterns/basic-token']);
    expect(parseSpy).toHaveBeenCalledTimes(1);
  });

  it('tracks visits, moves duplicates to the front, and updates preferences', () => {
    saveHistory({
      visitedDocs: ['concepts/storage', 'patterns/authorization'],
      preferences: {
        categoryPreferences: { concepts: 1 },
        tagPreferences: { storage: 2 },
        difficultyPreferences: { beginner: 1 },
      },
    });

    trackDocVisit('patterns/basic-token', 'patterns', ['tokens', 'storage'], 'intermediate');
    trackDocVisit('concepts/storage', 'concepts', ['storage'], 'beginner');

    expect(getHistory()).toEqual({
      visitedDocs: ['concepts/storage', 'patterns/basic-token', 'patterns/authorization'],
      preferences: {
        categoryPreferences: {
          concepts: 2,
          patterns: 1,
        },
        tagPreferences: {
          storage: 4,
          tokens: 1,
        },
        difficultyPreferences: {
          beginner: 2,
          intermediate: 1,
        },
      },
    });
  });

  it('caps visited docs at 20 entries', () => {
    for (let index = 0; index < 21; index += 1) {
      trackDocVisit(`doc-${index}`, 'patterns', ['tokens'], 'beginner');
    }

    const history = getHistory();

    expect(history.visitedDocs).toHaveLength(20);
    expect(history.visitedDocs).toEqual(
      Array.from({ length: 20 }, (_, index) => `doc-${20 - index}`),
    );
  });

  it('ignores empty doc ids and clears saved history', () => {
    trackDocVisit('', 'patterns', ['tokens'], 'beginner');
    expect(getHistory()).toEqual(emptyHistory);

    saveHistory({
      visitedDocs: ['patterns/basic-token'],
      preferences: {
        categoryPreferences: { patterns: 1 },
        tagPreferences: { tokens: 1 },
        difficultyPreferences: { beginner: 1 },
      },
    });

    clearHistory();

    expect(localStorage.getItem('soroban_recommendations_history')).toBeNull();
    expect(getHistory()).toEqual(emptyHistory);
  });

  it('falls back to an empty history when saved JSON cannot be parsed', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    localStorage.setItem('soroban_recommendations_history', '{not-json');

    expect(getHistory()).toEqual(emptyHistory);
    expect(getHistory()).toEqual(emptyHistory);
    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to parse recommendation history from localStorage',
      expect.any(SyntaxError),
    );
    expect(errorSpy).toHaveBeenCalledTimes(1);
  });

  it('caps preference maps at 50 entries and evicts the least-recently-used key', () => {
    for (let index = 0; index < 50; index += 1) {
      trackDocVisit(`doc-${index}`, `cat-${index}`, [`tag-${index}`], `diff-${index}`);
    }

    // Revisit the oldest entries so they become the most recently used.
    trackDocVisit('doc-revisit', 'cat-0', ['tag-0'], 'diff-0');
    trackDocVisit('doc-50', 'cat-50', ['tag-50'], 'diff-50');

    const { preferences } = getHistory();

    expect(Object.keys(preferences.categoryPreferences)).toHaveLength(50);
    expect(preferences.categoryPreferences['cat-0']).toBe(2);
    expect(preferences.categoryPreferences['cat-1']).toBeUndefined();
    expect(preferences.categoryPreferences['cat-50']).toBe(1);

    expect(Object.keys(preferences.tagPreferences)).toHaveLength(50);
    expect(preferences.tagPreferences['tag-0']).toBe(2);
    expect(preferences.tagPreferences['tag-1']).toBeUndefined();
    expect(preferences.tagPreferences['tag-50']).toBe(1);

    expect(Object.keys(preferences.difficultyPreferences)).toHaveLength(50);
    expect(preferences.difficultyPreferences['diff-0']).toBe(2);
    expect(preferences.difficultyPreferences['diff-1']).toBeUndefined();
    expect(preferences.difficultyPreferences['diff-50']).toBe(1);
  });

  it('bounds oversized preference maps in saveHistory without mutating input', () => {
    const categoryPreferences: Record<string, number> = {};
    const tagPreferences: Record<string, number> = {};
    const difficultyPreferences: Record<string, number> = {};
    for (let index = 0; index < 55; index += 1) {
      categoryPreferences[`cat-${index}`] = index + 1;
      tagPreferences[`tag-${index}`] = index + 1;
      difficultyPreferences[`diff-${index}`] = index + 1;
    }

    const input: UserHistory = {
      visitedDocs: ['doc-0'],
      preferences: {
        categoryPreferences,
        tagPreferences,
        difficultyPreferences,
      },
    };

    saveHistory(input);

    expect(Object.keys(input.preferences.categoryPreferences)).toHaveLength(55);
    expect(Object.keys(input.preferences.tagPreferences)).toHaveLength(55);
    expect(Object.keys(input.preferences.difficultyPreferences)).toHaveLength(55);

    const { preferences } = getHistory();
    expect(Object.keys(preferences.categoryPreferences)).toHaveLength(50);
    expect(preferences.categoryPreferences['cat-0']).toBeUndefined();
    expect(preferences.categoryPreferences['cat-4']).toBeUndefined();
    expect(preferences.categoryPreferences['cat-5']).toBe(6);
    expect(preferences.categoryPreferences['cat-54']).toBe(55);

    expect(Object.keys(preferences.tagPreferences)).toHaveLength(50);
    expect(preferences.tagPreferences['tag-4']).toBeUndefined();
    expect(preferences.tagPreferences['tag-5']).toBe(6);

    expect(Object.keys(preferences.difficultyPreferences)).toHaveLength(50);
    expect(preferences.difficultyPreferences['diff-4']).toBeUndefined();
    expect(preferences.difficultyPreferences['diff-5']).toBe(6);
  });
});

describe('recommendation tracker — server-side rendering (issue #1480)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns an empty history when window is undefined', () => {
    vi.stubGlobal('window', undefined);
    expect(getHistory()).toEqual(emptyHistory);
  });

  it('returns a fresh object on every SSR call so mutations never leak', () => {
    vi.stubGlobal('window', undefined);

    const first = getHistory();
    first.visitedDocs.push('patterns/leaked');
    first.preferences.categoryPreferences.patterns = 5;
    first.preferences.tagPreferences.tokens = 1;
    first.preferences.difficultyPreferences.advanced = 1;

    const second = getHistory();
    expect(second).not.toBe(first);
    expect(second.visitedDocs).not.toBe(first.visitedDocs);
    expect(second.preferences).not.toBe(first.preferences);
    expect(second).toEqual(emptyHistory);
  });

  it('does not touch localStorage during SSR', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    vi.stubGlobal('window', undefined);
    getHistory();
    expect(getItem).not.toHaveBeenCalled();
    getItem.mockRestore();
  });
});

