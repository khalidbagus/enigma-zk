import { describe, expect, it } from 'vitest';
import type { MachineKeyConfig } from '../enigma/engine';
import {
  HASH_PREFIX,
  MAX_PLAINTEXT_BYTES,
  PBKDF2_ITERATIONS,
  decryptSecret,
  encryptSecret,
  inspectHashMetadata,
  parseHashPayload,
} from './zk';

const BASE_CONFIG: MachineKeyConfig = {
  rotors: ['I', 'II', 'III'],
  positions: ['Q', 'W', 'E'],
  plugboard: [
    ['A', 'M'],
    ['B', 'T'],
  ],
};

describe('Enigma ZK Client-Side Cryptography', () => {
  it('round-trips a .env payload with mechanical state + passphrase', async () => {
    const secret = 'OPENAI_API_KEY=sk-test-123456\nDATABASE_URL=postgres://user:pass@localhost/db';
    const encrypted = await encryptSecret(secret, BASE_CONFIG, 'correct-horse-battery');

    expect(encrypted.hash.startsWith(HASH_PREFIX)).toBe(true);
    expect(encrypted.telemetry.iterations).toBe(PBKDF2_ITERATIONS);
    expect(encrypted.telemetry.saltHex).toHaveLength(32);
    expect(encrypted.telemetry.ivHex).toHaveLength(24);
    expect(encrypted.telemetry.canonicalKey).toBe('ENIGMA-ZK-V1|R:I-II-III|P:QWE|S:AM,BT');

    const decrypted = await decryptSecret(
      encrypted.hash,
      BASE_CONFIG,
      'correct-horse-battery'
    );
    expect(decrypted.plaintext).toBe(secret);
  }, 20_000);

  it('round-trips with an empty passphrase (mechanical key factor alone)', async () => {
    const secret = 'JWT_SECRET=ultra-secret-token';
    const { hash } = await encryptSecret(secret, BASE_CONFIG, '');
    const { plaintext } = await decryptSecret(hash, BASE_CONFIG, '');
    expect(plaintext).toBe(secret);
  }, 20_000);

  it('treats plugboard pair order as invariant across encryption and decryption', async () => {
    const secret = 'STRIPE_KEY=rk_live_999';
    const { hash } = await encryptSecret(secret, BASE_CONFIG, '');

    const reorderedConfig: MachineKeyConfig = {
      rotors: ['I', 'II', 'III'],
      positions: ['Q', 'W', 'E'],
      plugboard: [
        ['T', 'B'],
        ['M', 'A'],
      ],
    };
    const { plaintext } = await decryptSecret(hash, reorderedConfig, '');
    expect(plaintext).toBe(secret);
  }, 20_000);

  it('fails AES-GCM authentication when rotor ID, position, plugboard, or passphrase differs', async () => {
    const { hash } = await encryptSecret('API_KEY=secret', BASE_CONFIG, 'pw1');

    // Wrong rotor ID
    await expect(
      decryptSecret(hash, { ...BASE_CONFIG, rotors: ['I', 'II', 'IV'] }, 'pw1')
    ).rejects.toThrow(/Decryption failed/);

    // Wrong starting position
    await expect(
      decryptSecret(hash, { ...BASE_CONFIG, positions: ['Q', 'W', 'F'] }, 'pw1')
    ).rejects.toThrow(/Decryption failed/);

    // Wrong plugboard
    await expect(
      decryptSecret(hash, { ...BASE_CONFIG, plugboard: [['A', 'M']] }, 'pw1')
    ).rejects.toThrow(/Decryption failed/);

    // Wrong passphrase
    await expect(decryptSecret(hash, BASE_CONFIG, 'pw2')).rejects.toThrow(
      /Decryption failed/
    );
  }, 30_000);

  it('rejects tampered ciphertext, malformed hashes, and oversized plaintext', async () => {
    const { hash } = await encryptSecret('TOP_SECRET=42', BASE_CONFIG, '');

    // Tamper last char of hash
    const lastChar = hash.slice(-1);
    const tampered = hash.slice(0, -1) + (lastChar === 'A' ? 'B' : 'A');
    await expect(decryptSecret(tampered, BASE_CONFIG, '')).rejects.toThrow();

    expect(() => parseHashPayload('#v2.abc')).toThrow(/missing #v1\. prefix/);
    expect(() => parseHashPayload('#v1.AQID')).toThrow(/truncated/);
    expect(() => parseHashPayload('#v1.short')).toThrow(/Malformed base64url/);

    const oversized = 'A'.repeat(MAX_PLAINTEXT_BYTES + 1);
    await expect(encryptSecret(oversized, BASE_CONFIG, '')).rejects.toThrow(/64 KiB/);

    const meta = inspectHashMetadata(hash, BASE_CONFIG);
    expect(meta.saltHex).toHaveLength(32);
    expect(meta.ivHex).toHaveLength(24);
  }, 20_000);
});
