import { router } from '../trpc';
import { dealsRouter } from './deals';

export const appRouter = router({
  deals: dealsRouter,
});

export type AppRouter = typeof appRouter;
