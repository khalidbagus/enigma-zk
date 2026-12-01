import { ml_dsa44, ml_dsa65, ml_dsa87, type DSA } from '@noble/post-quantum/ml-dsa.js';
import { ML_DSA_SPECS } from './algorithms';
import { createSessionId, fingerprintBytes, getSecureRandomBytes, zeroize } from './random';
import type { DsaPublicMetadata, MlDsaParamId } from './types';

interface DsaVaultEntry {
  readonly paramId: MlDsaParamId;
  /** Trusted verification key bound at local keygen; never replaced by an untrusted envelope. */
  trustedPublicKey: Uint8Array | null;
  secretKey: Uint8Array | null;
  signature: Uint8Array | null;
  meta: DsaPublicMetadata;
}

const DSA_PRIMITIVES: Record<MlDsaParamId, DSA> = {
  'ML-DSA-44': ml_dsa44,
  'ML-DSA-65': ml_dsa65,
  'ML-DSA-87': ml_dsa87,
};

const dsaVault = new Map<string, DsaVaultEntry>();

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function getDsaPrimitive(paramId: MlDsaParamId): DSA {
  return DSA_PRIMITIVES[paramId];
}

export function createEmptyDsaMetadata(
  paramId: MlDsaParamId = 'ML-DSA-65',
  sessionId = createSessionId('dsa')
): DsaPublicMetadata {
  return {
    sessionId,
    paramId,
    hasKeypair: false,
    publicKeyBytesLen: 0,
    secretKeyBytesLen: 0,
    publicKeyFingerprint: null,
    hasSignature: false,
    signatureBytesLen: 0,
    signatureFingerprint: null,
    verified: null,
    lastKeygenMs: null,
    lastSignMs: null,
    lastVerifyMs: null,
    error: null,
  };
}

export function releaseDsaSession(sessionId: string | null | undefined): void {
  if (!sessionId) return;
  const entry = dsaVault.get(sessionId);
  if (!entry) return;
  zeroize(entry.secretKey);
  entry.secretKey = null;
  entry.trustedPublicKey = null;
  entry.signature = null;
  dsaVault.delete(sessionId);
}

export function releaseAllDsaSessions(): void {
  for (const id of [...dsaVault.keys()]) {
    releaseDsaSession(id);
  }
}

export function getDsaPublicKey(sessionId: string): Uint8Array | null {
  const entry = dsaVault.get(sessionId);
  return entry?.trustedPublicKey ? new Uint8Array(entry.trustedPublicKey) : null;
}

export function getDsaSignatureCopy(sessionId: string): Uint8Array | null {
  const entry = dsaVault.get(sessionId);
  return entry?.signature ? new Uint8Array(entry.signature) : null;
}

export function generateDsaKeypair(
  paramId: MlDsaParamId,
  deterministicSeed?: Uint8Array
): DsaPublicMetadata {
  const dsa = DSA_PRIMITIVES[paramId];
  const spec = ML_DSA_SPECS[paramId];
  const sessionId = createSessionId('dsa');
  const t0 = nowMs();
  const seed = deterministicSeed
    ? new Uint8Array(deterministicSeed)
    : getSecureRandomBytes(dsa.lengths.seed ?? 32);

  const { publicKey, secretKey } = dsa.keygen(seed);
  if (!deterministicSeed) zeroize(seed);
  const elapsed = Number((nowMs() - t0).toFixed(2));

  if (
    publicKey.byteLength !== spec.publicKeyBytes ||
    secretKey.byteLength !== spec.secretKeyBytes
  ) {
    zeroize(secretKey);
    throw new Error(`Unexpected ${paramId} keypair size`);
  }

  const meta: DsaPublicMetadata = {
    ...createEmptyDsaMetadata(paramId, sessionId),
    hasKeypair: true,
    publicKeyBytesLen: publicKey.byteLength,
    secretKeyBytesLen: secretKey.byteLength,
    publicKeyFingerprint: fingerprintBytes(publicKey),
    lastKeygenMs: elapsed,
  };

  dsaVault.set(sessionId, {
    paramId,
    trustedPublicKey: new Uint8Array(publicKey),
    secretKey: new Uint8Array(secretKey),
    signature: null,
    meta,
  });

  zeroize(secretKey);
  return meta;
}

export function signWithSession(
  sessionId: string,
  messageBytes: Uint8Array,
  extraEntropy?: Uint8Array
): DsaPublicMetadata {
  const entry = dsaVault.get(sessionId);
  if (!entry || !entry.secretKey) {
    throw new Error('Signing keypair unavailable in ML-DSA session.');
  }

  const dsa = DSA_PRIMITIVES[entry.paramId];
  const spec = ML_DSA_SPECS[entry.paramId];
  const t0 = nowMs();
  const sig = dsa.sign(
    messageBytes,
    entry.secretKey,
    extraEntropy ? { extraEntropy } : undefined
  );
  const elapsed = Number((nowMs() - t0).toFixed(2));

  if (sig.byteLength !== spec.signatureBytes) {
    throw new Error(`Unexpected ${entry.paramId} signature byte length`);
  }

  entry.signature = new Uint8Array(sig);
  entry.meta = {
    ...entry.meta,
    hasSignature: true,
    signatureBytesLen: sig.byteLength,
    signatureFingerprint: fingerprintBytes(sig),
    verified: null,
    lastSignMs: elapsed,
    error: null,
  };

  return entry.meta;
}

/**
 * Verifies exact message bytes using the trusted verification key registered in this session
 * (or an explicit verification key supplied in tests such as wrong-key rejection checks).
 */
export function verifyWithSession(
  sessionId: string,
  messageBytes: Uint8Array,
  overrideSignature?: Uint8Array,
  overridePublicKey?: Uint8Array
): DsaPublicMetadata {
  const entry = dsaVault.get(sessionId);
  if (!entry) {
    throw new Error('ML-DSA session not found.');
  }
  const sig = overrideSignature ?? entry.signature;
  const pubKey = overridePublicKey ?? entry.trustedPublicKey;
  if (!sig || !pubKey) {
    entry.meta = {
      ...entry.meta,
      verified: false,
      error: 'Missing signature or trusted verification key.',
    };
    return entry.meta;
  }

  const spec = ML_DSA_SPECS[entry.paramId];
  if (sig.byteLength !== spec.signatureBytes || pubKey.byteLength !== spec.publicKeyBytes) {
    entry.meta = {
      ...entry.meta,
      verified: false,
      error: `Malformed ML-DSA verification input length (sig=${sig.byteLength}/${spec.signatureBytes}, pk=${pubKey.byteLength}/${spec.publicKeyBytes}).`,
    };
    return entry.meta;
  }

  const dsa = DSA_PRIMITIVES[entry.paramId];
  const t0 = nowMs();
  let ok = false;
  let verifyErr: string | null = null;
  try {
    ok = dsa.verify(sig, messageBytes, pubKey);
  } catch (err) {
    ok = false;
    verifyErr = err instanceof Error ? err.message : 'ML-DSA verification error.';
  }
  const elapsed = Number((nowMs() - t0).toFixed(2));

  entry.meta = {
    ...entry.meta,
    verified: ok,
    lastVerifyMs: elapsed,
    error: ok
      ? null
      : (verifyErr ?? 'ML-DSA signature verification failed (signature does not match message & trusted public key).'),
  };

  return entry.meta;
}
