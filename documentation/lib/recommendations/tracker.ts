import { safeLocalStorage } from '../../src/utils/safeLocalStorage';

export interface UserPreferences {
  categoryPreferences: Record<string, number>;
  tagPreferences: Record<string, number>;
  difficultyPreferences: Record<string, number>;
}

export interface UserHistory {
  visitedDocs: string[];
  preferences: UserPreferences;
}

const STORAGE_KEY = 'soroban_recommendations_history';
const MAX_HISTORY_LENGTH = 20;
const MAX_PREFERENCE_ENTRIES = 50;

const DEFAULT_HISTORY: UserHistory = {
  visitedDocs: [],
  preferences: {
    categoryPreferences: {},
    tagPreferences: {},
    difficultyPreferences: {},
  },
};

let cachedRawHistory: string | null = null;
let cachedHistory: UserHistory | null = null;

/**
 * Fresh empty history. Never return `DEFAULT_HISTORY` itself: callers may
 * mutate the result, and sharing the constant would leak state between
 * callers (and between tests).
 */
function freshEmptyHistory(): UserHistory {
  return {
    visitedDocs: [],
    preferences: {
      categoryPreferences: {},
      tagPreferences: {},
      difficultyPreferences: {},
    },
  };
}

function copyHistory(history: UserHistory): UserHistory {
  return {
    visitedDocs: [...history.visitedDocs],
    preferences: {
      categoryPreferences: { ...history.preferences.categoryPreferences },
      tagPreferences: { ...history.preferences.tagPreferences },
      difficultyPreferences: { ...history.preferences.difficultyPreferences },
    },
  };
}

export function getHistory(): UserHistory {
  if (typeof window === 'undefined') {
    return DEFAULT_HISTORY;
  }
  const raw = safeLocalStorage.getItem(STORAGE_KEY);

  if (cachedHistory && raw === cachedRawHistory) {
    return copyHistory(cachedHistory);
  }

  if (!raw) {
    cachedRawHistory = raw;
    cachedHistory = freshEmptyHistory();
    return copyHistory(cachedHistory);
  }

  try {
    const parsed = JSON.parse(raw);
    cachedHistory = {
      visitedDocs: Array.isArray(parsed.visitedDocs) ? parsed.visitedDocs : [],
      preferences: {
        categoryPreferences: parsed.preferences?.categoryPreferences || {},
        tagPreferences: parsed.preferences?.tagPreferences || {},
        difficultyPreferences: parsed.preferences?.difficultyPreferences || {},
      },
    };
    cachedRawHistory = raw;
    return copyHistory(cachedHistory);
  } catch (e) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Failed to parse recommendation history from localStorage', e);
    }
    cachedRawHistory = raw;
    cachedHistory = freshEmptyHistory();
    return copyHistory(cachedHistory);
  }
}

function prunePreferenceMap(
  map: Record<string, number>,
  maxEntries: number = MAX_PREFERENCE_ENTRIES,
): void {
  const keys = Object.keys(map);
  if (keys.length <= maxEntries) {
    return;
  }
  const evictCount = keys.length - maxEntries;
  for (let i = 0; i < evictCount; i += 1) {
    delete map[keys[i]];
  }
}

function incrementPreference(map: Record<string, number>, key: string): void {
  if (!key) return;
  const currentCount = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : 0;
  // Delete and re-insert so `key` moves to the end as the most-recently-used entry.
  delete map[key];
  map[key] = currentCount + 1;
  prunePreferenceMap(map);
}

export function saveHistory(history: UserHistory): void {
  if (typeof window === 'undefined') return;
  const bounded = copyHistory(history);
  prunePreferenceMap(bounded.preferences.categoryPreferences);
  prunePreferenceMap(bounded.preferences.tagPreferences);
  prunePreferenceMap(bounded.preferences.difficultyPreferences);
  const raw = JSON.stringify(bounded);
  if (safeLocalStorage.setItem(STORAGE_KEY, raw)) {
    cachedRawHistory = raw;
    cachedHistory = bounded;
  }
}

export function trackDocVisit(
  docId: string,
  category: string,
  tags: string[],
  difficulty: string,
): void {
  if (typeof window === 'undefined') return;
  if (!docId) return;

  const history = getHistory();

  // 1. Update visitedDocs list (move to front, cap at max length)
  const filteredDocs = history.visitedDocs.filter((id) => id !== docId);
  history.visitedDocs = [docId, ...filteredDocs].slice(0, MAX_HISTORY_LENGTH);

  // 2. Update category preference
  incrementPreference(history.preferences.categoryPreferences, category);

  // 3. Update difficulty preference
  incrementPreference(history.preferences.difficultyPreferences, difficulty);

  // 4. Update tag preferences
  if (Array.isArray(tags)) {
    tags.forEach((tag) => {
      incrementPreference(history.preferences.tagPreferences, tag);
    });
  }

  saveHistory(history);
}

export function clearHistory(): void {
  if (typeof window === 'undefined') return;
  safeLocalStorage.removeItem(STORAGE_KEY);
  cachedRawHistory = null;
  cachedHistory = null;
}
