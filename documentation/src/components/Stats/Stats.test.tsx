import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Stats, { STAT_HIGHLIGHTS } from './Stats';

describe('Stats (issue #1474)', () => {
  it('renders a heading and one list item per highlight', () => {
    render(<Stats />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Built for the Soroban Community' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(STAT_HIGHLIGHTS.length);

    for (const { title, description } of STAT_HIGHLIGHTS) {
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.getByText(description)).toBeInTheDocument();
    }
  });

  it('does not show hard-coded counters that can go stale', () => {
    const { container } = render(<Stats />);

    expect(container.textContent ?? '').not.toMatch(/\d/);
    expect(screen.queryByText(/GitHub Stars/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Community Members/i)).not.toBeInTheDocument();
  });

  it('does not depend on animation or intersection observers', () => {
    // jsdom has no IntersectionObserver; rendering must work without one.
    expect(typeof (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver).toBe(
      'undefined',
    );
    expect(() => render(<Stats />)).not.toThrow();
  });

  it('has unique highlight titles (used as React keys)', () => {
    const titles = STAT_HIGHLIGHTS.map((item) => item.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
