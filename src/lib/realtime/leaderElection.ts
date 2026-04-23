const STORAGE_KEY = 'super-activity-sse-leader:v2';
const LOCK_TTL_MS = 3_000;

type Lock = {
  tabId: string;
  expiresAt: number;
};

function readLock(): Lock | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Lock>;
    if (typeof parsed.tabId !== 'string' || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    return { tabId: parsed.tabId, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function writeLock(lock: Lock): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lock));
  } catch {
    // quota, private mode, etc. — act as a follower
  }
}

function clearLock(tabId: string): void {
  if (typeof localStorage === 'undefined') return;
  const current = readLock();
  if (current && current.tabId === tabId) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function isLockHeldBy(tabId: string, now = Date.now()): boolean {
  const lock = readLock();
  if (!lock) return false;
  if (lock.expiresAt <= now) return false;
  return lock.tabId === tabId;
}

export function isLockExpired(now = Date.now()): boolean {
  const lock = readLock();
  if (!lock) return true;
  return lock.expiresAt <= now;
}

export function tryAcquire(tabId: string, now = Date.now()): boolean {
  const existing = readLock();
  if (existing && existing.expiresAt > now && existing.tabId !== tabId) {
    return false;
  }
  writeLock({ tabId, expiresAt: now + LOCK_TTL_MS });
  return true;
}

export function refreshLock(tabId: string, now = Date.now()): boolean {
  const existing = readLock();
  if (!existing) {
    writeLock({ tabId, expiresAt: now + LOCK_TTL_MS });
    return true;
  }
  if (existing.tabId !== tabId && existing.expiresAt > now) {
    return false;
  }
  writeLock({ tabId, expiresAt: now + LOCK_TTL_MS });
  return true;
}

export function releaseLock(tabId: string): void {
  clearLock(tabId);
}

export const LEADER_STORAGE_KEY = STORAGE_KEY;
export const LEADER_LOCK_TTL_MS = LOCK_TTL_MS;
