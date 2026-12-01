import type { MlDsaParamId, MlKemParamId } from './types';

export interface MlKemSpec {
  readonly id: MlKemParamId;
  readonly standard: 'FIPS 203';
  readonly securityCategory: 1 | 3 | 5;
  readonly publicKeyBytes: number;
  readonly secretKeyBytes: number;
  readonly ciphertextBytes: number;
  readonly sharedSecretBytes: number;
  readonly k: 2 | 3 | 4;
  readonly summary: string;
}

export interface MlDsaSpec {
  readonly id: MlDsaParamId;
  readonly standard: 'FIPS 204';
  readonly securityCategory: 2 | 3 | 5;
  readonly publicKeyBytes: number;
  readonly secretKeyBytes: number;
  readonly signatureBytes: number;
  readonly matrixShape: string;
  readonly summary: string;
}

export const ML_KEM_SPECS: Record<MlKemParamId, MlKemSpec> = {
  'ML-KEM-512': {
    id: 'ML-KEM-512',
    standard: 'FIPS 203',
    securityCategory: 1,
    publicKeyBytes: 800,
    secretKeyBytes: 1632,
    ciphertextBytes: 768,
    sharedSecretBytes: 32,
    k: 2,
    summary: 'Module rank k=2 (~128-bit classical equivalent)',
  },
  'ML-KEM-768': {
    id: 'ML-KEM-768',
    standard: 'FIPS 203',
    securityCategory: 3,
    publicKeyBytes: 1184,
    secretKeyBytes: 2400,
    ciphertextBytes: 1088,
    sharedSecretBytes: 32,
    k: 3,
    summary: 'Module rank k=3 (~192-bit security target, default)',
  },
  'ML-KEM-1024': {
    id: 'ML-KEM-1024',
    standard: 'FIPS 203',
    securityCategory: 5,
    publicKeyBytes: 1568,
    secretKeyBytes: 3168,
    ciphertextBytes: 1568,
    sharedSecretBytes: 32,
    k: 4,
    summary: 'Module rank k=4 (~256-bit security target)',
  },
};

export const ML_DSA_SPECS: Record<MlDsaParamId, MlDsaSpec> = {
  'ML-DSA-44': {
    id: 'ML-DSA-44',
    standard: 'FIPS 204',
    securityCategory: 2,
    publicKeyBytes: 1312,
    secretKeyBytes: 2560,
    signatureBytes: 2420,
    matrixShape: '4×4 over R_q',
    summary: 'NIST Category 2 digital signature',
  },
  'ML-DSA-65': {
    id: 'ML-DSA-65',
    standard: 'FIPS 204',
    securityCategory: 3,
    publicKeyBytes: 1952,
    secretKeyBytes: 4032,
    signatureBytes: 3309,
    matrixShape: '6×5 over R_q',
    summary: 'NIST Category 3 digital signature (default)',
  },
  'ML-DSA-87': {
    id: 'ML-DSA-87',
    standard: 'FIPS 204',
    securityCategory: 5,
    publicKeyBytes: 2592,
    secretKeyBytes: 4896,
    signatureBytes: 4627,
    matrixShape: '8×7 over R_q',
    summary: 'NIST Category 5 digital signature',
  },
};

export const PQC_STANDARDS_REFERENCES = [
  {
    name: 'NIST FIPS 203 (ML-KEM)',
    url: 'https://csrc.nist.gov/pubs/fips/203/final',
    note: 'Module-Lattice-Based Key-Encapsulation Mechanism Standard',
  },
  {
    name: 'NIST FIPS 204 (ML-DSA)',
    url: 'https://csrc.nist.gov/pubs/fips/204/final',
    note: 'Module-Lattice-Based Digital Signature Standard',
  },
  {
    name: 'NIST SP 800-227',
    url: 'https://csrc.nist.gov/pubs/sp/800/227/final',
    note: 'Recommendations for Key-Encapsulation Mechanisms',
  },
] as const;

export const PQC_IMPLEMENTATION_LIMITATIONS =
  'Implements standardized FIPS 203 (ML-KEM) and FIPS 204 (ML-DSA) via @noble/post-quantum v0.7.1 alongside Web Crypto HKDF-SHA-256 and AES-256-GCM. Software execution in a browser JS runtime is not a CMVP/FIPS 140-3 validated hardware cryptographic module.';
