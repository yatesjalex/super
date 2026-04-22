'use client';

import type { ActivityStatus } from '../lib/deriveActivityStatus';
import type { ActivityOffer } from '../lib/types';
import { OfferActivityCardInProgress } from './OfferActivityCard.InProgress';
import { OfferActivityCardNeedsAttention } from './OfferActivityCard.NeedsAttention';
import { OfferActivityCardRewarded } from './OfferActivityCard.Rewarded';
import { OfferActivityCardTracking } from './OfferActivityCard.Tracking';

type Props = {
  offer: ActivityOffer;
  status: ActivityStatus;
  onSupportClick?: (offer: ActivityOffer) => void;
  onTryAgainClick?: (offer: ActivityOffer) => void;
  onCardClick?: (offer: ActivityOffer) => void;
};

export function OfferActivityCard({
  offer,
  status,
  onSupportClick,
  onTryAgainClick,
  onCardClick,
}: Props) {
  switch (status) {
    case 'tracking':
      return <OfferActivityCardTracking offer={offer} onClick={onCardClick} />;
    case 'in_progress':
      return <OfferActivityCardInProgress offer={offer} onClick={onCardClick} />;
    case 'rewarded':
      return <OfferActivityCardRewarded offer={offer} onClick={onCardClick} />;
    case 'needs_attention':
      return (
        <OfferActivityCardNeedsAttention
          offer={offer}
          onSupportClick={onSupportClick}
          onTryAgainClick={onTryAgainClick}
        />
      );
  }
}
