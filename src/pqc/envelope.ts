import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, fingerprintBytes, getSecureRandomBytes, zeroize } from './random';
import type { EnvelopePublicSummary, MlDsaParamId, MlKemParamId } from './types';

const ENVELOPE_MAGIC = new TextEncoder().encode('ENIGMAINF1'); // 10 bytes
export const ENVELOPE_PROTOCOL_VERSION = 1;
const HKDF_INFO_BYTES = new TextEncoder().encode('ENIGMA-INFINITY-V1-AES256GCM');
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

export const HKDF_SALT_BYTES = 32;
export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_TAG_BYTES = 16;

const KEM_CODES: Record<MlKemParamId, number> = {
  'ML-KEM-512': 1,
  'ML-KEM-768': 2,
  'ML-KEM-1024': 3,
};
const KEM_BY_CODE: Record<number, MlKemParamId> = {
  1: 'ML-KEM-512',
  2: 'ML-KEM-768',
  3: 'ML-KEM-1024',
};

const DSA_CODES: Record<MlDsaParamId, number> = {
  'ML-DSA-44': 1,
  'ML-DSA-65': 2,
  'ML-DSA-87': 3,
};
const DSA_BY_CODE: Record<number, MlDsaParamId> = {
  1: 'ML-DSA-44',
  2: 'ML-DSA-65',
  3: 'ML-DSA-87',
};

export interface UnsignedEnvelope {
  readonly protocolVersion: number;
  readonly kemParamId: MlKemParamId;
  readonly dsaParamId: MlDsaParamId;
  readonly kemCiphertext: Uint8Array;
  readonly hkdfSalt: Uint8Array;
  readonly iv: Uint8Array;
  readonly aesCiphertext: Uint8Array;
  readonly authTag: Uint8Array;
  readonly recipientKemPkFingerprint: string;
  readonly senderDsaPkFingerprint: string;
}

export interface SignedEnvelope extends UnsignedEnvelope {
  readonly signature: Uint8Array;
}

function getCrypto(): Crypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is required for HKDF and AES-256-GCM.');
  }
  return c;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function writeU16(buf: number[], val: number): void {
  buf.push((val >>> 8) & 0xff, val & 0xff);
}

function writeU32(buf: number[], val: number): void {
  buf.push((val >>> 24) & 0xff, (val >>> 16) & 0xff, (val >>> 8) & 0xff, val & 0xff);
}

function writeChunk(buf: number[], data: Uint8Array): void {
  writeU32(buf, data.byteLength);
  for (let i = 0; i < data.byteLength; i++) {
    buf.push(data[i]);
  }
}

function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.byteLength) throw new Error('Truncated binary envelope u32');
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readChunk(bytes: Uint8Array, offset: number): { chunk: Uint8Array; nextOffset: number } {
  const len = readU32(bytes, offset);
  const start = offset + 4;
  if (start + len > bytes.byteLength) {
    throw new Error('Truncated binary envelope chunk');
  }
  return {
    chunk: bytes.slice(start, start + len),
    nextOffset: start + len,
  };
}

/**
 * Canonical unambiguous AAD covering envelope header parameters, salt, IV, and public-key fingerprints.
 */
export function buildCanonicalAadBytes(env: {
  protocolVersion: number;
  kemParamId: MlKemParamId;
  dsaParamId: MlDsaParamId;
  hkdfSalt: Uint8Array;
  iv: Uint8Array;
  recipientKemPkFingerprint: string;
  senderDsaPkFingerprint: string;
}): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < ENVELOPE_MAGIC.byteLength; i++) out.push(ENVELOPE_MAGIC[i]);
  out.push(env.protocolVersion & 0xff);
  out.push(KEM_CODES[env.kemParamId]);
  out.push(DSA_CODES[env.dsaParamId]);
  writeChunk(out, env.hkdfSalt);
  writeChunk(out, env.iv);
  writeChunk(out, textEncoder.encode(env.recipientKemPkFingerprint));
  writeChunk(out, textEncoder.encode(env.senderDsaPkFingerprint));
  return new Uint8Array(out);
}

/**
 * Canonical length-prefixed binary representation signed by ML-DSA (never ambiguous JSON).
 */
export function encodeUnsignedEnvelopeBytes(env: UnsignedEnvelope): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < ENVELOPE_MAGIC.byteLength; i++) out.push(ENVELOPE_MAGIC[i]);
  writeU16(out, env.protocolVersion);
  out.push(KEM_CODES[env.kemParamId]);
  out.push(DSA_CODES[env.dsaParamId]);
  writeChunk(out, env.kemCiphertext);
  writeChunk(out, env.hkdfSalt);
  writeChunk(out, env.iv);
  writeChunk(out, env.aesCiphertext);
  writeChunk(out, env.authTag);
  writeChunk(out, textEncoder.encode(env.recipientKemPkFingerprint));
  writeChunk(out, textEncoder.encode(env.senderDsaPkFingerprint));
  return new Uint8Array(out);
}

