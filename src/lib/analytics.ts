export type TrackEvent =
  | 'my_activity_viewed'
  | 'my_activity_refresh_clicked'
  | 'my_activity_card_clicked'
  | 'my_activity_support_clicked'
  | 'my_activity_try_again_clicked';

export function track(event: TrackEvent, props: Record<string, unknown> = {}): void {
  console.log('[track]', event, props);
}
