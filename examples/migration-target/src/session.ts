import * as crypto from 'node:crypto';

// Example key-agreement code. No networking is performed by this fixture.
export const exchange = crypto.createECDH('prime256v1');

export async function createSigningKey() {
  return crypto.webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ]);
}
