import { describe, expect, it } from 'vitest';
import { runBb84Experiment } from '../quantum/bb84';
import { MIN_AES256_SECRET_BITS } from '../quantum/privacyAmplification';
import { createSeededRandomSource } from '../quantum/random';
import { canUseQkdForAes256, runQkdAesDemo, verifyQkdAesTamperRejection } from './qkdBridge';

describe('QKD -> AES-256-GCM Educational Bridge', () => {
  it('enforces >= 320 secret bits and rejects aborted or undersized sessions', async () => {
    const tooSmall = runBb84Experiment(
      { roundCount: 64, eveEnabled: false, channelNoise: 0 },
      createSeededRandomSource(10)
    );
    const checkSmall = canUseQkdForAes256(tooSmall.privacy);
    expect(checkSmall.eligible).toBe(false);
    expect(tooSmall.privacy.estimatedSecretBits).toBeLessThan(MIN_AES256_SECRET_BITS);

    const demoSmall = await runQkdAesDemo(tooSmall.privacy, 'Hello');
    expect(demoSmall.eligible).toBe(false);
    expect(demoSmall.verified).toBe(false);
    expect(demoSmall.ciphertextHex).toBeNull();

    const aborted = runBb84Experiment(
      { roundCount: 2048, eveEnabled: true, channelNoise: 0 },
      createSeededRandomSource(10)
    );
    expect(aborted.privacy.status).toBe('aborted_qber');
    expect(canUseQkdForAes256(aborted.privacy).eligible).toBe(false);
  });

  it('encrypts/decrypts round-trip with fresh IVs and rejects ciphertext tampering', async () => {
    const full = runBb84Experiment(
      { roundCount: 2048, eveEnabled: false, channelNoise: 0 },
      createSeededRandomSource(2026)
    );
    expect(canUseQkdForAes256(full.privacy).eligible).toBe(true);

    const demo1 = await runQkdAesDemo(full.privacy, 'Quantum Resurrection 2026');
    const demo2 = await runQkdAesDemo(full.privacy, 'Quantum Resurrection 2026');

    expect(demo1.eligible).toBe(true);
    expect(demo1.verified).toBe(true);
    expect(demo1.decryptedPlaintext).toBe('Quantum Resurrection 2026');
    expect(demo1.ivHex).not.toBeNull();
    expect(demo2.ivHex).not.toBeNull();
    expect(demo1.ivHex).not.toBe(demo2.ivHex);
    expect(demo1.authTagHex).toHaveLength(32);

    const tamperRejected = await verifyQkdAesTamperRejection(
      full.privacy,
      'Quantum Resurrection 2026'
    );
    expect(tamperRejected).toBe(true);
  });
});
