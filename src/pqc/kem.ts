import { ml_kem1024, ml_kem512, ml_kem768, type MLKEM } from '@noble/post-quantum/ml-kem.js';
import { ML_KEM_SPECS } from './algorithms';
import { encryptLetterWithKemSecret, HKDF_SALT_BYTES } from './envelope';
import {
  constantTimeEqual,
  createSessionId,
  fingerprintBytes,
  getSecureRandomBytes,
  zeroize,
} from './random';
import type { KemPublicMetadata, MlKemParamId } from './types';

interface KemVaultEntry {
  readonly paramId: MlKemParamId;
  recipientPublicKey: Uint8Array | null;
  recipientSecretKey: Uint8Array | null;
  ciphertext: Uint8Array | null;
  senderSharedSecret: Uint8Array | null;
  recipientSharedSecret: Uint8Array | null;
  liveSalt?: Uint8Array;
  liveIvPrefix?: Uint8Array;
  meta: KemPublicMetadata;
}

const KEM_PRIMITIVES: Record<MlKemParamId, MLKEM> = {
  'ML-KEM-512': ml_kem512,
  'ML-KEM-768': ml_kem768,
  'ML-KEM-1024': ml_kem1024,
};

const kemVault = new Map<string, KemVaultEntry>();

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function getKemPrimitive(paramId: MlKemParamId): MLKEM {
  return KEM_PRIMITIVES[paramId];
}

export function createEmptyKemMetadata(
  paramId: MlKemParamId = 'ML-KEM-768',
  sessionId = createSessionId('kem')
): KemPublicMetadata {
  return {
    sessionId,
    paramId,
    hasKeypair: false,
    publicKeyBytesLen: 0,
    secretKeyBytesLen: 0,
    publicKeyFingerprint: null,
    hasCiphertext: false,
    ciphertextBytesLen: 0,
    ciphertextFingerprint: null,
    senderSharedFingerprint: null,
    recipientSharedFingerprint: null,
    secretsMatch: null,
    decapsulationRejectedImplicitly: false,
    lastKeygenMs: null,
    lastEncapsulateMs: null,
    lastDecapsulateMs: null,
    error: null,
  };
}

export function releaseKemSession(sessionId: string | null | undefined): void {
  if (!sessionId) return;
  const entry = kemVault.get(sessionId);
  if (!entry) return;
  zeroize(entry.recipientSecretKey);
  zeroize(entry.senderSharedSecret);
  zeroize(entry.recipientSharedSecret);
  entry.recipientSecretKey = null;
  entry.senderSharedSecret = null;
  entry.recipientSharedSecret = null;
  entry.recipientPublicKey = null;
  entry.ciphertext = null;
  kemVault.delete(sessionId);
}

export function releaseAllKemSessions(): void {
  for (const sessionId of [...kemVault.keys()]) {
    releaseKemSession(sessionId);
  }
}

export function getKemMetadata(sessionId: string): KemPublicMetadata | null {
  return kemVault.get(sessionId)?.meta ?? null;
}

export function getKemPublicArtifacts(sessionId: string): {
  paramId: MlKemParamId;
  publicKey: Uint8Array | null;
  ciphertext: Uint8Array | null;
} | null {
  const entry = kemVault.get(sessionId);
  if (!entry) return null;
  return {
    paramId: entry.paramId,
    publicKey: entry.recipientPublicKey ? new Uint8Array(entry.recipientPublicKey) : null,
    ciphertext: entry.ciphertext ? new Uint8Array(entry.ciphertext) : null,
  };
}

/**
 * Generates an ML-KEM recipient keypair, storing private keys strictly inside the module vault.
 * Deterministic seed may only be supplied by unit tests / KAT harnesses.
 */
