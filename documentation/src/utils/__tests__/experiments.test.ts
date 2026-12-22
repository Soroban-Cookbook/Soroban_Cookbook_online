/**
 * Unit tests for the experiment visitor ID in src/utils/experiments.ts (issue #1482).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../analytics', () => ({ trackExperimentExposure: vi.fn() }));
vi.mock('../analyticsConsent', () => ({ hasConsent: () => false }));

import { EXPERIMENTS, getVariant } from '../experiments';

const VISITOR_ID_KEY = 'sc-visitor-id';
const KEY = 'heroCtaCopy';

describe('experiment visitor ID (#1482)', () => {
  const original = { ...EXPERIMENTS[KEY] };

  beforeEach(() => {
    window.localStorage.clear();
    EXPERIMENTS[KEY] = { ...original, enabled: true, trafficAllocation: 100 };
  });

  afterEach(() => {
    EXPERIMENTS[KEY] = original;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('generates the ID with crypto.getRandomValues, not Math.random', () => {
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues');
    const mathRandom = vi.spyOn(Math, 'random');

    getVariant(KEY);

    expect(getRandomValues).toHaveBeenCalledTimes(1);
    expect(mathRandom).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toMatch(/^[0-9a-f]{32}$/);
  });

  it('reuses the stored ID so the variant is stable across page views', () => {
    const first = getVariant(KEY);
    const id = window.localStorage.getItem(VISITOR_ID_KEY);
    const getRandomValues = vi.spyOn(crypto, 'getRandomValues');

    expect(getVariant(KEY)).toBe(first);
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBe(id);
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it('keeps an ID created by an earlier version', () => {
    window.localStorage.setItem(VISITOR_ID_KEY, 'legacyid123');
    getVariant(KEY);
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBe('legacyid123');
  });

  it('gives different visitors different IDs', () => {
    getVariant(KEY);
    const first = window.localStorage.getItem(VISITOR_ID_KEY);
    window.localStorage.clear();
    getVariant(KEY);
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).not.toBe(first);
  });

  it('falls back to control and stores nothing when Web Crypto is unavailable', () => {
    vi.stubGlobal('crypto', undefined);
    const mathRandom = vi.spyOn(Math, 'random');

    expect(getVariant(KEY)).toBe('control');
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBeNull();
    expect(mathRandom).not.toHaveBeenCalled();
  });

  it('falls back to control when crypto lacks getRandomValues', () => {
    vi.stubGlobal('crypto', {});
    expect(getVariant(KEY)).toBe('control');
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBeNull();
  });

  it('does not create an ID for a disabled experiment', () => {
    EXPERIMENTS[KEY] = { ...original, enabled: false };
    expect(getVariant(KEY)).toBe('control');
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBeNull();
  });
});