export function decodeUnsignedEnvelopeBytes(bytes: Uint8Array): UnsignedEnvelope {
  if (bytes.byteLength < ENVELOPE_MAGIC.byteLength + 4) {
    throw new Error('Malformed binary envelope: too short');
  }
  for (let i = 0; i < ENVELOPE_MAGIC.byteLength; i++) {
    if (bytes[i] !== ENVELOPE_MAGIC[i]) {
      throw new Error('Malformed binary envelope: invalid magic header');
    }
  }
  let pos = ENVELOPE_MAGIC.byteLength;
  const protocolVersion = (bytes[pos] << 8) | bytes[pos + 1];
  pos += 2;
  if (protocolVersion !== ENVELOPE_PROTOCOL_VERSION) {
    throw new Error(`Unsupported envelope version: ${protocolVersion}`);
  }
  const kemParamId = KEM_BY_CODE[bytes[pos]];
  const dsaParamId = DSA_BY_CODE[bytes[pos + 1]];
  pos += 2;
  if (!kemParamId || !dsaParamId) {
    throw new Error('Unsupported algorithm identifier in binary envelope');
  }

  const cKem = readChunk(bytes, pos);
  const cSalt = readChunk(bytes, cKem.nextOffset);
  const cIv = readChunk(bytes, cSalt.nextOffset);
  const cCt = readChunk(bytes, cIv.nextOffset);
  const cTag = readChunk(bytes, cCt.nextOffset);
  const cKemFp = readChunk(bytes, cTag.nextOffset);
  const cDsaFp = readChunk(bytes, cKemFp.nextOffset);

  if (cDsaFp.nextOffset !== bytes.byteLength) {
    throw new Error('Malformed binary envelope: trailing bytes detected');
  }

  return {
    protocolVersion,
    kemParamId,
    dsaParamId,
    kemCiphertext: cKem.chunk,
    hkdfSalt: cSalt.chunk,
    iv: cIv.chunk,
    aesCiphertext: cCt.chunk,
    authTag: cTag.chunk,
    recipientKemPkFingerprint: textDecoder.decode(cKemFp.chunk),
    senderDsaPkFingerprint: textDecoder.decode(cDsaFp.chunk),
  };
}

export function encodeSignedEnvelopeBytes(env: SignedEnvelope): Uint8Array {
  const unsigned = encodeUnsignedEnvelopeBytes(env);
  const out: number[] = [];
  writeChunk(out, unsigned);
  writeChunk(out, env.signature);
  return new Uint8Array(out);
}

export function decodeSignedEnvelopeBytes(bytes: Uint8Array): {
  unsignedBytes: Uint8Array;
  unsigned: UnsignedEnvelope;
  signature: Uint8Array;
} {
  const cUnsigned = readChunk(bytes, 0);
  const cSig = readChunk(bytes, cUnsigned.nextOffset);
  if (cSig.nextOffset !== bytes.byteLength) {
    throw new Error('Malformed signed envelope: trailing bytes detected');
  }
  const unsigned = decodeUnsignedEnvelopeBytes(cUnsigned.chunk);
  return {
    unsignedBytes: cUnsigned.chunk,
    unsigned,
    signature: cSig.chunk,
  };
}

export async function deriveAes256GcmKeyFromSecret(
  sharedSecret: Uint8Array,
  salt: Uint8Array
): Promise<CryptoKey> {
  if (sharedSecret.byteLength !== 32) {
    throw new Error(`Expected 32-byte ML-KEM shared secret, got ${sharedSecret.byteLength} B`);
  }
  const cryptoApi = getCrypto();
  const baseKey = await cryptoApi.subtle.importKey(
    'raw',
    toArrayBuffer(sharedSecret),
    'HKDF',
    false,
    ['deriveKey']
  );

  return cryptoApi.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(salt),
      info: toArrayBuffer(HKDF_INFO_BYTES),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function sealEnvelopePayload(params: {
  plaintext: string;
  senderSharedSecret: Uint8Array;
  kemParamId: MlKemParamId;
  dsaParamId: MlDsaParamId;
  kemCiphertext: Uint8Array;
  recipientKemPkFingerprint: string;
  senderDsaPkFingerprint: string;
}): Promise<UnsignedEnvelope> {
  const cryptoApi = getCrypto();
  const hkdfSalt = getSecureRandomBytes(HKDF_SALT_BYTES);
  const iv = getSecureRandomBytes(AES_GCM_IV_BYTES);
  const aesKey = await deriveAes256GcmKeyFromSecret(params.senderSharedSecret, hkdfSalt);

  const aad = buildCanonicalAadBytes({
    protocolVersion: ENVELOPE_PROTOCOL_VERSION,
    kemParamId: params.kemParamId,
    dsaParamId: params.dsaParamId,
    hkdfSalt,
    iv,
    recipientKemPkFingerprint: params.recipientKemPkFingerprint,
    senderDsaPkFingerprint: params.senderDsaPkFingerprint,
  });

  const ptBytes = textEncoder.encode(params.plaintext);
  const encryptedBuf = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      additionalData: toArrayBuffer(aad),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(ptBytes)
  );
  zeroize(ptBytes);

  const combined = new Uint8Array(encryptedBuf);
  const split = combined.byteLength - AES_GCM_TAG_BYTES;
  const aesCiphertext = combined.slice(0, split);
  const authTag = combined.slice(split);

  return {
    protocolVersion: ENVELOPE_PROTOCOL_VERSION,
    kemParamId: params.kemParamId,
    dsaParamId: params.dsaParamId,
    kemCiphertext: new Uint8Array(params.kemCiphertext),
    hkdfSalt,
    iv,
    aesCiphertext,
    authTag,
    recipientKemPkFingerprint: params.recipientKemPkFingerprint,
    senderDsaPkFingerprint: params.senderDsaPkFingerprint,
  };
}

