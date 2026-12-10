import { describe, expect, it } from 'vitest';
import { simulateBB84 } from './bb84';

describe('idealized BB84 channel', () => {
  it('has zero sifted-bit errors without Eve or noise', () => {
    const result = simulateBB84(4096, 0, 0, 42);
    expect(result.qber).toBe(0);
    expect(result.status).toBe('no-evidence');
    expect(result.sifted / result.count).toBeCloseTo(0.5, 1);
  });
  it('approaches the theoretical 25% QBER under full intercept–resend', () => {
    const result = simulateBB84(4096, 1, 0, 42);
    expect(result.expectedQber).toBe(0.25);
    expect(Math.abs(result.qber! - 0.25)).toBeLessThan(0.04);
    expect(result.status).toBe('abort');
  });
  it('also observes errors caused by noise alone', () => {
    const result = simulateBB84(4096, 0, 0.2, 42);
    expect(Math.abs(result.qber! - 0.2)).toBeLessThan(0.04);
    expect(result.status).toBe('abort');
  });
  it('is reproducible from the same seed and parameters', () => {
    expect(simulateBB84(256, 0.5, 0.02, 123)).toEqual(simulateBB84(256, 0.5, 0.02, 123));
    expect(simulateBB84(256, 0.5, 0.02, 124).photons).not.toEqual(
      simulateBB84(256, 0.5, 0.02, 123).photons,
    );
  });
  it('discards disclosed bits and samples only matching bases', () => {
    const result = simulateBB84(1024, 1, 0, 87);
    expect(result.sampleSize + result.remaining).toBe(result.sifted);
    expect(result.photons.filter((p) => p.sampled)).toHaveLength(result.sampleSize);
    expect(result.photons.filter((p) => p.sampled).every((p) => p.sifted)).toBe(true);
  });
  it('rejects unbounded inputs and invalid rates', () => {
    expect(() => simulateBB84(100000, 0, 0, 1)).toThrow();
    expect(() => simulateBB84(256, 2, 0, 1)).toThrow();
    expect(() => simulateBB84(256, 0, 0, -1)).toThrow();
  });
});
