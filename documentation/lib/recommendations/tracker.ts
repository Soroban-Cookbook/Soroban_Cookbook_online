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

let cachedRawHistory: string | null = null;
let cachedHistory: UserHistory | null = null;

/**
 * Fresh empty history. Every code path that has no stored history (including
 * server-side rendering) must return a new object from here: callers may
 * mutate the result, and sharing one instance would leak state between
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
    return freshEmptyHistory();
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

export function saveHistory(history: UserHistory): void {
  if (typeof window === 'undefined') return;
  const raw = JSON.stringify(history);
  if (safeLocalStorage.setItem(STORAGE_KEY, raw)) {
    cachedRawHistory = raw;
    cachedHistory = copyHistory(history);
  }
}

export function trackDocVisit(
  docId: string,
  category: string,
  tags: string[],
  difficulty: string
): void {
  if (typeof window === 'undefined') return;
  if (!docId) return;

  const history = getHistory();

  // 1. Update visitedDocs list (move to front, cap at max length)
  const filteredDocs = history.visitedDocs.filter((id) => id !== docId);
  history.visitedDocs = [docId, ...filteredDocs].slice(0, MAX_HISTORY_LENGTH);

  // 2. Update category preference
  if (category) {
    const currentCatCount = history.preferences.categoryPreferences[category] || 0;
    history.preferences.categoryPreferences[category] = currentCatCount + 1;
  }

  // 3. Update difficulty preference
  if (difficulty) {
    const currentDiffCount = history.preferences.difficultyPreferences[difficulty] || 0;
    history.preferences.difficultyPreferences[difficulty] = currentDiffCount + 1;
  }

  // 4. Update tag preferences
  if (Array.isArray(tags)) {
    tags.forEach((tag) => {
      const currentTagCount = history.preferences.tagPreferences[tag] || 0;
      history.preferences.tagPreferences[tag] = currentTagCount + 1;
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
