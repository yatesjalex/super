import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRefreshActivity } from './useRefreshActivity';

const invalidate = vi.fn();

vi.mock('@/lib/trpc', () => ({
  trpc: {
    useUtils: () => ({
      deals: {
        getActivityOfferPlacements: {
          invalidate: (...args: unknown[]) => invalidate(...args),
        },
      },
    }),
  },
}));

beforeEach(() => {
  invalidate.mockReset();
  invalidate.mockResolvedValue(undefined);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-04-21T12:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useRefreshActivity', () => {
  it('invalidates the activity query on first call', () => {
    const { result } = renderHook(() => useRefreshActivity());
    act(() => result.current.refresh());
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('throttles successive calls within 10s', () => {
    const { result } = renderHook(() => useRefreshActivity());

    act(() => result.current.refresh());
    act(() => result.current.refresh());
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    act(() => result.current.refresh());

    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('allows another refresh after the 10s window', () => {
    const { result } = renderHook(() => useRefreshActivity());

    act(() => result.current.refresh());
    act(() => {
      vi.advanceTimersByTime(10_001);
    });
    act(() => result.current.refresh());

    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('sets isRefreshing while the invalidation is in flight', async () => {
    let resolveInvalidate: (() => void) | undefined;
    invalidate.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveInvalidate = resolve;
        }),
    );

    const { result } = renderHook(() => useRefreshActivity());

    act(() => result.current.refresh());
    expect(result.current.isRefreshing).toBe(true);

    await act(async () => {
      resolveInvalidate?.();
      await Promise.resolve();
    });
    expect(result.current.isRefreshing).toBe(false);
  });
});
