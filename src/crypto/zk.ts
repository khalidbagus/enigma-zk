import { deflateSync, inflateSync } from 'fflate';
import { canonicalizeMachineKey, type MachineKeyConfig } from '../enigma/engine';

export const CRYPTO_VERSION = 0x01;
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const GCM_TAG_BYTES = 16;
export const HEADER_BYTES = 1 + SALT_BYTES + IV_BYTES;
export const PBKDF2_ITERATIONS = 250_000;
export const MAX_PLAINTEXT_BYTES = 65_536;
export const MAX_INFLATED_BYTES = 1_048_576;
export const SOFT_URL_HASH_WARN_LENGTH = 8_000;
export const HASH_PREFIX = '#v1.';

export interface ZkTelemetry {
  version: number;
  saltHex: string;
  ivHex: string;
  canonicalKey: string;
  ciphertextHex: string;
  plaintextBytes: number;
  compressedBytes: number;
  urlLength: number;
  iterations: number;
}

export interface EncryptResult {
  hash: string;
  telemetry: ZkTelemetry;
  exceedsSoftUrlLimit: boolean;
}

export interface DecryptResult {
  plaintext: string;
  telemetry: ZkTelemetry;
}

export interface ParsedHashHeader {
  version: number;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: Uint8Array;
  saltHex: string;
  ivHex: string;
  ciphertextHex: string;
  urlLength: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

function getSubtleCrypto(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this environment.');
  }
  return c.subtle;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(str: string): Uint8Array {
  if (!/^[A-Za-z0-9\-_]+$/.test(str) || str.length % 4 === 1) {
    throw new Error('Malformed base64url payload.');
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function normalizeHashInput(hashOrUrl: string): string {
  const trimmed = hashOrUrl.trim();
  const hashIdx = trimmed.indexOf('#');
  if (hashIdx !== -1) {
    return trimmed.slice(hashIdx);
  }
  if (trimmed.startsWith('v1.')) {
    return `#${trimmed}`;
  }
  return trimmed;
}

export function parseHashPayload(hashOrUrl: string): ParsedHashHeader {
  const hash = normalizeHashInput(hashOrUrl);
  if (!hash.startsWith(HASH_PREFIX)) {
    throw new Error('Invalid Enigma ZK link: missing #v1. prefix.');
  }

  const encoded = hash.slice(HASH_PREFIX.length);
  if (encoded.length === 0) {
    throw new Error('Invalid Enigma ZK link: empty payload.');
  }

  const raw = base64UrlDecode(encoded);
  if (raw.length < HEADER_BYTES + GCM_TAG_BYTES) {
    throw new Error('Invalid Enigma ZK link: truncated payload.');
  }

  const version = raw[0];
  if (version !== CRYPTO_VERSION) {
    throw new Error(`Unsupported Enigma ZK payload version: ${version}.`);
  }

  const salt = raw.slice(1, 1 + SALT_BYTES);
  const iv = raw.slice(1 + SALT_BYTES, HEADER_BYTES);
  const ciphertext = raw.slice(HEADER_BYTES);

  return {
    version,
    salt,
    iv,
    ciphertext,
    saltHex: bytesToHex(salt),
    ivHex: bytesToHex(iv),
    ciphertextHex: bytesToHex(ciphertext),
    urlLength: hash.length,
  };
}

/**
 * Extracts non-secret metadata from a #v1. hash so the ZK Inspector can display
 * Salt, IV, and Ciphertext immediately upon loading a shared link.
 */
export function inspectHashMetadata(
  hashOrUrl: string,
  keyConfig: MachineKeyConfig
): ZkTelemetry {
  const parsed = parseHashPayload(hashOrUrl);
  const canonicalKey = canonicalizeMachineKey(keyConfig);
  return {
    version: parsed.version,
    saltHex: parsed.saltHex,
    ivHex: parsed.ivHex,
    canonicalKey,
    ciphertextHex: parsed.ciphertextHex,
    plaintextBytes: 0,
    compressedBytes: Math.max(0, parsed.ciphertext.length - GCM_TAG_BYTES),
    urlLength: parsed.urlLength,
    iterations: PBKDF2_ITERATIONS,
  };
}

async function deriveAesGcmKey(
  canonicalKey: string,
  passphrase: string,
  salt: Uint8Array,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const ikmString = `${passphrase}\x00${canonicalKey}`;
  const ikmBytes = textEncoder.encode(ikmString);

  const baseKey = await subtle.importKey(
    'raw',
    toArrayBuffer(ikmBytes),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    [usage]
  );
}

/**
 * Compresses UTF-8 plaintext with fflate and encrypts using AES-256-GCM bound
 * to the serialized 3D Enigma machine state + optional passphrase.
 */
export async function encryptSecret(
  plaintext: string,
  keyConfig: MachineKeyConfig,
  passphrase = ''
): Promise<EncryptResult> {
  const plaintextBytes = textEncoder.encode(plaintext);
  if (plaintextBytes.byteLength === 0) {
    throw new Error('Cannot encrypt an empty secret.');
  }
  if (plaintextBytes.byteLength > MAX_PLAINTEXT_BYTES) {
    throw new Error(
      `Secret exceeds maximum allowed size of ${MAX_PLAINTEXT_BYTES} bytes (64 KiB).`
    );
  }

  const canonicalKey = canonicalizeMachineKey(keyConfig);
  const compressed = deflateSync(plaintextBytes, { level: 6 });

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const aad = textEncoder.encode(`v1|${canonicalKey}`);

  const aesKey = await deriveAesGcmKey(canonicalKey, passphrase, salt, 'encrypt');
  const encryptedBuf = await getSubtleCrypto().encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
    },
    aesKey,
    toArrayBuffer(compressed)
  );
  const ciphertext = new Uint8Array(encryptedBuf);

  const wire = new Uint8Array(HEADER_BYTES + ciphertext.byteLength);
  wire[0] = CRYPTO_VERSION;
  wire.set(salt, 1);
  wire.set(iv, 1 + SALT_BYTES);
  wire.set(ciphertext, HEADER_BYTES);

  const hash = `${HASH_PREFIX}${base64UrlEncode(wire)}`;

  return {
    hash,
    exceedsSoftUrlLimit: hash.length > SOFT_URL_HASH_WARN_LENGTH,
    telemetry: {
      version: CRYPTO_VERSION,
      saltHex: bytesToHex(salt),
      ivHex: bytesToHex(iv),
      canonicalKey,
      ciphertextHex: bytesToHex(ciphertext),
      plaintextBytes: plaintextBytes.byteLength,
      compressedBytes: compressed.byteLength,
      urlLength: hash.length,
      iterations: PBKDF2_ITERATIONS,
    },
  };
}

/**
 * Decrypts a #v1.<base64url> hash using the current 3D mechanical configuration
 * and optional passphrase, authenticating via AES-256-GCM AAD and inflating.
 */
export async function decryptSecret(
  hashOrUrl: string,
  keyConfig: MachineKeyConfig,
  passphrase = ''
): Promise<DecryptResult> {
  const parsed = parseHashPayload(hashOrUrl);
  const canonicalKey = canonicalizeMachineKey(keyConfig);
  const aad = textEncoder.encode(`v1|${canonicalKey}`);

  const aesKey = await deriveAesGcmKey(canonicalKey, passphrase, parsed.salt, 'decrypt');

  let decryptedCompressed: ArrayBuffer;
  try {
    decryptedCompressed = await getSubtleCrypto().decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(parsed.iv),
        additionalData: toArrayBuffer(aad),
      },
      aesKey,
      toArrayBuffer(parsed.ciphertext)
    );
  } catch {
    throw new Error(
      'Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match.'
    );
  }

  const compressedBytes = new Uint8Array(decryptedCompressed);
  let inflated: Uint8Array;
  try {
    inflated = inflateSync(compressedBytes);
  } catch {
    throw new Error('Decrypted payload is corrupted and could not be decompressed.');
  }

  if (inflated.byteLength > MAX_INFLATED_BYTES) {
    throw new Error('Decompressed payload exceeds 1 MiB safety limit.');
  }

  const plaintext = textDecoder.decode(inflated);

  return {
    plaintext,
    telemetry: {
      version: parsed.version,
      saltHex: parsed.saltHex,
      ivHex: parsed.ivHex,
      canonicalKey,
      ciphertextHex: parsed.ciphertextHex,
      plaintextBytes: inflated.byteLength,
      compressedBytes: compressedBytes.byteLength,
      urlLength: parsed.urlLength,
      iterations: PBKDF2_ITERATIONS,
    },
  };
}
