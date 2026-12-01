import { describe, expect, it } from 'vitest';
import {
  AES_GCM_IV_BYTES,
  AES_GCM_MAX_PLAINTEXT_BYTES,
  AES_GCM_TAG_BYTES,
  decryptAesGcm,
  encryptAesGcm,
  generateAesCartridge,
  tamperLastByte,
} from './aesGcm';

describe('ENIGMA II AES-256-GCM Web Crypto Engine', () => {
  it('generates non-extractable 256-bit keys and round-trips plaintext with AAD', async () => {
    const cartridge = await generateAesCartridge();
    expect(cartridge.key.extractable).toBe(false);
    expect(cartridge.id).toMatch(/^KEY-[0-9A-F]{4}-[0-9A-F]{4}$/);

    const plaintext = 'ENIGMA II AES-256-GCM Authenticated Payload';
    const aad = 'ENIGMA-II|HDR:V2';

    const enc = await encryptAesGcm(plaintext, cartridge, aad);
    expect(enc.iv.byteLength).toBe(AES_GCM_IV_BYTES);
    expect(enc.authTag.byteLength).toBe(AES_GCM_TAG_BYTES);
    expect(enc.ciphertextWithTag.byteLength).toBe(
      enc.ciphertext.byteLength + AES_GCM_TAG_BYTES
    );

    const dec = await decryptAesGcm(enc.ciphertextWithTag, enc.iv, cartridge, aad);
    expect(dec).toBe(plaintext);
  });

  it('allocates a unique 96-bit IV on every encryption under the same key', async () => {
    const cartridge = await generateAesCartridge();
    const ivs = new Set<string>();
    for (let i = 0; i < 16; i++) {
      const enc = await encryptAesGcm(`msg-${i}`, cartridge, 'aad');
      expect(ivs.has(enc.ivHex)).toBe(false);
      ivs.add(enc.ivHex);
    }
    expect(ivs.size).toBe(16);
  });

  it('rejects tampered tag, tampered ciphertext, wrong AAD, and wrong key cartridge', async () => {
    const cartridgeA = await generateAesCartridge();
    const cartridgeB = await generateAesCartridge();
    const enc = await encryptAesGcm('TOP SECRET PAYLOAD', cartridgeA, 'AAD-1');

    // Tampered auth tag (last byte)
    const badTagPayload = tamperLastByte(enc.ciphertextWithTag);
    await expect(
      decryptAesGcm(badTagPayload, enc.iv, cartridgeA, 'AAD-1')
    ).rejects.toThrow(/GCM authentication failed/);

    // Tampered ciphertext (first byte)
    const badCiphertextPayload = new Uint8Array(enc.ciphertextWithTag);
    badCiphertextPayload[0] ^= 0x01;
    await expect(
      decryptAesGcm(badCiphertextPayload, enc.iv, cartridgeA, 'AAD-1')
    ).rejects.toThrow(/GCM authentication failed/);

    // Wrong AAD
    await expect(
      decryptAesGcm(enc.ciphertextWithTag, enc.iv, cartridgeA, 'AAD-WRONG')
    ).rejects.toThrow(/GCM authentication failed/);

    // Wrong key cartridge
    await expect(
      decryptAesGcm(enc.ciphertextWithTag, enc.iv, cartridgeB, 'AAD-1')
    ).rejects.toThrow(/GCM authentication failed/);
  });

  it('rejects empty and oversized plaintext inputs', async () => {
    const cartridge = await generateAesCartridge();
    await expect(encryptAesGcm('', cartridge)).rejects.toThrow(/empty/i);
    const oversized = 'A'.repeat(AES_GCM_MAX_PLAINTEXT_BYTES + 1);
    await expect(encryptAesGcm(oversized, cartridge)).rejects.toThrow(/exceeds/i);
  });
});