export function generateKemKeypair(
  paramId: MlKemParamId,
  deterministicSeed?: Uint8Array
): KemPublicMetadata {
  const kem = KEM_PRIMITIVES[paramId];
  const spec = ML_KEM_SPECS[paramId];
  const sessionId = createSessionId('kem');
  const t0 = nowMs();
  const seed = deterministicSeed
    ? new Uint8Array(deterministicSeed)
    : getSecureRandomBytes(kem.lengths.seed ?? 64);

  const { publicKey, secretKey } = kem.keygen(seed);
  if (!deterministicSeed) zeroize(seed);
  const elapsed = Number((nowMs() - t0).toFixed(2));

  if (
    publicKey.byteLength !== spec.publicKeyBytes ||
    secretKey.byteLength !== spec.secretKeyBytes
  ) {
    zeroize(secretKey);
    throw new Error(`Unexpected ${paramId} keypair size`);
  }

  const meta: KemPublicMetadata = {
    ...createEmptyKemMetadata(paramId, sessionId),
    hasKeypair: true,
    publicKeyBytesLen: publicKey.byteLength,
    secretKeyBytesLen: secretKey.byteLength,
    publicKeyFingerprint: fingerprintBytes(publicKey),
    lastKeygenMs: elapsed,
  };

  kemVault.set(sessionId, {
    paramId,
    recipientPublicKey: new Uint8Array(publicKey),
    recipientSecretKey: new Uint8Array(secretKey),
    ciphertext: null,
    senderSharedSecret: null,
    recipientSharedSecret: null,
    meta,
  });

  zeroize(secretKey);
  return meta;
}

/**
 * Sender encapsulates against Recipient's public key only (does not touch Recipient's dk).
 */
export function encapsulateForSession(
  sessionId: string,
  deterministicMsgRand?: Uint8Array
): KemPublicMetadata {
  const entry = kemVault.get(sessionId);
  if (!entry || !entry.recipientPublicKey) {
    throw new Error('Cannot encapsulate before recipient ML-KEM keypair is generated.');
  }

  const kem = KEM_PRIMITIVES[entry.paramId];
  const spec = ML_KEM_SPECS[entry.paramId];
  const t0 = nowMs();
  const msgRand = deterministicMsgRand
    ? new Uint8Array(deterministicMsgRand)
    : getSecureRandomBytes(kem.lengths.msgRand ?? 32);

  const { cipherText, sharedSecret } = kem.encapsulate(entry.recipientPublicKey, msgRand);
  if (!deterministicMsgRand) zeroize(msgRand);
  const elapsed = Number((nowMs() - t0).toFixed(2));

  if (
    cipherText.byteLength !== spec.ciphertextBytes ||
    sharedSecret.byteLength !== spec.sharedSecretBytes
  ) {
    zeroize(sharedSecret);
    throw new Error(`Unexpected ${entry.paramId} encapsulation output lengths`);
  }

  zeroize(entry.senderSharedSecret);
  zeroize(entry.recipientSharedSecret);
  entry.ciphertext = new Uint8Array(cipherText);
  entry.senderSharedSecret = new Uint8Array(sharedSecret);
  entry.recipientSharedSecret = null;

  entry.meta = {
    ...entry.meta,
    hasCiphertext: true,
    ciphertextBytesLen: cipherText.byteLength,
    ciphertextFingerprint: fingerprintBytes(cipherText),
    senderSharedFingerprint: fingerprintBytes(sharedSecret),
    recipientSharedFingerprint: null,
    secretsMatch: null,
    decapsulationRejectedImplicitly: false,
    lastEncapsulateMs: elapsed,
    error: null,
  };

  zeroize(sharedSecret);
  return entry.meta;
}

/**
 * Recipient independently decapsulates the supplied or stored KEM ciphertext using dk.
 * Returns public metadata; verifies agreement by constant-time comparison rather than copying.
 */
