import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@/server/routers/_app';

type RouterOutputs = inferRouterOutputs<AppRouter>;

export type ActivityOffer =
  RouterOutputs['deals']['getActivityOfferPlacements']['data']['pending'][number];

export type ActivityEvent = ActivityOffer['events'][number];
