'use client';

import { AnimatePresence, motion } from 'motion/react';
import { CARD_MORPH_MS } from '@/lib/motion/constants';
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
  onInvestigateClick?: (offer: ActivityOffer) => void;
  onCardClick?: (offer: ActivityOffer) => void;
};

function renderVariant(
  status: ActivityStatus,
  offer: ActivityOffer,
  onSupportClick: Props['onSupportClick'],
  onTryAgainClick: Props['onTryAgainClick'],
  onInvestigateClick: Props['onInvestigateClick'],
  onCardClick: Props['onCardClick'],
) {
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
          onInvestigateClick={onInvestigateClick}
        />
      );
  }
}

export function OfferActivityCard({
  offer,
  status,
  onSupportClick,
  onTryAgainClick,
  onInvestigateClick,
  onCardClick,
}: Props) {
  const transition = { duration: CARD_MORPH_MS / 1000, ease: 'easeOut' as const };

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={status}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={transition}
        style={{ willChange: 'transform, opacity' }}
      >
        {renderVariant(
          status,
          offer,
          onSupportClick,
          onTryAgainClick,
          onInvestigateClick,
          onCardClick,
        )}
      </motion.div>
    </AnimatePresence>
  );
}
