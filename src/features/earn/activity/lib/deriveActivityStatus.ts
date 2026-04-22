export type ActivityStatus = 'tracking' | 'in_progress' | 'rewarded' | 'needs_attention';

export type ActivityBucket = 'pending' | 'in_progress' | 'completed';

export type DeriveActivityStatusArgs = {
  bucket: ActivityBucket;
  userOfferActivity: { status: string | null; created_at: string | null };
  now?: Date;
};

const ONE_HOUR_MS = 60 * 60 * 1000;

export function deriveActivityStatus(args: DeriveActivityStatusArgs): ActivityStatus {
  const { bucket, userOfferActivity, now = new Date() } = args;

  if (bucket === 'completed') return 'rewarded';
  if (bucket === 'in_progress') return 'in_progress';

  if (userOfferActivity.status === 'RETRY') return 'needs_attention';

  const createdAt = userOfferActivity.created_at;
  if (createdAt) {
    const parsed = Date.parse(createdAt);
    if (!Number.isNaN(parsed) && now.getTime() - parsed > ONE_HOUR_MS) {
      return 'needs_attention';
    }
  }

  return 'tracking';
}
