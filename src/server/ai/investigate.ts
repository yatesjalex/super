import type Anthropic from '@anthropic-ai/sdk';
import { appendEvent, getLatestSeq } from '@/server/events/log';
import { getOfferSnapshot } from '@/server/routers/deals';
import type {
  InvestigationRecommendation,
  InvestigationToolCall,
} from '@/server/events/types';
import { getAnthropicClient, isDemoMode } from './anthropic';
import { findCachedInvestigation } from './cache';
import { INVESTIGATION_SYSTEM_PROMPT, INVESTIGATION_MODEL } from './system-prompt';
import { INVESTIGATION_TOOLS, runTool } from './tools';

export type InvestigationStreamEvent =
  | { kind: 'thinking_delta'; text: string }
  | { kind: 'text_delta'; text: string }
  | { kind: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { kind: 'tool_result'; tool_use_id: string; output: unknown; is_error: boolean }
  | {
      kind: 'done';
      summary: string;
      recommendation: InvestigationRecommendation | null;
      tool_calls: InvestigationToolCall[];
      at_seq: number;
      mode: 'live' | 'demo';
      cached: boolean;
    }
  | { kind: 'error'; message: string };

const MAX_ITERATIONS = 6;
const MAX_TOKENS = 4096;

// Derive a recommended action from the final markdown answer. We prefer
// 'recheck_attribution' because it has an associated webhook we can fire
// from the drawer; 'contact_support' and 'wait' are non-actionable cues.
function parseRecommendation(markdown: string): InvestigationRecommendation | null {
  const lower = markdown.toLowerCase();
  if (lower.includes('re-check attribution') || lower.includes('recheck attribution')) {
    return {
      label: 'Re-check attribution',
      action: 'recheck_attribution',
      partner_event: 'attribution_verified',
    };
  }
  if (lower.includes('contact support')) {
    return { label: 'Contact support', action: 'contact_support' };
  }
  if (lower.includes('wait and see') || lower.includes('wait a bit')) {
    return { label: 'Wait and see', action: 'wait' };
  }
  return null;
}

function extractSummary(markdown: string): string {
  const idx = markdown.toLowerCase().indexOf('## recommended next step');
  return idx >= 0 ? markdown.slice(0, idx).trim() : markdown.trim();
}

export async function* streamInvestigation(
  offerId: string,
): AsyncGenerator<InvestigationStreamEvent, void, void> {
  const snapshot = getOfferSnapshot(offerId);
  if (!snapshot) {
    yield { kind: 'error', message: `Offer ${offerId} not found` };
    return;
  }

  const atSeq = getLatestSeq();
  const cached = findCachedInvestigation(offerId, atSeq);
  if (cached) {
    for (const call of cached.tool_calls) {
      yield { kind: 'tool_use', id: call.id, name: call.name, input: call.input };
      yield { kind: 'tool_result', tool_use_id: call.id, output: call.output, is_error: false };
    }
    yield { kind: 'text_delta', text: cached.summary };
    yield {
      kind: 'done',
      summary: cached.summary,
      recommendation: cached.recommendation,
      tool_calls: cached.tool_calls,
      at_seq: cached.at_seq,
      mode: 'live',
      cached: true,
    };
    return;
  }

  const client = getAnthropicClient();
  const toolCalls: InvestigationToolCall[] = [];
  let finalText = '';

  if (client === null || isDemoMode()) {
    for await (const event of runDemoInvestigation(offerId, snapshot.partner_slug)) {
      if (event.kind === 'tool_use') {
        toolCalls.push({
          id: event.id,
          name: event.name,
          input: event.input,
          output: null,
        });
      } else if (event.kind === 'tool_result') {
        const match = toolCalls.find((c) => c.id === event.tool_use_id);
        if (match) match.output = event.output;
      } else if (event.kind === 'text_delta') {
        finalText += event.text;
      }
      yield event;
    }
  } else {
    try {
      for await (const event of runLiveInvestigation(client, offerId, snapshot.partner_slug)) {
        if (event.kind === 'tool_use') {
          toolCalls.push({
            id: event.id,
            name: event.name,
            input: event.input,
            output: null,
          });
        } else if (event.kind === 'tool_result') {
          const match = toolCalls.find((c) => c.id === event.tool_use_id);
          if (match) match.output = event.output;
        } else if (event.kind === 'text_delta') {
          finalText += event.text;
        }
        yield event;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      yield { kind: 'error', message };
      return;
    }
  }

  const summary = extractSummary(finalText);
  const recommendation = parseRecommendation(finalText);

  appendEvent({
    kind: 'investigation_completed',
    actor: { kind: 'system' },
    offer_id: offerId,
    at_seq: atSeq,
    summary,
    recommendation,
    tool_calls: toolCalls,
  });

  yield {
    kind: 'done',
    summary,
    recommendation,
    tool_calls: toolCalls,
    at_seq: atSeq,
    mode: isDemoMode() ? 'demo' : 'live',
    cached: false,
  };
}

async function* runLiveInvestigation(
  client: Anthropic,
  offerId: string,
  partnerSlug: string,
): AsyncGenerator<InvestigationStreamEvent, void, void> {
  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: `Investigate offer_id="${offerId}" (partner_slug="${partnerSlug}", user_id="demo-user"). Start with queryOfferEvents, then queryPartnerStatus. Explain why the offer is stuck and what should happen next.`,
    },
  ];

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    const stream = client.messages.stream({
      model: INVESTIGATION_MODEL,
      max_tokens: MAX_TOKENS,
      thinking: { type: 'adaptive' },
      system: [
        {
          type: 'text',
          text: INVESTIGATION_SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      tools: INVESTIGATION_TOOLS,
      messages,
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta') {
        if (event.delta.type === 'thinking_delta') {
          yield { kind: 'thinking_delta', text: event.delta.thinking };
        } else if (event.delta.type === 'text_delta') {
          yield { kind: 'text_delta', text: event.delta.text };
        }
      }
    }

    const finalMessage = await stream.finalMessage();
    messages.push({ role: 'assistant', content: finalMessage.content });

    const toolUseBlocks = finalMessage.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
    );

    if (finalMessage.stop_reason === 'end_turn' || toolUseBlocks.length === 0) {
      return;
    }

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const block of toolUseBlocks) {
      const input = (block.input ?? {}) as Record<string, unknown>;
      yield { kind: 'tool_use', id: block.id, name: block.name, input };
      const result = runTool(block.name, input);
      if (result.ok) {
        yield {
          kind: 'tool_result',
          tool_use_id: block.id,
          output: result.output,
          is_error: false,
        };
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify(result.output),
        });
      } else {
        yield {
          kind: 'tool_result',
          tool_use_id: block.id,
          output: result.error,
          is_error: true,
        };
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: result.error,
          is_error: true,
        });
      }
    }

    messages.push({ role: 'user', content: toolResults });
  }
}

