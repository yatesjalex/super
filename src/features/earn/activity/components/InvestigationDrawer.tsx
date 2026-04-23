'use client';

import { useCallback, useMemo, useState } from 'react';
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
import { useInvestigation } from '../hooks/useInvestigation';
import { OfferTile } from './OfferTile';
import { StatusPill } from './StatusPill';

const DRAWER_WIDTH = 520;

type Props = {
  offer: ActivityOffer | null;
  open: boolean;
  onClose: () => void;
  onRecommendedAction?: (offer: ActivityOffer, action: 'recheck_attribution') => void;
};

export function InvestigationDrawer({
  offer,
  open,
  onClose,
  onRecommendedAction,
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
  const thinking = cached ? '' : investigation.thinking;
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
  const demoMode = cachedQuery.data?.demo_mode === true || investigation.mode === 'demo';

  const [reasoningOpen, setReasoningOpen] = useState(true);

  const handleRecommendedClick = useCallback(() => {
    if (!offer || !recommendation) return;
    if (recommendation.action === 'recheck_attribution') {
      onRecommendedAction?.(offer, 'recheck_attribution');
    }
  }, [offer, recommendation, onRecommendedAction]);

  const toggleReasoning = useCallback(() => setReasoningOpen((v) => !v), []);

  const thinkingBlocks = useMemo(() => thinking.split(/\n{2,}/).filter(Boolean), [thinking]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      aria-label="Investigation"
      PaperProps={{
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
                Investigation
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
              py: 2,
              display: 'flex',
              flexDirection: 'column',
              gap: 2.5,
            }}
          >
            {cachedQuery.isLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={14} />
                <Typography variant="body2" color="text.secondary">
                  Loading prior investigation…
                </Typography>
              </Box>
            )}

            {demoMode && (
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  fontStyle: 'italic',
                }}
              >
                Running in demo mode — real investigations require ANTHROPIC_API_KEY.
              </Typography>
            )}

            <ReasoningPanel
              open={reasoningOpen}
              onToggle={toggleReasoning}
              status={status}
              thinkingBlocks={thinkingBlocks}
              toolCalls={toolCalls}
            />

            <AnswerPanel status={status} answer={answer} />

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
                py: 2.25,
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
              {recommendation.action === 'recheck_attribution' && onRecommendedAction && (
                <Button
                  variant="contained"
                  onClick={handleRecommendedClick}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Re-check attribution
                </Button>
              )}
            </Box>
          )}
        </Box>
      )}
    </Drawer>
  );
}

function ReasoningPanel({
  open,
  onToggle,
  status,
  thinkingBlocks,
  toolCalls,
}: {
  open: boolean;
  onToggle: () => void;
  status: 'idle' | 'connecting' | 'streaming' | 'done' | 'error';
  thinkingBlocks: string[];
  toolCalls: InvestigationToolCallDisplay[];
}) {
  const theme = useTheme();
  const streaming = status === 'streaming' || status === 'connecting';

  return (
    <Box
      sx={{
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        backgroundColor: theme.palette.surface.muted,
        overflow: 'hidden',
      }}
    >
      <Box
        component="button"
        onClick={onToggle}
        aria-expanded={open}
        sx={{
          appearance: 'none',
          border: 0,
          background: 'transparent',
          width: '100%',
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          cursor: 'pointer',
          color: 'text.primary',
          font: 'inherit',
          textAlign: 'left',
        }}
      >
        <Typography
          variant="overline"
          sx={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em' }}
        >
          Reasoning
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {toolCalls.length} tool call{toolCalls.length === 1 ? '' : 's'}
          {streaming ? ' · streaming…' : ''}
        </Typography>
        <Box sx={{ ml: 'auto' }}>
          <ChevronGlyph direction={open ? 'up' : 'down'} />
        </Box>
      </Box>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            <Box
              sx={{
                px: 2,
                pb: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
                fontFamily:
                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                fontSize: 12,
              }}
            >
              {thinkingBlocks.map((block, idx) => (
                <Box
                  key={`thinking-${idx}`}
                  sx={{ color: 'text.secondary', fontStyle: 'italic', lineHeight: 1.55 }}
                >
                  {block}
                </Box>
              ))}
              <AnimatePresence initial={false}>
                {toolCalls.map((call) => (
                  <motion.div
                    key={call.id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                  >
                    <ToolCallCard call={call} />
                  </motion.div>
                ))}
              </AnimatePresence>
              {thinkingBlocks.length === 0 && toolCalls.length === 0 && streaming && (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Waiting for the agent to start…
                </Typography>
              )}
            </Box>
          </motion.div>
        )}
      </AnimatePresence>
    </Box>
  );
}

function ToolCallCard({ call }: { call: InvestigationToolCallDisplay }) {
  const theme = useTheme();
  const inputSerialized = Object.entries(call.input)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(', ');
  const outputSerialized = call.pending
    ? '⏳ executing…'
    : formatOutput(call.output);

  return (
    <Box
      sx={{
        borderRadius: 1.5,
        border: `1px solid ${theme.palette.divider}`,
        backgroundColor: 'background.paper',
        p: 1.25,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
      }}
    >
      <Typography
        component="code"
        sx={{
          fontSize: 12,
          fontWeight: 600,
          color: 'text.primary',
          wordBreak: 'break-all',
        }}
      >
        {call.name}({inputSerialized})
      </Typography>
      <Box
        component="pre"
        aria-label={`${call.name} output`}
        sx={{
          m: 0,
          fontSize: 11,
          color: 'text.secondary',
          lineHeight: 1.55,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {outputSerialized}
      </Box>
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
  if (status === 'idle' || status === 'connecting') {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <CircularProgress size={14} />
        <Typography variant="body2" color="text.secondary">
          Investigating…
        </Typography>
      </Box>
    );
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
        '& h2': { fontSize: 13, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'text.secondary', mt: 2, mb: 0.5 },
        '& code': { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 },
      }}
    >
      {renderMarkdown(answer)}
    </Box>
  );
}

// Tiny markdown renderer — supports the subset we need for the answer:
// paragraphs, `inline code`, **bold**, and `##` headings. Not a full parser;
// just enough for the tone the system prompt produces.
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
    if (line.startsWith('## ')) {
      flushParagraph();
      nodes.push(<h2 key={`h-${nodes.length}`}>{line.slice(3).trim()}</h2>);
      continue;
    }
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

function formatOutput(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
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

function ChevronGlyph({ direction }: { direction: 'up' | 'down' }) {
  const points = direction === 'up' ? '18 15 12 9 6 15' : '6 9 12 15 18 9';
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 24 24"
      sx={{
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }}
    >
      <polyline points={points} />
    </Box>
  );
}
