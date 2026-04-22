import type { FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch';

export const SCENARIOS = [
  'mixed',
  'tracking',
  'in-progress',
  'rewarded',
  'needs-attention',
] as const;

export type Scenario = (typeof SCENARIOS)[number];

export function resolveScenario(raw: string | null | undefined): Scenario {
  if (raw && (SCENARIOS as readonly string[]).includes(raw)) {
    return raw as Scenario;
  }
  return 'mixed';
}

export function createContext({ req }: FetchCreateContextFnOptions) {
  const url = new URL(req.url);
  return { scenario: resolveScenario(url.searchParams.get('scenario')) };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
