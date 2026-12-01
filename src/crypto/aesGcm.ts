import { bytesToHex } from './zk';

export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_TAG_BYTES = 16;
export const AES_GCM_MAX_PLAINTEXT_BYTES = 65_536;

export interface AesCartridge {
  /** Non-secret visual identifier shown on the HUD badge; never derived from key material */
  readonly id: string;
  readonly key: CryptoKey;
  readonly createdAt: number;
  readonly usedNonces: Set<string>;
}

export interface AesGcmEncryptResult {
  readonly ciphertextWithTag: Uint8Array;
  readonly ciphertext: Uint8Array;
  readonly authTag: Uint8Array;
  readonly iv: Uint8Array;
  readonly ciphertextHex: string;
  readonly authTagHex: string;
  readonly ivHex: string;
  readonly aad: string;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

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

function formatCartridgeBadgeId(): string {
  const buf = getCrypto().getRandomValues(new Uint8Array(4));
  const hex = bytesToHex(buf).toUpperCase();
  return `KEY-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

/**
 * Generates a fresh non-extractable 256-bit AES-GCM CryptoKey cartridge
 * using CSPRNG entropy. Raw key bytes cannot be exported or logged.
 */
export async function generateAesCartridge(): Promise<AesCartridge> {
  const key = await getCrypto().subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  return {
    id: formatCartridgeBadgeId(),
    key,
    createdAt: Date.now(),
    usedNonces: new Set<string>(),
  };
}

function allocateUniqueIv(cartridge: AesCartridge): { iv: Uint8Array; ivHex: string } {
  const cryptoApi = getCrypto();
  for (let attempt = 0; attempt < 8; attempt++) {
    const iv = cryptoApi.getRandomValues(new Uint8Array(AES_GCM_IV_BYTES));
    const ivHex = bytesToHex(iv);
    if (!cartridge.usedNonces.has(ivHex)) {
      cartridge.usedNonces.add(ivHex);
      return { iv, ivHex };
    }
  }
  throw new Error('Failed to allocate a unique 96-bit nonce for this AES-256-GCM key.');
}

/**
 * Encrypts UTF-8 plaintext using AES-256-GCM with a unique 96-bit IV,
 * optional Additional Authenticated Data (AAD), and a 128-bit auth tag.
 */
export async function encryptAesGcm(
  plaintext: string,
  cartridge: AesCartridge,
  aad = ''
): Promise<AesGcmEncryptResult> {
  const plaintextBytes = textEncoder.encode(plaintext);
  if (plaintextBytes.byteLength === 0) {
    throw new Error('Cannot encrypt an empty plaintext payload.');
  }
  if (plaintextBytes.byteLength > AES_GCM_MAX_PLAINTEXT_BYTES) {
    throw new Error(
      `Plaintext exceeds maximum allowed size of ${AES_GCM_MAX_PLAINTEXT_BYTES} bytes.`
    );
  }

  const { iv, ivHex } = allocateUniqueIv(cartridge);
  const aadBytes = textEncoder.encode(aad);

  const encryptedBuf = await getCrypto().subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aadBytes),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    cartridge.key,
    toArrayBuffer(plaintextBytes)
  );

  const ciphertextWithTag = new Uint8Array(encryptedBuf);
  const splitIdx = Math.max(0, ciphertextWithTag.byteLength - AES_GCM_TAG_BYTES);
  const ciphertext = ciphertextWithTag.slice(0, splitIdx);
  const authTag = ciphertextWithTag.slice(splitIdx);

  return {
    ciphertextWithTag,
    ciphertext,
    authTag,
    iv,
    ciphertextHex: bytesToHex(ciphertext),
    authTagHex: bytesToHex(authTag),
    ivHex,
    aad,
  };
}

/**
 * Verifies the 128-bit GCM authentication tag and AAD before releasing plaintext.
 * Throws a safe generic error if authentication fails.
 */
export async function decryptAesGcm(
  ciphertextWithTag: Uint8Array,
  iv: Uint8Array,
  cartridge: AesCartridge,
  aad = ''
): Promise<string> {
  if (iv.byteLength !== AES_GCM_IV_BYTES) {
    throw new Error('Invalid AES-GCM initialization vector length.');
  }
  if (ciphertextWithTag.byteLength < AES_GCM_TAG_BYTES) {
    throw new Error('Invalid AES-GCM ciphertext: authentication tag missing.');
  }

  const aadBytes = textEncoder.encode(aad);
  let decryptedBuf: ArrayBuffer;
  try {
    decryptedBuf = await getCrypto().subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aadBytes),
        tagLength: AES_GCM_TAG_BYTES * 8,
      },
      cartridge.key,
      toArrayBuffer(ciphertextWithTag)
    );
  } catch {
    throw new Error(
      'GCM authentication failed: ciphertext, auth tag, AAD, or key cartridge does not match.'
    );
  }

  return textDecoder.decode(new Uint8Array(decryptedBuf));
}

/**
 * Returns a copy of the buffer with the final byte flipped (used to verify GCM tag rejection).
 */
export function tamperLastByte(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength === 0) return new Uint8Array(0);
  const copy = new Uint8Array(bytes);
  copy[copy.byteLength - 1] ^= 0xff;
  return copy;
}