// Demo-mode simulator. Mirrors the live flow shape — two tool calls, thinking
// chunks, streamed markdown answer — so the UI behaves identically whether or
// not ANTHROPIC_API_KEY is set. Used in tests and as the preview-URL fallback.
async function* runDemoInvestigation(
  offerId: string,
  partnerSlug: string,
): AsyncGenerator<InvestigationStreamEvent, void, void> {
  const eventsCallId = 'toolu_demo_events';
  const partnerCallId = 'toolu_demo_partner';

  const thinking = [
    'Pulling the event log for this offer to anchor what actually happened.\n',
    'Offer status looks pending. I want to see what the partner is reporting before making a call.\n',
  ];
  for (const chunk of thinking) {
    yield { kind: 'thinking_delta', text: chunk };
    await sleep(20);
  }

  yield {
    kind: 'tool_use',
    id: eventsCallId,
    name: 'queryOfferEvents',
    input: { offer_id: offerId },
  };
  const eventsResult = runTool('queryOfferEvents', { offer_id: offerId });
  const eventsOutput = eventsResult.ok ? eventsResult.output : [];
  yield {
    kind: 'tool_result',
    tool_use_id: eventsCallId,
    output: eventsOutput,
    is_error: !eventsResult.ok,
  };

  yield { kind: 'thinking_delta', text: 'Now checking partner attribution status.\n' };
  await sleep(20);

  yield {
    kind: 'tool_use',
    id: partnerCallId,
    name: 'queryPartnerStatus',
    input: { partner_slug: partnerSlug, offer_id: offerId },
  };
  const partnerResult = runTool('queryPartnerStatus', {
    partner_slug: partnerSlug,
    offer_id: offerId,
  });
  const partnerOutput = partnerResult.ok
    ? partnerResult.output
    : { known_issues: [] as string[] };
  yield {
    kind: 'tool_result',
    tool_use_id: partnerCallId,
    output: partnerOutput,
    is_error: !partnerResult.ok,
  };

  const known = extractKnownIssues(partnerOutput);
  const hasLag = known.includes('ios_attribution_lag_24h');

  const paragraphs = hasLag
    ? [
        `This offer is stuck because the partner hasn't confirmed attribution yet. ${partnerSlug} currently reports a known issue flagged \`ios_attribution_lag_24h\` — iOS attribution is typically delayed by up to 24 hours on this partner's SDK.\n\n`,
        'The event log shows the offer moved to RETRY after the initial check; nothing malicious is happening, the partner is just catching up.\n\n',
        '## Recommended next step\n',
        'Re-check attribution now — the partner has almost certainly caught up and the re-check will flip this back to In Progress.\n',
      ]
    : [
        `The offer has been stuck in its current state for a while, and ${partnerSlug} reports no known issues.\n\n`,
        "Based on the event log, nothing has happened in the last few cycles, so a manual re-check is the cheapest next step.\n\n",
        '## Recommended next step\n',
        'Re-check attribution — if that still fails, contact support with the offer id.\n',
      ];

  for (const para of paragraphs) {
    for (const chunk of chunkText(para, 24)) {
      yield { kind: 'text_delta', text: chunk };
      await sleep(12);
    }
  }
}

function extractKnownIssues(output: unknown): string[] {
  if (typeof output !== 'object' || output === null) return [];
  const maybe = (output as { known_issues?: unknown }).known_issues;
  if (!Array.isArray(maybe)) return [];
  return maybe.filter((x): x is string => typeof x === 'string');
}

function chunkText(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) {
    out.push(text.slice(i, i + size));
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
