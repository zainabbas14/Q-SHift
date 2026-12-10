export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Photon = {
  index: number;
  aliceBit: number;
  aliceBasis: number;
  bobBasis: number;
  bobBit: number;
  intercepted: boolean;
  sifted: boolean;
  sampled: boolean;
};
export function simulateBB84(count: number, intercept: number, noise: number, seed: number) {
  if (!Number.isInteger(count) || count < 32 || count > 4096)
    throw new Error('Photon count must be 32–4096.');
  if (![intercept, noise].every((x) => Number.isFinite(x) && x >= 0 && x <= 1))
    throw new Error('Rates must be 0–1.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error('Seed must be a 32-bit unsigned integer.');
  const random = seededRandom(seed);
  const bit = () => (random() < 0.5 ? 0 : 1);
  const photons: Photon[] = Array.from({ length: count }, (_, index) => {
    const aliceBit = bit(),
      aliceBasis = bit(),
      bobBasis = bit();
    const intercepted = random() < intercept;
    const transmitBasis = intercepted ? bit() : aliceBasis;
    const transmitBit = transmitBasis === aliceBasis ? aliceBit : bit();
    let bobBit = bobBasis === transmitBasis ? transmitBit : bit();
    if (random() < noise) bobBit ^= 1;
    return {
      index,
      aliceBit,
      aliceBasis,
      bobBasis,
      bobBit,
      intercepted,
      sifted: aliceBasis === bobBasis,
      sampled: false,
    };
  });
  const sifted = photons.filter((p) => p.sifted);
  const shuffled = [...sifted];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const sample = shuffled.slice(0, Math.floor(sifted.length / 2));
  sample.forEach((p) => {
    p.sampled = true;
  });
  const errors = sample.filter((p) => p.aliceBit !== p.bobBit).length;
  const qber = sample.length ? errors / sample.length : null;
  const expectedQber = 0.25 * intercept + noise - 0.5 * intercept * noise;
  return {
    count,
    intercept,
    noise,
    seed,
    photons,
    sifted: sifted.length,
    sampleSize: sample.length,
    errors,
    qber,
    expectedQber,
    remaining: sifted.length - sample.length,
    status:
      qber === null
        ? ('insufficient-sample' as const)
        : qber > 0.11
          ? ('abort' as const)
          : ('no-evidence' as const),
    idealDetectionProbability: 1 - (1 - expectedQber) ** sample.length,
  };
}