export function decapsulateForSession(
  sessionId: string,
  overrideCiphertext?: Uint8Array
): KemPublicMetadata {
  const entry = kemVault.get(sessionId);
  if (!entry || !entry.recipientSecretKey) {
    throw new Error('Recipient ML-KEM secret key unavailable in session.');
  }
  const ct = overrideCiphertext ?? entry.ciphertext;
  if (!ct) {
    throw new Error('No KEM ciphertext present to decapsulate.');
  }

  const spec = ML_KEM_SPECS[entry.paramId];
  if (ct.byteLength !== spec.ciphertextBytes) {
    const errMsg = `Malformed KEM ciphertext length: expected ${spec.ciphertextBytes} B, got ${ct.byteLength} B.`;
    entry.meta = {
      ...entry.meta,
      secretsMatch: false,
      recipientSharedFingerprint: null,
      error: errMsg,
    };
    return entry.meta;
  }

  const kem = KEM_PRIMITIVES[entry.paramId];
  const t0 = nowMs();
  const recovered = kem.decapsulate(ct, entry.recipientSecretKey);
  const elapsed = Number((nowMs() - t0).toFixed(2));

  zeroize(entry.recipientSharedSecret);
  entry.recipientSharedSecret = new Uint8Array(recovered);

  const match =
    entry.senderSharedSecret !== null &&
    constantTimeEqual(entry.senderSharedSecret, entry.recipientSharedSecret);

  entry.meta = {
    ...entry.meta,
    recipientSharedFingerprint: fingerprintBytes(recovered),
    secretsMatch: match,
    decapsulationRejectedImplicitly: entry.senderSharedSecret !== null && !match,
    lastDecapsulateMs: elapsed,
    error: match
      ? null
      : 'Decapsulation yielded a mismatching shared secret (implicit rejection on modified ciphertext).',
  };

  zeroize(recovered);
  return entry.meta;
}

/**
 * Vault-internal helper used strictly by Web Crypto HKDF derivation in envelope/messageDemo
 * so raw shared secrets never leave the cryptography layer as plain serialized bytes.
 */
export function readSessionSecretsForHkdf(sessionId: string): {
  senderSecret: Uint8Array | null;
  recipientSecret: Uint8Array | null;
} {
  const entry = kemVault.get(sessionId);
  if (!entry) return { senderSecret: null, recipientSecret: null };
  return {
    senderSecret: entry.senderSharedSecret ? new Uint8Array(entry.senderSharedSecret) : null,
    recipientSecret: entry.recipientSharedSecret
      ? new Uint8Array(entry.recipientSharedSecret)
      : null,
  };
}

/**
 * Evaluates a tampered copy of ciphertext without mutating the original session ciphertext.
 */
export function testKemCiphertextTamper(
  sessionId: string,
  flipByteIndex = 0
): {
  tamperedMatch: boolean;
  implicitRejectionObserved: boolean;
  originalSenderFingerprint: string;
  tamperedRecipientFingerprint: string;
} {
  const entry = kemVault.get(sessionId);
  if (
    !entry ||
    !entry.ciphertext ||
    !entry.recipientSecretKey ||
    !entry.senderSharedSecret
  ) {
    throw new Error('Active encapsulated ML-KEM session required for KEM tamper test.');
  }
  const ctCopy = new Uint8Array(entry.ciphertext);
  const idx = Math.abs(flipByteIndex) % ctCopy.byteLength;
  ctCopy[idx] ^= 0xff;

  const kem = KEM_PRIMITIVES[entry.paramId];
  const tamperedSecret = kem.decapsulate(ctCopy, entry.recipientSecretKey);
  const tamperedMatch = constantTimeEqual(entry.senderSharedSecret, tamperedSecret);
  const tamperedRecipientFingerprint = fingerprintBytes(tamperedSecret);
  zeroize(tamperedSecret);

  return {
    tamperedMatch,
    implicitRejectionObserved: !tamperedMatch,
    originalSenderFingerprint: fingerprintBytes(entry.senderSharedSecret),
    tamperedRecipientFingerprint,
  };
}

/**
 * Vault-internal interactive AES-256-GCM encryption of a single typed letter using
 * an active agreed ML-KEM session, returning only public ciphertext byte metadata.
 */
export async function encryptLetterInKemSession(
  sessionId: string,
  letter: string,
  counter: number
): Promise<{ cipherByte: number; cipherHex: string }> {
  const entry = kemVault.get(sessionId);
  if (!entry || !entry.senderSharedSecret || entry.meta.secretsMatch !== true) {
    throw new Error('Agreed ML-KEM shared secret required for live cipher stream.');
  }
  if (!entry.liveSalt) entry.liveSalt = getSecureRandomBytes(HKDF_SALT_BYTES);
  if (!entry.liveIvPrefix) entry.liveIvPrefix = getSecureRandomBytes(8);
  return encryptLetterWithKemSecret({
    sharedSecret: entry.senderSharedSecret,
    salt: entry.liveSalt,
    ivPrefix8: entry.liveIvPrefix,
    counter,
    letter,
  });
}
