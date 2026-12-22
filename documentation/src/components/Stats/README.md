# Stats Component

A homepage section with four short highlights about the project.

## Why there are no numbers

An earlier version animated counters for GitHub stars, contributors and
community size. Those values were typed in by hand and were already out of
date when committed (issue #1474), which made the section misleading. The
component now shows qualitative copy only, so it stays accurate without
maintenance.

## Usage

```tsx
import Stats from '@site/src/components/Stats';

<Stats />;
```

## Customization

Edit the `STAT_HIGHLIGHTS` array in `Stats.tsx` (the single source of truth):

```ts
{ title: 'Open source', description: 'Built in the open, with contributions welcome' }
```

Each highlight needs a unique `title` (it is used as the React key).

## Adding live numbers later

Do not hard-code them. Generate them at build time (for example from the
GitHub API in a script that writes a JSON file) and import that file, so the
numbers can never silently drift from reality.
