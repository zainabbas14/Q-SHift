export const PQC_ALGORITHMS = {
  'ML-KEM-768': {
    standard: 'FIPS 203',
    role: 'Key encapsulation',
    family: 'Module lattice',
    category: 3,
    publicBytes: 1184,
    artifactBytes: 1088,
    artifact: 'Ciphertext',
    source: 'https://csrc.nist.gov/pubs/fips/203/final',
  },
  'ML-DSA-65': {
    standard: 'FIPS 204',
    role: 'Digital signature',
    family: 'Module lattice',
    category: 3,
    publicBytes: 1952,
    artifactBytes: 3309,
    artifact: 'Signature',
    source: 'https://csrc.nist.gov/pubs/fips/204/final',
  },
  'SLH-DSA-SHA2-128f': {
    standard: 'FIPS 205',
    role: 'Digital signature',
    family: 'Hash based',
    category: 1,
    publicBytes: 32,
    artifactBytes: 17088,
    artifact: 'Signature',
    source: 'https://csrc.nist.gov/pubs/fips/205/final',
  },
} as const;
export type PqcAlgorithm = keyof typeof PQC_ALGORITHMS;
