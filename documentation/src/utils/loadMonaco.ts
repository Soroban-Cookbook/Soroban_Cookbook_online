/**
 * Loads the Monaco editor from the site's own bundle (issue #1473).
 *
 * Monaco used to be injected from a third-party CDN script tag, which the
 * site's Content-Security-Policy (`script-src 'self'`, no CDN origins)
 * correctly blocks and which added a supply-chain dependency on an external
 * host. It is now an npm dependency that webpack bundles and serves from this
 * origin, so no CSP relaxation is needed:
 *
 * - the editor core and only the Rust language definition are imported, which
 *   keeps the lazy chunk far smaller than the full `editor.main` bundle;
 * - the editor web worker is emitted by webpack as a same-origin file, which
 *   the existing `worker-src 'self'` directive already allows (no `blob:`).
 *
 * Everything is loaded with dynamic `import()` so nothing touches `window`
 * during server-side rendering and the editor code is only fetched on the
 * playground page.
 */

export interface MonacoEditorLike {
  dispose: () => void;
  getValue: () => string;
  setValue: (value: string) => void;
  onDidChangeModelContent: (listener: () => void) => { dispose: () => void };
}

export interface MonacoLike {
  editor: {
    create: (element: HTMLElement, options: Record<string, unknown>) => MonacoEditorLike;
  };
}

let monacoPromise: Promise<MonacoLike> | null = null;

function configureWorkers(): void {
  const env = self as unknown as {
    MonacoEnvironment?: { getWorker: (workerId: string, label: string) => Worker };
  };

  if (env.MonacoEnvironment) {
    return;
  }

  env.MonacoEnvironment = {
    // The Rust language is tokenized on the main thread, so only the generic
    // editor worker is ever requested. webpack resolves this `new URL` at
    // build time and emits the worker as a same-origin asset.
    getWorker: () =>
      new Worker(new URL('monaco-editor/esm/vs/editor/editor.worker.js', import.meta.url)),
  };
}

/**
 * Resolves to the Monaco API. The import is memoised; a failed load is not
 * cached, so the caller can retry (e.g. after a transient network error while
 * fetching the chunk).
 */
export function loadMonaco(): Promise<MonacoLike> {
  if (!monacoPromise) {
    configureWorkers();
    monacoPromise = Promise.all([
      import('monaco-editor/esm/vs/editor/editor.api'),
      import('monaco-editor/esm/vs/basic-languages/rust/rust.contribution'),
    ])
      .then(([monaco]) => monaco as unknown as MonacoLike)
      .catch((error: unknown) => {
        monacoPromise = null;
        throw error;
      });
  }

  return monacoPromise;
}

/** Test helper: forget the memoised module. */
export function resetMonacoLoaderForTests(): void {
  monacoPromise = null;
}
