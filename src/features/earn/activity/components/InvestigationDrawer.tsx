'use client';

import { useCallback, useMemo } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { AnimatePresence, motion } from 'motion/react';
import { trpc } from '@/lib/trpc';
import type { ActivityOffer } from '../lib/types';
import type { InvestigationToolCallDisplay } from '../hooks/useInvestigation';
import { DOCKBAR_HEIGHT } from '@/features/ops/LiveOpsConsole';
import { useInvestigation } from '../hooks/useInvestigation';
import { OfferTile } from './OfferTile';
import { StatusPill } from './StatusPill';

const DRAWER_WIDTH = 520;

// Human-readable labels for each tool the agent can call. Keyed by the tool
// name defined in src/server/ai/tools.ts. Keep in sync.
const TOOL_LABELS: Record<string, string> = {
  queryOfferEvents: 'Reading the event log',
  queryPartnerStatus: 'Checking partner attribution',
  queryUserOfferHistory: 'Reviewing your history with this partner',
};

function labelForTool(name: string): string {
  return TOOL_LABELS[name] ?? name;
}

export type InvestigationRecommendedAction = 'recheck_attribution' | 'contact_support';

type Props = {
  offer: ActivityOffer | null;
  open: boolean;
  onClose: () => void;
  onRecommendedAction?: (offer: ActivityOffer, action: InvestigationRecommendedAction) => void;
  // True while a recommended-action mutation is in flight. Drawer keeps the
  // button disabled and shows a spinner so the user gets clear feedback.
  recommendedActionPending?: boolean;
};

export function InvestigationDrawer({
  offer,
  open,
  onClose,
  onRecommendedAction,
  recommendedActionPending = false,
}: Props) {
  const theme = useTheme();
  const offerId = offer?.id ?? null;

  const cachedQuery = trpc.deals.getInvestigation.useQuery(
    { offer_id: offerId ?? '' },
    { enabled: open && offerId !== null, refetchOnWindowFocus: false },
  );

  // Stream a fresh investigation unless we already have a cached one for the
  // current latest_seq. Re-opening the drawer on unchanged state rehydrates
  // from the event log without a second API call.
  const hasCached = cachedQuery.data?.cached !== null && cachedQuery.data?.cached !== undefined;
  const streamEnabled = open && offerId !== null && cachedQuery.isSuccess && !hasCached;

  const investigation = useInvestigation({
    offerId,
    enabled: streamEnabled,
  });

  const cached = cachedQuery.data?.cached ?? null;
  const status = cached ? 'done' : investigation.status;
  const answer = cached ? cached.summary : investigation.answer;
  const recommendation = cached ? cached.recommendation : investigation.recommendation;
  const toolCalls: InvestigationToolCallDisplay[] = cached
    ? cached.tool_calls.map((call) => ({
        id: call.id,
        name: call.name,
        input: call.input,
        output: call.output,
        pending: false,
      }))
    : investigation.toolCalls;

  const displayAnswer = useMemo(() => stripRecommendedSection(answer), [answer]);

  const handleRecommendedClick = useCallback(() => {
    if (!offer || !recommendation) return;
    if (
      recommendation.action === 'recheck_attribution' ||
      recommendation.action === 'contact_support'
    ) {
      onRecommendedAction?.(offer, recommendation.action);
    }
  }, [offer, recommendation, onRecommendedAction]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        role: 'dialog',
        'aria-label': 'Investigation',
        'aria-modal': true,
        sx: {
          width: { xs: '100%', sm: DRAWER_WIDTH },
          maxWidth: '100%',
          backgroundColor: theme.palette.glass.pageBg,
        },
      }}
    >
      {offer && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              px: 3,
              py: 2.5,
              borderBottom: `1px solid ${theme.palette.divider}`,
            }}
          >
            <OfferTile id={offer.id} title={offer.title} size={40} rounded={10} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                variant="overline"
                sx={{
                  color: 'text.secondary',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  display: 'block',
                }}
              >
                Why is this stuck?
              </Typography>
              <Typography
                sx={{
                  fontWeight: 700,
                  fontSize: 16,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {offer.title}
              </Typography>
            </Box>
            <StatusPill status="needs_attention" />
            <IconButton onClick={onClose} aria-label="Close investigation" size="small">
              <CloseGlyph />
            </IconButton>
          </Box>

          <Box
            sx={{
              flex: 1,
              overflowY: 'auto',
              px: 3,
              py: 2.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 2.5,
            }}
          >
            {cachedQuery.isLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={14} />
                <Typography variant="body2" color="text.secondary">
                  Loading…
                </Typography>
              </Box>
            )}

            <ProgressTicker status={status} toolCalls={toolCalls} />

            <AnswerPanel status={status} answer={displayAnswer} />

            {status === 'error' && (
              <Typography variant="body2" sx={{ color: 'error.main' }}>
                {investigation.error ?? 'Something went wrong while investigating.'}
              </Typography>
            )}
          </Box>

          {recommendation && (
            <Box
              sx={{
                px: 3,
                pt: 2.25,
                pb: `calc(${theme.spacing(2.25)} + ${DOCKBAR_HEIGHT}px)`,
                borderTop: `1px solid ${theme.palette.divider}`,
                backgroundColor: theme.palette.surface.muted,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
              }}
            >
              <Typography
                variant="overline"
                sx={{
                  color: 'text.secondary',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                }}
              >
                Recommended next step
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                {recommendation.label}
              </Typography>
              {(recommendation.action === 'recheck_attribution' ||
                recommendation.action === 'contact_support') &&
                onRecommendedAction && (
                  <Button
                    variant="contained"
                    onClick={handleRecommendedClick}
                    disabled={recommendedActionPending}
                    startIcon={
                      recommendedActionPending ? (
                        <CircularProgress size={14} color="inherit" />
                      ) : undefined
                    }
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    {recommendation.action === 'recheck_attribution'
                      ? recommendedActionPending
                        ? 'Re-checking…'
                        : 'Re-check attribution'
                      : 'Contact support'}
                  </Button>
                )}
            </Box>
          )}
        </Box>
      )}
    </Drawer>
  );
}

