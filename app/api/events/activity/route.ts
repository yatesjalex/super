import { NextRequest } from 'next/server';
import { ensureSeeded } from '@/server/activity/state';
import { getEventsSince, getLatestSeq } from '@/server/events/log';
import { subscribe } from '@/server/events/broadcaster';
import type { ActivityEvent } from '@/server/events/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const HEARTBEAT_MS = 30_000;
const RETRY_MS = 3_000;

function parseLastEventId(header: string | null): number {
  if (!header) return 0;
  const parsed = Number.parseInt(header, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function sseFrame(event: string | null, data: string, id?: number): string {
  const lines: string[] = [];
  if (event) lines.push(`event: ${event}`);
  if (id !== undefined) lines.push(`id: ${id}`);
  for (const line of data.split('\n')) {
    lines.push(`data: ${line}`);
  }
  lines.push('', '');
  return lines.join('\n');
}

export async function GET(request: NextRequest) {
  // Vercel routes SSE, tRPC, and webhook traffic to separate Lambdas, each
  // with their own in-memory state. A cold SSE Lambda would otherwise send
  // `replayed_count: 0` and strand the client on an empty snapshot. The seed
  // call is idempotent.
  ensureSeeded();

  const encoder = new TextEncoder();
  const lastEventId = parseLastEventId(request.headers.get('last-event-id'));

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let heartbeat: ReturnType<typeof setInterval> | null = null;
      let unsubscribe: (() => void) | null = null;

      const enqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        if (unsubscribe) unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      enqueue(`retry: ${RETRY_MS}\n\n`);

      const replayed = getEventsSince(lastEventId);
      const latestSeq = getLatestSeq();

      enqueue(
        sseFrame(
          'snapshot',
          JSON.stringify({ latest_seq: latestSeq, replayed_count: replayed.length }),
          latestSeq,
        ),
      );

      for (const event of replayed) {
        enqueue(sseFrame('activity', JSON.stringify(event), event.seq));
      }

      const handleEvent = (event: ActivityEvent) => {
        enqueue(sseFrame('activity', JSON.stringify(event), event.seq));
      };

      unsubscribe = subscribe(handleEvent);

      heartbeat = setInterval(() => {
        enqueue(`: hb ${Date.now()}\n\n`);
      }, HEARTBEAT_MS);

      request.signal.addEventListener('abort', cleanup);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
