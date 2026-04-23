import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET } from './route';

const DEALS_GLOBAL_KEY = Symbol.for('super.routers.deals');
const LOG_GLOBAL_KEY = Symbol.for('super.activity.events.log');
const BROADCASTER_GLOBAL_KEY = Symbol.for('super.activity.events.broadcaster');

type GlobalRecord = Record<symbol, unknown> & typeof globalThis;

// Simulates the Vercel split-Lambda case: the SSE function cold-starts on an
// instance that has never handled a tRPC call, so `deals.ts`'s top-level
// `ensureSeeded()` side effect has never run on this instance.
function simulateColdSseLambda(): void {
  const g = globalThis as GlobalRecord;
  delete g[DEALS_GLOBAL_KEY];
  delete g[LOG_GLOBAL_KEY];
  delete g[BROADCASTER_GLOBAL_KEY];
}

async function readFirstFrames(response: Response, ms: number): Promise<string> {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  const chunks: string[] = [];
  const deadline = Date.now() + ms;
  try {
    while (Date.now() < deadline) {
      const timeout = new Promise<{ done: true; value: undefined }>((resolve) =>
        setTimeout(() => resolve({ done: true, value: undefined }), deadline - Date.now()),
      );
      const { done, value } = (await Promise.race([reader.read(), timeout])) as ReadableStreamReadResult<Uint8Array>;
      if (done) break;
      chunks.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return chunks.join('');
}

beforeEach(() => {
  simulateColdSseLambda();
});

describe('GET /api/events/activity', () => {
  it('replays seed events even when the Lambda cold-starts without tRPC', async () => {
    const request = new NextRequest('http://localhost/api/events/activity');
    const response = await GET(request);
    const payload = await readFirstFrames(response, 250);

    const snapshotMatch = payload.match(/event: snapshot\nid: (\d+)\ndata: (\{[^\n]+\})/);
    expect(snapshotMatch, `no snapshot frame in: ${payload.slice(0, 200)}`).not.toBeNull();
    const snapshot = JSON.parse(snapshotMatch![2]) as {
      latest_seq: number;
      replayed_count: number;
    };

    // Before the fix: replayed_count is 0 because the SSE Lambda never imported
    // deals.ts, so ensureSeeded() never ran on this instance. The client sees
    // an empty stream and the Live Ops counter stays stuck at zero.
    expect(snapshot.replayed_count).toBeGreaterThan(0);
    expect(snapshot.latest_seq).toBeGreaterThan(0);
    expect(payload).toContain('event: activity');
  });
});
