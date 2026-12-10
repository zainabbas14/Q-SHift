import { describe, expect, it } from 'vitest';
import { RSA_MODULI, runToyRSA, runToyECC, addPoints, CURVE, curvePoints } from './toy';

describe('bounded RSA teaching examples', () => {
  it('finds the known period and factors for N=15, a=2', () => {
    const result = runToyRSA(15, 2);
    expect(result.residues).toEqual([1, 2, 4, 8, 1]);
    expect(result.period).toBe(4);
    expect(result.factors?.sort((a, b) => a - b)).toEqual([3, 5]);
  });
  it('explains an odd period rather than reporting false success', () => {
    expect(runToyRSA(21, 4)).toMatchObject({ period: 3, status: 'odd-period', factors: null });
  });
  it('handles the a^(r/2) = -1 failure', () => {
    expect(runToyRSA(15, 14)).toMatchObject({
      period: 2,
      status: 'trivial-factors',
      factors: null,
    });
  });
  it('labels the early shared-factor case without a period search', () => {
    expect(runToyRSA(15, 3)).toMatchObject({
      period: null,
      status: 'shared-factor',
      factors: [3, 5],
    });
  });
  it.each(RSA_MODULI)('only reports actual nontrivial factors for modulus %i', (n) => {
    for (let a = 2; a < n; a++) {
      const result = runToyRSA(n, a);
      if (result.factors) {
        expect(result.factors[0] * result.factors[1]).toBe(n);
        expect(result.factors.every((f) => f > 1 && f < n)).toBe(true);
      }
      if (result.period) expect(result.residues[result.period]).toBe(1);
    }
  });
  it('rejects arbitrary large inputs and invalid bases', () => {
    expect(() => runToyRSA(65537, 2)).toThrow();
    expect(() => runToyRSA(15, 1)).toThrow();
    expect(() => runToyRSA(15, NaN)).toThrow();
  });
});

describe('fixed elliptic curve over F17', () => {
  it('agrees with the known 7G = (0,6) example', () => {
    expect(runToyECC(7)).toMatchObject({ publicPoint: { x: 0, y: 6 }, recovered: 7, additions: 7 });
  });
  it('has 18 finite points plus the point at infinity', () => {
    expect(curvePoints()).toHaveLength(18);
    let point = null as ReturnType<typeof addPoints>;
    for (let i = 0; i < 19; i++) point = addPoints(point, CURVE.generator);
    expect(point).toBeNull();
  });
  it('handles the identity and additive inverse', () => {
    expect(addPoints(null, CURVE.generator)).toEqual(CURVE.generator);
    expect(addPoints(CURVE.generator, { x: 5, y: 16 })).toBeNull();
  });
  it('recovers every nonzero scalar in the toy group', () => {
    for (let k = 1; k < 19; k++) expect(runToyECC(k).recovered).toBe(k);
    expect(() => runToyECC(19)).toThrow();
  });
});
