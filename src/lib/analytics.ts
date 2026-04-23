export type TrackEvent =
  | 'my_activity_viewed'
  | 'my_activity_refresh_clicked'
  | 'my_activity_card_clicked'
  | 'my_activity_support_clicked'
  | 'my_activity_try_again_clicked'
  | 'my_activity_redeem_clicked'
  | 'my_activity_history_clicked'
  | 'my_activity_needs_attention_review_clicked'
  | 'my_activity_chip_tab_clicked'
  | 'my_activity_coming_soon_opened'
  | 'my_activity_ada_continue_clicked'
  | 'my_activity_partner_webhook_fired'
  | 'my_activity_investigate_clicked'
  | 'my_activity_investigation_action_clicked';

export function track(event: TrackEvent, props: Record<string, unknown> = {}): void {
  console.log('[track]', event, props);
}
