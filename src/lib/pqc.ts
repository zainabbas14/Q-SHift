import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { slh_dsa_sha2_128f } from '@noble/post-quantum/slh-dsa.js';
import { PQC_ALGORITHMS, type PqcAlgorithm } from './pqc-config';
export type { PqcAlgorithm } from './pqc-config';
export type PqcResult = {
  algorithm: PqcAlgorithm;
  publicKeyBytes: number;
  artifactBytes: number;
  publicKeyPrefix: string;
  valid: boolean;
  tamperRejected: boolean;
  keygenMs: number;
  operationMs: number;
  verifyMs: number;
  message?: string;
};
const equal = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const prefix = (bytes: Uint8Array) =>
  Array.from(bytes.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
export function runPQC(algorithm: PqcAlgorithm, message: string): PqcResult {
  if (!Object.hasOwn(PQC_ALGORITHMS, algorithm)) throw new Error('Unknown post-quantum algorithm.');
  if (typeof message !== 'string' || message.length > 4096)
    throw new Error('Message must be at most 4096 characters.');
  const start = performance.now();
  if (algorithm === 'ML-KEM-768') {
    const keys = ml_kem768.keygen();
    try {
      const generated = performance.now();
      const { cipherText, sharedSecret } = ml_kem768.encapsulate(keys.publicKey);
      const encapsulated = performance.now();
      const received = ml_kem768.decapsulate(cipherText, keys.secretKey);
      const checked = performance.now();
      const altered = cipherText.slice();
      altered[0] ^= 1;
      const rejected = ml_kem768.decapsulate(altered, keys.secretKey);
      const result = {
        algorithm,
        publicKeyBytes: keys.publicKey.length,
        artifactBytes: cipherText.length,
        publicKeyPrefix: prefix(keys.publicKey),
        valid: equal(sharedSecret, received),
        tamperRejected: !equal(sharedSecret, rejected),
        keygenMs: generated - start,
        operationMs: encapsulated - generated,
        verifyMs: checked - encapsulated,
      };
      sharedSecret.fill(0);
      received.fill(0);
      rejected.fill(0);
      return result;
    } finally {
      keys.secretKey.fill(0);
    }
  }
  const signer = algorithm === 'ML-DSA-65' ? ml_dsa65 : slh_dsa_sha2_128f;
  const keys = signer.keygen();
  try {
    const generated = performance.now();
    const encoded = new TextEncoder().encode(message);
    const signature = signer.sign(encoded, keys.secretKey);
    const signed = performance.now();
    const valid = signer.verify(signature, encoded, keys.publicKey);
    const verified = performance.now();
    const changed = new TextEncoder().encode(`${message}\u0000tampered`);
    return {
      algorithm,
      publicKeyBytes: keys.publicKey.length,
      artifactBytes: signature.length,
      publicKeyPrefix: prefix(keys.publicKey),
      valid,
      tamperRejected: !signer.verify(signature, changed, keys.publicKey),
      keygenMs: generated - start,
      operationMs: signed - generated,
      verifyMs: verified - signed,
      message,
    };
  } finally {
    keys.secretKey.fill(0);
  }
}
