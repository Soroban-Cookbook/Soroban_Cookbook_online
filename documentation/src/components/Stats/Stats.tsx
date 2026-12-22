import React from 'react';
import styles from './Stats.module.css';

export interface StatHighlight {
  title: string;
  description: string;
}

/**
 * Single source of truth for the homepage highlights.
 *
 * These deliberately contain no counters. The previous version showed
 * hand-typed GitHub-star, contributor and community numbers that went stale
 * as soon as they were committed (issue #1474). Qualitative copy stays true
 * without maintenance; if live numbers are wanted later, add them from a
 * build-time data source rather than hard-coding them here.
 */
export const STAT_HIGHLIGHTS: readonly StatHighlight[] = [
  {
    title: 'Production-ready patterns',
    description: 'Smart contract patterns you can copy, adapt and ship',
  },
  {
    title: 'Open source',
    description: 'Built in the open, with contributions welcome',
  },
  {
    title: 'Guided learning',
    description: 'From environment setup to advanced contract design',
  },
  {
    title: 'Community driven',
    description: 'Shaped by feedback from Soroban developers',
  },
];

export default function Stats() {
  return (
    <section className={styles.statsSection} aria-labelledby="stats-heading">
      <div className={styles.container}>
        <h2 id="stats-heading" className={styles.heading}>
          Built for the Soroban Community
        </h2>
        <ul className={styles.statsGrid}>
          {STAT_HIGHLIGHTS.map(({ title, description }) => (
            <li key={title} className={styles.statItem}>
              <div className={styles.statTitle}>{title}</div>
              <div className={styles.statLabel}>{description}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
