'use client';

import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { AnimatedNumber } from './AnimatedNumber';
import { ProgressRing } from './ProgressRing';
import type { ActivityTotals } from '../lib/deriveActivityTotals';

type Props = {
  totals: ActivityTotals;
  onRedeemClick?: () => void;
  onHistoryClick?: () => void;
};

// Stat row — label + animated value stacked. Used for the 3 stats next to the ring.
function HeroStat({
  label,
  dot,
  children,
}: {
  label: string;
  dot?: string;
  children: React.ReactNode;
}) {
  return (
    <Box>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          fontSize: 11,
          opacity: 0.85,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          fontWeight: 600,
        }}
      >
        {dot && (
          <Box
            aria-hidden
            component="span"
            sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: dot }}
          />
        )}
        {label}
      </Box>
      <Box sx={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.02em' }}>{children}</Box>
    </Box>
  );
}

export function PinkHero({ totals, onRedeemClick, onHistoryClick }: Props) {
  // Incrementing trigger replays the count-up and ring sweep (initial mount
  // fires once; hover replays). Kept as a simple counter so each enter schedules
  // a fresh tween even if the previous one is still running.
  const [trigger, setTrigger] = useState(0);
  const replay = useCallback(() => setTrigger((t) => t + 1), []);

  return (
    <Box
      onMouseEnter={replay}
      onFocus={replay}
      role="region"
      aria-label="My Activity summary"
      sx={{
        borderRadius: 3,
        p: { xs: 3, sm: 4 },
        mb: 3.5,
        position: 'relative',
        overflow: 'hidden',
        color: '#FFFFFF',
        background: (theme) =>
          `radial-gradient(circle at 85% 20%, #F472B6 0%, ${theme.palette.brand.magenta} 55%, ${theme.palette.brand.magentaDark} 100%)`,
        boxShadow: '0 12px 32px rgba(236, 30, 121, 0.25)',
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          right: -80,
          top: -80,
          width: 240,
          height: 240,
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.2)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          right: -40,
          top: -40,
          width: 160,
          height: 160,
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.15)',
        }}
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1.2fr 1fr' },
          gap: { xs: 3, sm: 4 },
          alignItems: 'center',
          position: 'relative',
        }}
      >
        <Box>
          <Typography
            variant="overline"
            sx={{
              fontSize: 13,
              fontWeight: 600,
              opacity: 0.85,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              mb: 0.75,
              display: 'block',
            }}
          >
            My Activity
          </Typography>
          {/* Keyed on trigger so the blur→sharp + scale-in pop replays on hover. */}
          <Box
            key={`hero-big-${trigger}`}
            sx={{
              fontSize: { xs: 40, sm: 52 },
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 1,
              animation: 'heroPop 700ms cubic-bezier(.2,.8,.2,1)',
              '@keyframes heroPop': {
                '0%': { filter: 'blur(6px)', transform: 'scale(0.92)' },
                '100%': { filter: 'blur(0)', transform: 'scale(1)' },
              },
            }}
          >
            <AnimatedNumber
              value={totals.lifetimeEarned}
              duration={900}
              decimals={2}
              prefix="$"
              trigger={trigger}
            />
          </Box>
          <Typography sx={{ fontSize: 14, opacity: 0.92, mt: 1 }}>
            Lifetime rewards earned · {totals.rewardedCount} completed{' '}
            {totals.rewardedCount === 1 ? 'offer' : 'offers'}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1.25, mt: 2.5, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              onClick={onRedeemClick}
              sx={{
                backgroundColor: '#FFFFFF',
                color: 'text.primary',
                '&:hover': { backgroundColor: '#F4F4F7' },
              }}
            >
              Redeem rewards
            </Button>
            <Button
              onClick={onHistoryClick}
              sx={{
                backgroundColor: 'rgba(255,255,255,0.15)',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.35)',
                '&:hover': { backgroundColor: 'rgba(255,255,255,0.22)' },
              }}
            >
              View history
            </Button>
          </Box>
        </Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2.5,
            justifyContent: { xs: 'flex-start', sm: 'center' },
          }}
        >
          <ProgressRing percent={totals.earnedPercent} trigger={trigger} duration={1100} />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            <HeroStat label="Pending" dot="#FFFFFF">
              <AnimatedNumber
                value={totals.pendingRewards}
                duration={800}
                decimals={2}
                prefix="$"
                trigger={trigger}
              />
            </HeroStat>
            <HeroStat label="Potential" dot="rgba(255,255,255,0.55)">
              <AnimatedNumber
                value={totals.potentialEarnings}
                duration={900}
                prefix="$"
                trigger={trigger}
              />
            </HeroStat>
            <HeroStat label="Active offers">
              <AnimatedNumber
                value={totals.activeCount}
                duration={1000}
                trigger={trigger}
              />
            </HeroStat>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
