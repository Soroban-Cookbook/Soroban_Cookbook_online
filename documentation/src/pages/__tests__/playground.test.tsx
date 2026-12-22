import React from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../utils/loadMonaco', () => ({ loadMonaco: vi.fn() }));

import { loadMonaco } from '../../utils/loadMonaco';
import PlaygroundPage from '../playground';

function makeEditor() {
  return {
    dispose: vi.fn(),
    getValue: vi.fn(() => ''),
    setValue: vi.fn(),
    onDidChangeModelContent: vi.fn(() => ({ dispose: vi.fn() })),
  };
}

describe('Playground Monaco loading (issue #1473)', () => {
  beforeEach(() => {
    vi.mocked(loadMonaco).mockReset();
    window.history.replaceState(null, '', '/playground');
  });

  it('mounts the bundled editor without injecting any external script', async () => {
    const editor = makeEditor();
    const create = vi.fn(() => editor);
    vi.mocked(loadMonaco).mockResolvedValue({ editor: { create } });

    render(<PlaygroundPage />);

    await waitFor(() => expect(screen.getByText('Ready')).toBeInTheDocument());
    expect(create).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ language: 'rust' }),
    );
    expect(document.querySelector('script[src]')).toBeNull();
  });

  it('shows an error status when the editor bundle fails to load', async () => {
    vi.mocked(loadMonaco).mockRejectedValue(new Error('chunk load failed'));

    render(<PlaygroundPage />);

    await waitFor(() =>
      expect(screen.getByText('Failed to load Monaco editor')).toBeInTheDocument(),
    );
  });

  it('disposes the editor on unmount', async () => {
    const editor = makeEditor();
    vi.mocked(loadMonaco).mockResolvedValue({ editor: { create: () => editor } });

    const { unmount } = render(<PlaygroundPage />);
    await waitFor(() => expect(screen.getByText('Ready')).toBeInTheDocument());

    unmount();

    expect(editor.dispose).toHaveBeenCalledTimes(1);
  });

  it('does not mount an editor if unmounted before the bundle resolves', async () => {
    let resolve!: (value: { editor: { create: () => ReturnType<typeof makeEditor> } }) => void;
    const create = vi.fn(() => makeEditor());
    vi.mocked(loadMonaco).mockReturnValue(
      new Promise((r) => {
        resolve = r as typeof resolve;
      }),
    );

    const { unmount } = render(<PlaygroundPage />);
    unmount();
    resolve({ editor: { create } });
    await Promise.resolve();

    expect(create).not.toHaveBeenCalled();
  });

  it('keeps third-party script hosts out of the playground sources', () => {
    const files = [
      path.resolve(__dirname, '../playground.tsx'),
      path.resolve(__dirname, '../../utils/loadMonaco.ts'),
    ];

    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/unpkg\.com|cdn\.jsdelivr|cdnjs/i);
      expect(source, file).not.toMatch(/createElement\(['"]script['"]\)/);
    }
  });
});
