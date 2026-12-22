import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useBookmarks } from '../hooks/useBookmarks';

/** Turns `/docs/patterns/authorization` into `Docs › Patterns › Authorization`. */
export function formatBookmarkLabel(path: string): string {
  const segments = path
    .split(/[?#]/)[0]
    .split('/')
    .filter(Boolean)
    .map((seg) => {
      let text = seg;
      try {
        text = decodeURIComponent(seg);
      } catch {
        // keep raw segment
      }
      return text.replace(/\.(html|md|mdx)$/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    });
  return segments.length ? segments.join(' › ') : 'Home';
}

/**
 * Bookmarks page — lists the pages the visitor has bookmarked via the
 * floating BookmarkButton. State lives in localStorage (see useBookmarks),
 * so the list is only populated on the client; SSR renders the empty state.
 */
export default function BookmarksPage() {
  const { bookmarks, removeBookmark, clearBookmarks } = useBookmarks();

  return (
    <Layout title="Bookmarks" description="Pages you have bookmarked on the Soroban Cookbook.">
      <main className="container margin-vert--lg">
        <h1>Bookmarks</h1>

        {bookmarks.length === 0 ? (
          <p>
            You have not bookmarked any pages yet. Use the bookmark button in the bottom-right
            corner of any page to save it here.
          </p>
        ) : (
          <>
            <ul>
              {bookmarks.map((path) => (
                <li key={path}>
                  <Link to={path}>{formatBookmarkLabel(path)}</Link>{' '}
                  <button type="button" onClick={() => removeBookmark(path)}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={clearBookmarks}>
              Clear all bookmarks
            </button>
          </>
        )}
      </main>
    </Layout>
  );
}
