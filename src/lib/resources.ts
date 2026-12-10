export const KEY_PROFILES = {
  'RSA-2048': { family: 'RSA', bits: 2048, classicalBits: 112 },
  'RSA-3072': { family: 'RSA', bits: 3072, classicalBits: 128 },
  'RSA-7680': { family: 'RSA', bits: 7680, classicalBits: 192 },
  'ECC P-256': { family: 'ECC', bits: 256, classicalBits: 128 },
  'ECC P-384': { family: 'ECC', bits: 384, classicalBits: 192 },
  'ECC P-521': { family: 'ECC', bits: 521, classicalBits: 256 },
} as const;
export type KeyProfile = keyof typeof KEY_PROFILES;
export function estimateResources(
  profile: KeyProfile,
  physicalPerLogical = 1000,
  gateRate = 1_000_000,
) {
  if (!Object.hasOwn(KEY_PROFILES, profile)) throw new Error('Unknown key profile.');
  if (
    !Number.isFinite(physicalPerLogical) ||
    physicalPerLogical < 1 ||
    physicalPerLogical > 100_000
  )
    throw new Error('Invalid physical overhead.');
  if (!Number.isFinite(gateRate) || gateRate < 1 || gateRate > 1e12)
    throw new Error('Invalid serial gate rate.');
  const key = KEY_PROFILES[profile];
  const n = key.bits;
  const rsa = key.family === 'RSA';
  const logicalQubits = Math.ceil(
    rsa ? 3 * n + 0.002 * n * Math.log2(n) : 9 * n + 2 * Math.ceil(Math.log2(n)) + 10,
  );
  const toffoliGates = Math.ceil(
    rsa
      ? 0.3 * n ** 3 + 0.0005 * n ** 3 * Math.log2(n)
      : 448 * n ** 3 * Math.log2(n) + 4090 * n ** 3,
  );
  return {
    profile,
    ...key,
    logicalQubits,
    toffoliGates,
    physicalPerLogical,
    physicalQubits: logicalQubits * physicalPerLogical,
    gateRate,
    serialSeconds: toffoliGates / gateRate,
    source: rsa ? 'https://arxiv.org/abs/1905.09749' : 'https://arxiv.org/abs/1706.06752',
    model: rsa
      ? 'Gidney–Ekerå 2021 abstract circuit approximation'
      : 'Roetteler et al. 2017 upper-bound circuit formulas',
    caveat:
      'Historical teaching models, not the latest or minimum attack costs. Physical counts and serial time are user-selected arithmetic illustrations, not architecture or wall-clock predictions.',
  };
}
export const compact = (n: number) =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 }).format(n);
export function duration(seconds: number) {
  if (seconds < 60) return `${seconds.toFixed(1)} s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} h`;
  return `${(seconds / 86400).toFixed(1)} days`;
}
