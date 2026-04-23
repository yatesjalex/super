import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAdminMode } from './useAdminMode';

const ORIGINAL_SEARCH = window.location.search;

function setSearch(search: string): void {
  window.history.replaceState({}, '', `${window.location.pathname}${search}`);
}

beforeEach(() => {
  setSearch('');
});

afterEach(() => {
  setSearch(ORIGINAL_SEARCH);
});

describe('useAdminMode', () => {
  it('returns false when ?admin is absent', () => {
    const { result } = renderHook(() => useAdminMode());
    expect(result.current).toBe(false);
  });

  it('returns true when ?admin=1', () => {
    setSearch('?admin=1');
    const { result } = renderHook(() => useAdminMode());
    expect(result.current).toBe(true);
  });

  it('returns false for ?admin=0 or other values', () => {
    setSearch('?admin=0');
    const { result } = renderHook(() => useAdminMode());
    expect(result.current).toBe(false);
  });

  it('updates on popstate when the query changes', () => {
    const { result } = renderHook(() => useAdminMode());
    expect(result.current).toBe(false);

    act(() => {
      setSearch('?admin=1');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    expect(result.current).toBe(true);
  });
});
