import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SearchBar from '../index'; // Component is index.tsx

vi.mock('@docusaurus/plugin-content-docs', () => ({
  useSearch: () => ({
    search: vi.fn((query) => {
      if (!query) return Promise.resolve({ results: [] });
      return Promise.resolve({
        results: [
          { id: '1', title: 'Pattern: Authentication', url: '/docs/patterns/authentication' },
          { id: '2', title: 'Token Standards', url: '/docs/patterns/token-standards' },
        ],
      });
    }),
  }),
}));

vi.mock('@docusaurus/router', () => ({
  useHistory: () => ({ push: vi.fn() }),
  useLocation: () => ({ pathname: '/', search: '' }),
}));

describe('SearchBar', () => {
  beforeEach(() => {
    localStorage.removeItem('soroban_search_history');
  });

  it('renders the search input', () => {
    render(<SearchBar />);
    expect(screen.getByPlaceholderText(/Search/i)).toBeInTheDocument();
  });

  it.each([
    ['malformed JSON', '{invalid json'],
    ['an object', '{"query":"auth"}'],
    ['a non-string array', '["auth", 42]'],
    ['a JSON string', '"auth"'],
    ['null', 'null'],
  ])('ignores %s stored as search history', (_description, stored) => {
    localStorage.setItem('soroban_search_history', stored);
    render(<SearchBar />);

    fireEvent.focus(screen.getByPlaceholderText(/Search/i));

    expect(screen.queryByText('Recent Searches')).not.toBeInTheDocument();
  });

  it('displays stored search history when it is an array of strings', () => {
    localStorage.setItem('soroban_search_history', '["auth", "tokens"]');
    render(<SearchBar />);

    fireEvent.focus(screen.getByPlaceholderText(/Search/i));

    expect(screen.getByText('Recent Searches')).toBeInTheDocument();
    expect(screen.getByText('auth')).toBeInTheDocument();
    expect(screen.getByText('tokens')).toBeInTheDocument();
  });

  it('shows no results when input is empty', async () => {
    render(<SearchBar />);
    const input = screen.getByPlaceholderText(/Search/i);
    fireEvent.change(input, { target: { value: '' } });
    await waitFor(() => {
      expect(screen.queryByText('Pattern: Authentication')).not.toBeInTheDocument();
    });
  });

  it('displays results when typing a query', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);
    const input = screen.getByPlaceholderText(/Search/i);

    await user.type(input, 'auth');

    await waitFor(() => {
      expect(screen.getByText('Pattern: Authentication')).toBeInTheDocument();
    });
  });

  describe('search history does not persist PII (#1484)', () => {
    const stored = () => localStorage.getItem('soroban_search_history');

    async function search(query: string) {
      const user = userEvent.setup();
      render(<SearchBar />);
      await user.type(screen.getByPlaceholderText(/Search/i), `${query}{Enter}`);
    }

    it('stores the sanitized query, not the raw email address', async () => {
      await search('Contact Alice@Example.com');

      expect(JSON.parse(stored()!)).toEqual(['contact <email>']);
      expect(stored()).not.toMatch(/alice@example\.com/i);
    });

    it('redacts long hex tokens and long numbers', async () => {
      const key = 'a'.repeat(40);
      await search(`key ${key} id 12345678901`);

      expect(JSON.parse(stored()!)).toEqual(['key <token> id <number>']);
      expect(stored()).not.toContain(key);
      expect(stored()).not.toContain('12345678901');
    });

    it('does not store queries shorter than MIN_QUERY_LENGTH', async () => {
      await search(' a ');
      expect(stored()).toBeNull();
    });

    it('keeps ordinary queries usable', async () => {
      await search('  Token   Standards ');
      expect(JSON.parse(stored()!)).toEqual(['token standards']);
    });

    it('cleans raw queries saved by earlier versions on load', () => {
      localStorage.setItem(
        'soroban_search_history',
        JSON.stringify(['email bob@example.com', 'auth', 'AUTH', 'x']),
      );
      render(<SearchBar />);

      expect(JSON.parse(stored()!)).toEqual(['email <email>', 'auth']);
      fireEvent.focus(screen.getByPlaceholderText(/Search/i));
      expect(screen.getByText('email <email>')).toBeInTheDocument();
      expect(screen.queryByText(/bob@example\.com/)).not.toBeInTheDocument();
    });
  });

  it('clicking a result link navigates to the correct URL', async () => {
    const user = userEvent.setup();
    render(<SearchBar />);
    const input = screen.getByPlaceholderText(/Search/i);

    await user.type(input, 'auth');
    const link = await screen.findByText('Pattern: Authentication');

    expect(link.closest('a')).toHaveAttribute('href', '/docs/patterns/authentication');
  });
});
