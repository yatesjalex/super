export type IdempotencyRecord = {
  seq: number;
  at: string;
};

let store = new Map<string, IdempotencyRecord>();

export function compositeKey(partnerSlug: string, idempotencyKey: string): string {
  return `${partnerSlug}:${idempotencyKey}`;
}

export function checkIdempotency(key: string): IdempotencyRecord | null {
  return store.get(key) ?? null;
}

export function markIdempotent(key: string, record: IdempotencyRecord): void {
  store.set(key, record);
}

export function __resetIdempotencyStore(): void {
  store = new Map();
}
