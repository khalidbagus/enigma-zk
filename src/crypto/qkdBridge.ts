import { MIN_AES256_SECRET_BITS } from '../quantum/privacyAmplification';
import type { PrivacyAmplificationResult, QkdAesDemoResult } from '../quantum/types';
import { bytesToHex } from './zk';

const AES_GCM_IV_BYTES = 12;
const AES_GCM_TAG_BYTES = 16;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

export const QKD_AES_DISCLAIMER =
  'Educational demonstration only: uses Toeplitz privacy-amplified bits (>= 320 estimated secret bits required) with Web Crypto AES-256-GCM. Not a physical QKD network or formal finite-key security proof.';

function getCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment.');
  }
  return c;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function canUseQkdForAes256(privacy: PrivacyAmplificationResult): {
  eligible: boolean;
  reason: string;
} {
  if (privacy.status === 'aborted_qber') {
    return {
      eligible: false,
      reason: 'BB84 experiment aborted (QBER >= 11%); AES-256 key derivation blocked.',
    };
  }
  if (privacy.status === 'insufficient_data') {
    return {
      eligible: false,
      reason: 'Insufficient sifted data to estimate QBER; AES-256 unavailable.',
    };
  }
  if (
    privacy.status !== 'extracted' ||
    !privacy.aes256Eligible ||
    privacy.estimatedSecretBits < MIN_AES256_SECRET_BITS ||
    !privacy.keyBytes ||
    privacy.keyBytes.byteLength !== 32
  ) {
    return {
      eligible: false,
      reason: `Insufficient estimated secret material (${privacy.estimatedSecretBits}/${MIN_AES256_SECRET_BITS} bits required for 256-bit key + 64-bit reserve).`,
    };
  }
  return {
    eligible: true,
    reason: `Ready: ${privacy.estimatedSecretBits} estimated secret bits >= ${MIN_AES256_SECRET_BITS} minimum.`,
  };
}

/**
 * Educational BB84 -> Privacy Amplification -> AES-256-GCM demonstration bridge.
 * Leaves existing ENIGMA II aesGcm.ts and Classic ZK zk.ts completely untouched.
 */
export async function runQkdAesDemo(
  privacy: PrivacyAmplificationResult,
  plaintext: string,
  aad = 'ENIGMA-Q-BB84-DEMO'
): Promise<QkdAesDemoResult> {
  const check = canUseQkdForAes256(privacy);
  if (!check.eligible || !privacy.keyBytes) {
    return {
      eligible: false,
      reason: check.reason,
      ivHex: null,
      ciphertextHex: null,
      authTagHex: null,
      decryptedPlaintext: null,
      verified: false,
      educationalDisclaimer: QKD_AES_DISCLAIMER,
    };
  }

  if (!plaintext) {
    return {
      eligible: false,
      reason: 'Plaintext cannot be empty.',
      ivHex: null,
      ciphertextHex: null,
      authTagHex: null,
      decryptedPlaintext: null,
      verified: false,
      educationalDisclaimer: QKD_AES_DISCLAIMER,
    };
  }

  const cryptoApi = getCrypto();
  const aesKey = await cryptoApi.subtle.importKey(
    'raw',
    toArrayBuffer(privacy.keyBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  // Fresh 96-bit IV per encryption
  const iv = cryptoApi.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));
  const aadBytes = textEncoder.encode(aad);
  const ptBytes = textEncoder.encode(plaintext);

  const encryptedBuf = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(ptBytes)
  );

  const ctWithTag = new Uint8Array(encryptedBuf);
  const splitIdx = Math.max(0, ctWithTag.byteLength - AES_GCM_TAG_BYTES);
  const ciphertext = ctWithTag.slice(0, splitIdx);
  const authTag = ctWithTag.slice(splitIdx);

  const decryptedBuf = await cryptoApi.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(ctWithTag)
  );
  const decryptedPlaintext = textDecoder.decode(new Uint8Array(decryptedBuf));

  return {
    eligible: true,
    reason: 'AES-256-GCM encryption & tag verification succeeded using QKD-derived demo key.',
    ivHex: bytesToHex(iv),
    ciphertextHex: bytesToHex(ciphertext),
    authTagHex: bytesToHex(authTag),
    decryptedPlaintext,
    verified: decryptedPlaintext === plaintext,
    educationalDisclaimer: QKD_AES_DISCLAIMER,
  };
}

/**
 * Verifies that tampering with any ciphertext/tag byte fails GCM authentication.
 */
export async function verifyQkdAesTamperRejection(
  privacy: PrivacyAmplificationResult,
  plaintext: string,
  aad = 'ENIGMA-Q-BB84-DEMO'
): Promise<boolean> {
  const check = canUseQkdForAes256(privacy);
  if (!check.eligible || !privacy.keyBytes) return false;

  const cryptoApi = getCrypto();
  const aesKey = await cryptoApi.subtle.importKey(
    'raw',
    toArrayBuffer(privacy.keyBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const iv = cryptoApi.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));
  const aadBytes = textEncoder.encode(aad);
  const encryptedBuf = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(textEncoder.encode(plaintext))
  );

  const tampered = new Uint8Array(encryptedBuf);
  tampered[tampered.byteLength - 1] ^= 0xff;

  try {
    await cryptoApi.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aadBytes),
        tagLength: AES_GCM_TAG_BYTES * 8,
      },
      aesKey,
      toArrayBuffer(tampered)
    );
    return false;
  } catch {
    return true;
  }
}