export async function openEnvelopePayload(params: {
  envelope: UnsignedEnvelope;
  recipientSharedSecret: Uint8Array;
}): Promise<string> {
  const { envelope, recipientSharedSecret } = params;
  const cryptoApi = getCrypto();
  const aesKey = await deriveAes256GcmKeyFromSecret(recipientSharedSecret, envelope.hkdfSalt);

  const aad = buildCanonicalAadBytes({
    protocolVersion: envelope.protocolVersion,
    kemParamId: envelope.kemParamId,
    dsaParamId: envelope.dsaParamId,
    hkdfSalt: envelope.hkdfSalt,
    iv: envelope.iv,
    recipientKemPkFingerprint: envelope.recipientKemPkFingerprint,
    senderDsaPkFingerprint: envelope.senderDsaPkFingerprint,
  });

  const ctWithTag = new Uint8Array(envelope.aesCiphertext.byteLength + envelope.authTag.byteLength);
  ctWithTag.set(envelope.aesCiphertext, 0);
  ctWithTag.set(envelope.authTag, envelope.aesCiphertext.byteLength);

  const plainBuf = await cryptoApi.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(envelope.iv),
      additionalData: toArrayBuffer(aad),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(ctWithTag)
  );
  return textDecoder.decode(new Uint8Array(plainBuf));
}

export function summarizeSignedEnvelope(env: SignedEnvelope): EnvelopePublicSummary {
  const signedBytes = encodeSignedEnvelopeBytes(env);
  const aadBytes = buildCanonicalAadBytes(env);
  return {
    protocolVersion: env.protocolVersion,
    kemParamId: env.kemParamId,
    dsaParamId: env.dsaParamId,
    kemCiphertextBytesLen: env.kemCiphertext.byteLength,
    kemCiphertextFingerprint: fingerprintBytes(env.kemCiphertext),
    aesCiphertextBytesLen: env.aesCiphertext.byteLength,
    aesCiphertextPreviewBytes: Array.from(env.aesCiphertext.subarray(0, 64)),
    authTagBytesLen: env.authTag.byteLength,
    ivHex: bytesToHex(env.iv),
    saltHex: bytesToHex(sha256(env.hkdfSalt).slice(0, 8)),
    senderSigningKeyFingerprint: env.senderDsaPkFingerprint,
    recipientKemKeyFingerprint: env.recipientKemPkFingerprint,
    totalEnvelopeBytes: signedBytes.byteLength,
    envelopeFingerprint: fingerprintBytes(signedBytes),
    aadDescription: `${aadBytes.byteLength} B canonical header + salt + IV + PK fingerprints`,
  };
}

/**
 * Encrypts a single typed letter using Web Crypto AES-256-GCM derived from an established ML-KEM
 * shared secret and a deterministic 12-byte counter IV (8-byte random prefix + 32-bit BE counter),
 * returning a real ciphertext byte projected cleanly onto the 3D lampboard.
 */
export async function encryptLetterWithKemSecret(params: {
  sharedSecret: Uint8Array;
  salt: Uint8Array;
  ivPrefix8: Uint8Array;
  counter: number;
  letter: string;
}): Promise<{ cipherByte: number; cipherHex: string }> {
  const cryptoApi = getCrypto();
  const aesKey = await deriveAes256GcmKeyFromSecret(params.sharedSecret, params.salt);
  const iv = new Uint8Array(AES_GCM_IV_BYTES);
  iv.set(params.ivPrefix8.subarray(0, 8), 0);
  const c = params.counter >>> 0;
  iv[8] = (c >>> 24) & 0xff;
  iv[9] = (c >>> 16) & 0xff;
  iv[10] = (c >>> 8) & 0xff;
  iv[11] = c & 0xff;

  const pt = textEncoder.encode(params.letter);
  const encryptedBuf = await cryptoApi.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      tagLength: AES_GCM_TAG_BYTES * 8,
    },
    aesKey,
    toArrayBuffer(pt)
  );
  const ctByte = new Uint8Array(encryptedBuf)[0] ?? 0;
  return {
    cipherByte: ctByte,
    cipherHex: ctByte.toString(16).padStart(2, '0').toUpperCase(),
  };
}
