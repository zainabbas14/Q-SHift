import { describe, expect, it } from 'vitest';
import { runPQC, type PqcAlgorithm } from './pqc';

describe('real post-quantum operations through noble', () => {
  it.each([
    ['ML-KEM-768', 1184, 1088],
    ['ML-DSA-65', 1952, 3309],
    ['SLH-DSA-SHA2-128f', 32, 17088],
  ] as [PqcAlgorithm, number, number][])(
    '%s round-trips and detects the tamper experiment',
    (algorithm, publicBytes, artifactBytes) => {
      const result = runPQC(algorithm, 'Settlement instruction: 1250 USD');
      expect(result.valid).toBe(true);
      expect(result.tamperRejected).toBe(true);
      expect(result.publicKeyBytes).toBe(publicBytes);
      expect(result.artifactBytes).toBe(artifactBytes);
      expect(result).not.toHaveProperty('secretKey');
      expect(result).not.toHaveProperty('sharedSecret');
    },
  );
  it('uses fresh keys for each run', () => {
    const a = runPQC('ML-DSA-65', 'same message'),
      b = runPQC('ML-DSA-65', 'same message');
    expect(a.publicKeyPrefix).not.toBe(b.publicKeyPrefix);
  });
  it('supports empty and Unicode messages', () => {
    expect(runPQC('ML-DSA-65', '').valid).toBe(true);
    expect(runPQC('ML-DSA-65', 'پاکستان · 🔐').valid).toBe(true);
  });
  it('limits message size', () => {
    expect(() => runPQC('ML-DSA-65', 'a'.repeat(4097))).toThrow();
  });
});
