import { HydrationBoundary } from '@tanstack/react-query';
import { createServerSideHelpers } from '@trpc/react-query/server';
import { resolveScenario } from '@/server/context';
import { appRouter } from '@/server/routers/_app';
import MyActivityClient from './MyActivityClient';

type PageProps = {
  searchParams: Promise<{ scenario?: string | string[] }>;
};

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

// Server Component. Prefetches the activity payload on the server and hands it
// to the client via React Query's HydrationBoundary. The client's useQuery
// picks up the cached data synchronously on mount, so the first paint shows
// real cards instead of the skeleton.
export default async function MyActivityPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const scenario = resolveScenario(firstValue(params.scenario));

  const helpers = createServerSideHelpers({
    router: appRouter,
    ctx: { scenario },
  });
  await helpers.deals.getActivityOfferPlacements.prefetch({ device_platform: 'web' });

  return (
    <HydrationBoundary state={helpers.dehydrate()}>
      <MyActivityClient />
    </HydrationBoundary>
  );
}
