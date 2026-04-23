import { describe, expect, it } from 'vitest';
import { signBody, verifySignature } from './hmac';

describe('webhook HMAC signing', () => {
  it('signBody produces a sha256=... hex digest', () => {
    const sig = signBody('{"hello":"world"}', 'secret');
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
  });

  it('is deterministic for the same body + secret', () => {
    const body = '{"x":1}';
    expect(signBody(body, 'same')).toBe(signBody(body, 'same'));
  });

  it('differs when the body changes', () => {
    expect(signBody('{"x":1}', 's')).not.toBe(signBody('{"x":2}', 's'));
  });

  it('differs when the secret changes', () => {
    expect(signBody('{"x":1}', 'a')).not.toBe(signBody('{"x":1}', 'b'));
  });

  it('verifySignature returns true for a matching signature', () => {
    const body = 'hello';
    expect(verifySignature(body, signBody(body, 's'), 's')).toBe(true);
  });

  it('verifySignature returns false for a tampered body', () => {
    const sig = signBody('original', 's');
    expect(verifySignature('tampered', sig, 's')).toBe(false);
  });

  it('verifySignature returns false for a wrong secret', () => {
    const sig = signBody('x', 'right');
    expect(verifySignature('x', sig, 'wrong')).toBe(false);
  });

  it('verifySignature returns false for a missing signature', () => {
    expect(verifySignature('x', null, 's')).toBe(false);
    expect(verifySignature('x', undefined, 's')).toBe(false);
    expect(verifySignature('x', '', 's')).toBe(false);
  });

  it('verifySignature returns false for a malformed signature', () => {
    expect(verifySignature('x', 'not-a-signature', 's')).toBe(false);
  });
});