// Friendly live-status list. Each step becomes a row with a spinner while
// the tool is executing, then a check mark once the result arrives. Hides
// the raw tool args / outputs / thinking tokens — users don't need to see
// the agent's internals.
function ProgressTicker({
  status,
  toolCalls,
}: {
  status: 'idle' | 'connecting' | 'streaming' | 'done' | 'error';
  toolCalls: InvestigationToolCallDisplay[];
}) {
  const theme = useTheme();
  const isWorking = status === 'connecting' || status === 'streaming';

  if (status === 'idle' || (status === 'connecting' && toolCalls.length === 0)) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CircularProgress size={14} />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Investigating…
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        backgroundColor: theme.palette.surface.muted,
        px: 2,
        py: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <AnimatePresence initial={false}>
        {toolCalls.map((call) => (
          <motion.div
            key={call.id}
            layout
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <StepIcon done={!call.pending} />
              <Typography variant="body2" sx={{ color: 'text.primary' }}>
                {labelForTool(call.name)}
              </Typography>
            </Box>
          </motion.div>
        ))}
      </AnimatePresence>
      {isWorking && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <CircularProgress size={14} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Preparing recommendation…
          </Typography>
        </Box>
      )}
    </Box>
  );
}

function StepIcon({ done }: { done: boolean }) {
  const theme = useTheme();
  if (!done) {
    return <CircularProgress size={14} />;
  }
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 16,
        height: 16,
        fill: 'none',
        stroke: theme.palette.success?.main ?? '#2e7d32',
        strokeWidth: 2.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <polyline points="20 6 9 17 4 12" />
    </Box>
  );
}

function AnswerPanel({
  status,
  answer,
}: {
  status: 'idle' | 'connecting' | 'streaming' | 'done' | 'error';
  answer: string;
}) {
  if (status === 'idle' || status === 'connecting' || status === 'error') {
    return null;
  }
  if (!answer) {
    return null;
  }

  return (
    <Box
      sx={{
        fontSize: 14,
        lineHeight: 1.6,
        color: 'text.primary',
        '& p': { m: 0, mb: 1.25 },
        '& p:last-child': { mb: 0 },
        '& code': { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 },
      }}
    >
      {renderMarkdown(answer)}
    </Box>
  );
}

// Strip the "## Recommended next step" trailing section from the answer
// markdown — the footer already surfaces that recommendation as a labeled
// button, so keeping it in the body duplicates content.
function stripRecommendedSection(text: string): string {
  const idx = text.toLowerCase().indexOf('## recommended next step');
  return idx >= 0 ? text.slice(0, idx).trim() : text.trim();
}

// Minimal markdown renderer — paragraphs, inline code, and **bold**. We no
// longer render headings inline because the only heading the agent emits is
// "## Recommended next step", which gets stripped above.
function renderMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  const nodes: React.ReactNode[] = [];
  let paragraphBuffer: string[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length === 0) return;
    const content = paragraphBuffer.join(' ').trim();
    paragraphBuffer = [];
    if (content) {
      nodes.push(<p key={`p-${nodes.length}`}>{renderInline(content)}</p>);
    }
  };

  for (const line of lines) {
    if (line.trim() === '') {
      flushParagraph();
      continue;
    }
    paragraphBuffer.push(line);
  }
  flushParagraph();
  return nodes;
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;
  while (remaining.length > 0) {
    const codeMatch = remaining.match(/^(.*?)`([^`]+)`/);
    const boldMatch = remaining.match(/^(.*?)\*\*([^*]+)\*\*/);
    const pickCode =
      codeMatch && (!boldMatch || codeMatch[1].length <= boldMatch[1].length);
    if (pickCode && codeMatch) {
      if (codeMatch[1]) parts.push(codeMatch[1]);
      parts.push(<code key={`c-${key++}`}>{codeMatch[2]}</code>);
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }
    if (boldMatch) {
      if (boldMatch[1]) parts.push(boldMatch[1]);
      parts.push(<strong key={`b-${key++}`}>{boldMatch[2]}</strong>);
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }
    parts.push(remaining);
    break;
  }
  return parts;
}

function CloseGlyph() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 18,
        height: 18,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </Box>
  );
}
