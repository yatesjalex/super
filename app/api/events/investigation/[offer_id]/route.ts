import { NextRequest } from 'next/server';
import { streamInvestigation } from '@/server/ai/investigate';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const RETRY_MS = 3_000;

function sseFrame(event: string, data: string): string {
  const lines: string[] = [`event: ${event}`];
  for (const line of data.split('\n')) {
    lines.push(`data: ${line}`);
  }
  lines.push('', '');
  return lines.join('\n');
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ offer_id: string }> },
) {
  const { offer_id } = await context.params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;

      const enqueue = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const close = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener('abort', close);

      enqueue(`retry: ${RETRY_MS}\n\n`);

      try {
        for await (const event of streamInvestigation(offer_id)) {
          if (closed) break;
          enqueue(sseFrame(event.kind, JSON.stringify(event)));
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        enqueue(sseFrame('error', JSON.stringify({ kind: 'error', message })));
      } finally {
        close();
      }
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
