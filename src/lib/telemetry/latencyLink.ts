import { observable } from '@trpc/server/observable';
import type { TRPCLink } from '@trpc/client';
import type { AppRouter } from '@/server/routers/_app';
import { latencyStore } from './histogram';

export const latencyLink: TRPCLink<AppRouter> = () => {
  return ({ op, next }) => {
    return observable((observer) => {
      const start =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      let recorded = false;
      const record = () => {
        if (recorded) return;
        recorded = true;
        const end =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        latencyStore.record(op.path, end - start);
      };
      const subscription = next(op).subscribe({
        next(value) {
          observer.next(value);
        },
        error(err) {
          record();
          observer.error(err);
        },
        complete() {
          record();
          observer.complete();
        },
      });
      return () => {
        subscription.unsubscribe();
      };
    });
  };
};
