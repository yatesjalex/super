import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEADER_LOCK_TTL_MS,
  LEADER_STORAGE_KEY,
  isLockExpired,
  isLockHeldBy,
  refreshLock,
  releaseLock,
  tryAcquire,
} from './leaderElection';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('leaderElection', () => {
  it('acquires leadership when no lock exists', () => {
    const now = 1_000_000;
    expect(tryAcquire('tab-a', now)).toBe(true);
    expect(isLockHeldBy('tab-a', now)).toBe(true);
  });

  it('refuses acquisition when another tab holds a live lock', () => {
    const now = 1_000_000;
    expect(tryAcquire('tab-a', now)).toBe(true);
    expect(tryAcquire('tab-b', now)).toBe(false);
    expect(isLockHeldBy('tab-a', now)).toBe(true);
    expect(isLockHeldBy('tab-b', now)).toBe(false);
  });

  it('allows a new tab to claim leadership after the lock expires', () => {
    const now = 1_000_000;
    expect(tryAcquire('tab-a', now)).toBe(true);
    const later = now + LEADER_LOCK_TTL_MS + 1;
    expect(isLockExpired(later)).toBe(true);
    expect(tryAcquire('tab-b', later)).toBe(true);
    expect(isLockHeldBy('tab-b', later)).toBe(true);
  });

  it('refreshLock extends its own lease', () => {
    const now = 1_000_000;
    tryAcquire('tab-a', now);
    const later = now + 2_000;
    expect(refreshLock('tab-a', later)).toBe(true);
    const afterRefresh = later + LEADER_LOCK_TTL_MS - 1;
    expect(isLockHeldBy('tab-a', afterRefresh)).toBe(true);
  });

  it('refreshLock refuses to clobber an active foreign lock', () => {
    const now = 1_000_000;
    tryAcquire('tab-a', now);
    expect(refreshLock('tab-b', now)).toBe(false);
    expect(isLockHeldBy('tab-a', now)).toBe(true);
  });

  it('releaseLock clears only my own lock', () => {
    const now = 1_000_000;
    tryAcquire('tab-a', now);
    releaseLock('tab-b');
    expect(isLockHeldBy('tab-a', now)).toBe(true);
    releaseLock('tab-a');
    expect(localStorage.getItem(LEADER_STORAGE_KEY)).toBeNull();
  });
});
