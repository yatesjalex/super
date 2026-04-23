'use client';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import { latencyLink } from './telemetry/latencyLink';
import { trpc } from './trpc';

function forwardScenario(input: RequestInfo | URL): string {
  if (typeof window === 'undefined') return String(input);
  const pageScenario = new URL(window.location.href).searchParams.get('scenario');
  if (!pageScenario) return String(input);
  const next = new URL(String(input), window.location.origin);
  next.searchParams.set('scenario', pageScenario);
  return next.toString();
}

export function TrpcProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
        },
      }),
  );
  const [client] = useState(() =>
    trpc.createClient({
      links: [
        latencyLink,
        httpBatchLink({
          url: '/api/trpc',
          fetch(input, init) {
            return fetch(forwardScenario(input), init);
          },
        }),
      ],
    }),
  );

  return (
    <trpc.Provider client={client} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}
