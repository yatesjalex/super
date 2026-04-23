import { __resetActivityEventLog, appendEvent, getEventsForOffer } from '../events/log';
import { projectOfferFromEvents } from '../events/projection';
import type { Actor, OfferSnapshot, ScenarioKey } from '../events/types';
import scenariosFixture from '../fixtures/scenarios.json';

export const SCENARIO_KEYS = [
  'tracking',
  'needs_attention',
  'in_progress',
  'rewarded',
] as const satisfies readonly ScenarioKey[];

const SEED_ACTOR: Actor = { kind: 'system' };

type FixtureEntry = Omit<OfferSnapshot, 'scenario_key'>;
type FixtureShape = Record<ScenarioKey, FixtureEntry[]>;

type DealsState = { store: Map<string, OfferSnapshot>; seeded: boolean };

const DEALS_GLOBAL_KEY = Symbol.for('super.routers.deals');

type GlobalWithDeals = typeof globalThis & { [DEALS_GLOBAL_KEY]?: DealsState };

export function getDealsState(): DealsState {
  const g = globalThis as GlobalWithDeals;
  let existing = g[DEALS_GLOBAL_KEY];
  if (!existing) {
    existing = { store: new Map(), seeded: false };
    g[DEALS_GLOBAL_KEY] = existing;
  }
  return existing;
}

function cloneFixture(): FixtureShape {
  return JSON.parse(JSON.stringify(scenariosFixture)) as FixtureShape;
}

function seedIntoStore(store: Map<string, OfferSnapshot>): void {
  const seed = cloneFixture();
  for (const scenarioKey of SCENARIO_KEYS) {
    for (const entry of seed[scenarioKey]) {
      const snapshot: OfferSnapshot = { ...entry, scenario_key: scenarioKey };
      appendEvent({
        kind: 'offer_created',
        actor: SEED_ACTOR,
        offer_id: snapshot.id,
        payload: snapshot,
      });
      store.set(snapshot.id, snapshot);
    }
  }
}

// Idempotent. On Vercel, the SSE, tRPC, and webhook routes each run as
// separate Lambda functions with per-process `globalThis`; whichever handler
// touches state first must seed it. Any module that needs seeded state should
// import from here (the top-level call below guarantees it), or call this
// directly.
export function ensureSeeded(): void {
  const state = getDealsState();
  if (state.seeded) return;
  seedIntoStore(state.store);
  state.seeded = true;
}

export function __resetActivityStore(): void {
  const state = getDealsState();
  state.store.clear();
  __resetActivityEventLog();
  seedIntoStore(state.store);
  state.seeded = true;
}

export function reprojectOffer(offerId: string): OfferSnapshot | null {
  const { store } = getDealsState();
  const events = getEventsForOffer(offerId);
  const snapshot = projectOfferFromEvents(events);
  if (snapshot) {
    store.set(offerId, snapshot);
  } else {
    store.delete(offerId);
  }
  return snapshot;
}

export function getOfferSnapshot(offerId: string): OfferSnapshot | null {
  return getDealsState().store.get(offerId) ?? null;
}

ensureSeeded();
