'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  InvestigationRecommendation,
  InvestigationToolCall,
} from '@/server/events/types';

// Client-visible shape of a tool call as the drawer renders it. `output` is
// set once the tool_result event arrives; until then the card renders as
// "executing…".
export type InvestigationToolCallDisplay = {
  id: string;
  name: string;
  input: Record<string, unknown>;
  output: unknown;
  pending: boolean;
};

export type InvestigationStatus =
  | 'idle'
  | 'connecting'
  | 'streaming'
  | 'done'
  | 'error';

export type InvestigationState = {
  status: InvestigationStatus;
  thinking: string;
  answer: string;
  toolCalls: InvestigationToolCallDisplay[];
  recommendation: InvestigationRecommendation | null;
  error: string | null;
  atSeq: number | null;
  mode: 'live' | 'demo' | null;
  cached: boolean;
};

type ServerEvent =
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

const INITIAL_STATE: InvestigationState = {
  status: 'idle',
  thinking: '',
  answer: '',
  toolCalls: [],
  recommendation: null,
  error: null,
  atSeq: null,
  mode: null,
  cached: false,
};

function reduceEvent(state: InvestigationState, event: ServerEvent): InvestigationState {
  switch (event.kind) {
    case 'thinking_delta':
      return { ...state, status: 'streaming', thinking: state.thinking + event.text };
    case 'text_delta':
      return { ...state, status: 'streaming', answer: state.answer + event.text };
    case 'tool_use':
      return {
        ...state,
        status: 'streaming',
        toolCalls: [
          ...state.toolCalls,
          { id: event.id, name: event.name, input: event.input, output: null, pending: true },
        ],
      };
    case 'tool_result':
      return {
        ...state,
        toolCalls: state.toolCalls.map((call) =>
          call.id === event.tool_use_id
            ? { ...call, output: event.output, pending: false }
            : call,
        ),
      };
    case 'done':
      return {
        ...state,
        status: 'done',
        recommendation: event.recommendation,
        atSeq: event.at_seq,
        mode: event.mode,
        cached: event.cached,
        // Prefer the server summary for the saved copy; drops trailing whitespace
        // that deltas may have accumulated.
        answer: state.answer || event.summary,
      };
    case 'error':
      return { ...state, status: 'error', error: event.message };
  }
}

type Options = {
  offerId: string | null;
  enabled: boolean;
};

export function useInvestigation({ offerId, enabled }: Options): InvestigationState & {
  reset: () => void;
} {
  const [state, setState] = useState<InvestigationState>(INITIAL_STATE);
  const sourceRef = useRef<EventSource | null>(null);

  const reset = useCallback(() => {
    setState(INITIAL_STATE);
    if (sourceRef.current) {
      sourceRef.current.close();
      sourceRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled || !offerId) {
      reset();
      return;
    }

    setState({ ...INITIAL_STATE, status: 'connecting' });

    const url = `/api/events/investigation/${encodeURIComponent(offerId)}`;
    const source = new EventSource(url);
    sourceRef.current = source;

    const handle = (kind: ServerEvent['kind']) => (raw: MessageEvent) => {
      try {
        const parsed = JSON.parse(raw.data) as ServerEvent;
        if (parsed.kind !== kind) return;
        setState((prev) => reduceEvent(prev, parsed));
        if (parsed.kind === 'done' || parsed.kind === 'error') {
          source.close();
          if (sourceRef.current === source) {
            sourceRef.current = null;
          }
        }
      } catch {
        // malformed frame — ignore
      }
    };

    const kinds: ServerEvent['kind'][] = [
      'thinking_delta',
      'text_delta',
      'tool_use',
      'tool_result',
      'done',
      'error',
    ];
    const listeners = kinds.map((kind) => {
      const listener = handle(kind);
      source.addEventListener(kind, listener as EventListener);
      return { kind, listener };
    });

    const onError = () => {
      setState((prev) =>
        prev.status === 'done' || prev.status === 'error'
          ? prev
          : { ...prev, status: 'error', error: 'Connection lost' },
      );
    };
    source.addEventListener('error', onError);

    return () => {
      for (const { kind, listener } of listeners) {
        source.removeEventListener(kind, listener as EventListener);
      }
      source.removeEventListener('error', onError);
      source.close();
      if (sourceRef.current === source) {
        sourceRef.current = null;
      }
    };
  }, [offerId, enabled, reset]);

  return { ...state, reset };
}
