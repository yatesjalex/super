const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatRelative(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return 'Just now';

  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 'Just now';

  const diffMs = now.getTime() - then;
  if (diffMs < MINUTE_MS) return 'Just now';
  if (diffMs < HOUR_MS) return `${Math.floor(diffMs / MINUTE_MS)} min ago`;
  if (diffMs < DAY_MS) return `${Math.floor(diffMs / HOUR_MS)} h ago`;
  return `${Math.floor(diffMs / DAY_MS)} d ago`;
}
