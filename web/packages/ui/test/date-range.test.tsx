import { renderHook, act } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { rangeProblem, rangeQuery, useDateRange } from '../src';

const now = new Date('2026-12-21T10:00:00Z');

describe('rangeProblem', () => {
  it('accepts a normal range', () => expect(rangeProblem('2026-12-01', '2026-12-20', now)).toBeNull());
  it('accepts today as the end', () => expect(rangeProblem('2026-12-21', '2026-12-21', now)).toBeNull());
  it('rejects the future, reversed and over-long ranges', () => {
    expect(rangeProblem('2026-12-01', '2026-12-22', now)).toBe('future');
    expect(rangeProblem('2026-12-10', '2026-12-01', now)).toBe('order');
    expect(rangeProblem('2025-01-01', '2026-12-01', now)).toBe('long');
    expect(rangeProblem('', '2026-12-01', now)).toBe('incomplete');
  });
});

describe('rangeQuery / useDateRange', () => {
  beforeEach(() => window.localStorage.clear());
  it('maps presets to day counts and custom to dates', () => {
    expect(rangeQuery({ kind: 'preset', days: '30' })).toBe(30);
    expect(rangeQuery({ kind: 'custom', from: '2026-12-01', to: '2026-12-10' })).toEqual({ from: '2026-12-01', to: '2026-12-10' });
  });
  it('remembers a custom range and reads the old plain preset format', () => {
    const { result } = renderHook(() => useDateRange('k'));
    act(() => result.current[1]({ kind: 'custom', from: '2026-01-01', to: '2026-01-31' }));
    const again = renderHook(() => useDateRange('k'));
    expect(again.result.current[0]).toEqual({ kind: 'custom', from: '2026-01-01', to: '2026-01-31' });
    window.localStorage.setItem('old', '90');
    expect(renderHook(() => useDateRange('old')).result.current[0]).toEqual({ kind: 'preset', days: '90' });
  });
});
