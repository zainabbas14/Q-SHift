import { describe, expect, it } from 'vitest';
import { estimateResources } from './resources';

describe('historical, explicitly named circuit resource models', () => {
  it('matches the published P-256 qubit upper bound of 2330', () => {
    const result = estimateResources('ECC P-256');
    expect(result.logicalQubits).toBe(2330);
    expect(result.classicalBits).toBe(128);
    expect(result.toffoliGates).toBe(128748355584);
  });
  it('matches the RSA-2048 logical circuit approximation', () => {
    const result = estimateResources('RSA-2048');
    expect(result.logicalQubits).toBe(6190);
    expect(result.classicalBits).toBe(112);
  });
  it('changes physical counts without changing the logical circuit', () => {
    const a = estimateResources('RSA-2048', 100),
      b = estimateResources('RSA-2048', 1000);
    expect(b.physicalQubits).toBe(a.physicalQubits * 10);
    expect(b.logicalQubits).toBe(a.logicalQubits);
    expect(b.toffoliGates).toBe(a.toffoliGates);
  });
  it('uses the rate only for the labeled serial scenario', () => {
    const a = estimateResources('ECC P-384', 1000, 1e6),
      b = estimateResources('ECC P-384', 1000, 1e7);
    expect(b.serialSeconds).toBeCloseTo(a.serialSeconds / 10);
    expect(b.toffoliGates).toBe(a.toffoliGates);
  });
  it('rejects invalid scenario assumptions', () => {
    expect(() => estimateResources('RSA-2048', -1)).toThrow();
    expect(() => estimateResources('RSA-2048', 1000, 0)).toThrow();
    expect(() => estimateResources('RSA-2048', NaN)).toThrow();
  });
});
