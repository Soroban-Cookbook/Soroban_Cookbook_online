import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { create, rustContribution } = vi.hoisted(() => ({
  create: vi.fn(),
  rustContribution: vi.fn(),
}));

vi.mock('monaco-editor/esm/vs/editor/editor.api', () => ({ editor: { create } }));
vi.mock('monaco-editor/esm/vs/basic-languages/rust/rust.contribution', () => {
  rustContribution();
  return {};
});

import { loadMonaco, resetMonacoLoaderForTests } from '../loadMonaco';

type MonacoGlobal = { MonacoEnvironment?: { getWorker: unknown } };

describe('loadMonaco (issue #1473)', () => {
  beforeEach(() => {
    resetMonacoLoaderForTests();
    delete (self as unknown as MonacoGlobal).MonacoEnvironment;
    rustContribution.mockClear();
  });

  afterEach(() => {
    delete (self as unknown as MonacoGlobal).MonacoEnvironment;
  });

  it('resolves to the bundled Monaco API and registers the Rust language', async () => {
    const monaco = await loadMonaco();

    expect(monaco.editor.create).toBe(create);
    expect(rustContribution).toHaveBeenCalledTimes(1);
  });

  it('configures a worker factory instead of loading scripts from a CDN', async () => {
    const appendChild = vi.spyOn(document.body, 'appendChild');

    await loadMonaco();

    expect(typeof (self as unknown as MonacoGlobal).MonacoEnvironment?.getWorker).toBe('function');
    expect(document.querySelector('script[src]')).toBeNull();
    expect(appendChild).not.toHaveBeenCalled();
    appendChild.mockRestore();
  });

  it('memoises the load so repeated calls share one promise', async () => {
    const first = loadMonaco();
    const second = loadMonaco();

    expect(second).toBe(first);
    await first;
  });

  it('does not overwrite an existing MonacoEnvironment', async () => {
    const existing = { getWorker: vi.fn() };
    (self as unknown as MonacoGlobal).MonacoEnvironment = existing;

    await loadMonaco();

    expect((self as unknown as MonacoGlobal).MonacoEnvironment).toBe(existing);
  });
});
