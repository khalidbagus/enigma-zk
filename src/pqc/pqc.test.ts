import { afterEach, describe, expect, it } from 'vitest';
import { ml_kem512, ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import {
  ML_DSA_SPECS,
  ML_KEM_SPECS,
  PQC_IMPLEMENTATION_LIMITATIONS,
  PQC_STANDARDS_REFERENCES,
} from './algorithms';
import {
  generateKemKeypair,
  encapsulateForSession,
  decapsulateForSession,
  encryptLetterInKemSession,
  testKemCiphertextTamper,
  getKemPublicArtifacts,
  releaseAllKemSessions,
} from './kem';
import {
  generateDsaKeypair,
  signWithSession,
  verifyWithSession,
  getDsaPublicKey,
  releaseAllDsaSessions,
} from './signatures';
import {
  AES_GCM_TAG_BYTES,
  decodeSignedEnvelopeBytes,
  deriveAes256GcmKeyFromSecret,
  encodeSignedEnvelopeBytes,
  encodeUnsignedEnvelopeBytes,
  openEnvelopePayload,
  sealEnvelopePayload,
} from './envelope';
import {
  evaluateTamperOnDemoCopy,
  releaseDemoBundle,
  restoreUntamperedDemoResult,
  runCompletePqcMessageDemo,
} from './messageDemo';
import type { MlDsaParamId, MlKemParamId, TamperTarget } from './types';

function makeSeed(length: number, offset: number): Uint8Array {
  return Uint8Array.from({ length }, (_, idx) => (idx * 37 + offset) & 0xff);
}

describe('ENIGMA Infinity real Post-Quantum Cryptography', () => {
  afterEach(() => {
    releaseAllKemSessions();
    releaseAllDsaSessions();
  });

  it('publishes accurate FIPS 203 / FIPS 204 byte sizes, standards refs, and limitations', () => {
    expect(ML_KEM_SPECS['ML-KEM-512'].publicKeyBytes).toBe(800);
    expect(ML_KEM_SPECS['ML-KEM-512'].ciphertextBytes).toBe(768);
    expect(ML_KEM_SPECS['ML-KEM-768'].publicKeyBytes).toBe(1184);
    expect(ML_KEM_SPECS['ML-KEM-768'].ciphertextBytes).toBe(1088);
    expect(ML_KEM_SPECS['ML-KEM-1024'].publicKeyBytes).toBe(1568);
    expect(ML_KEM_SPECS['ML-KEM-1024'].ciphertextBytes).toBe(1568);

    expect(ML_DSA_SPECS['ML-DSA-44'].publicKeyBytes).toBe(1312);
    expect(ML_DSA_SPECS['ML-DSA-44'].signatureBytes).toBe(2420);
    expect(ML_DSA_SPECS['ML-DSA-65'].publicKeyBytes).toBe(1952);
    expect(ML_DSA_SPECS['ML-DSA-65'].signatureBytes).toBe(3309);
    expect(ML_DSA_SPECS['ML-DSA-87'].publicKeyBytes).toBe(2592);
    expect(ML_DSA_SPECS['ML-DSA-87'].signatureBytes).toBe(4627);

    expect(PQC_STANDARDS_REFERENCES.some((ref) => ref.name.includes('FIPS 203'))).toBe(true);
    expect(PQC_STANDARDS_REFERENCES.some((ref) => ref.name.includes('FIPS 204'))).toBe(true);
    expect(PQC_IMPLEMENTATION_LIMITATIONS).toContain('FIPS 203');
  });

  it.each<MlKemParamId>(['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024'])(
    'completes %s keygen, encapsulation, decapsulation, and implicit rejection on tampered ciphertext',
    (paramId) => {
      const spec = ML_KEM_SPECS[paramId];
      const gen = generateKemKeypair(paramId);
      expect(gen.hasKeypair).toBe(true);
      expect(gen.publicKeyBytesLen).toBe(spec.publicKeyBytes);
      expect(gen.secretKeyBytesLen).toBe(spec.secretKeyBytes);
      expect(gen.publicKeyFingerprint).toBeTruthy();

      const enc = encapsulateForSession(gen.sessionId);
      expect(enc.hasCiphertext).toBe(true);
      expect(enc.ciphertextBytesLen).toBe(spec.ciphertextBytes);

      const dec = decapsulateForSession(gen.sessionId);
      expect(dec.secretsMatch).toBe(true);
      expect(dec.decapsulationRejectedImplicitly).toBe(false);
      expect(dec.senderSharedFingerprint).toBe(dec.recipientSharedFingerprint);

      // Implicit rejection: tampering ciphertext copy yields different pseudorandom shared secret
      const tamperCheck = testKemCiphertextTamper(gen.sessionId, 17);
      expect(tamperCheck.tamperedMatch).toBe(false);
      expect(tamperCheck.implicitRejectionObserved).toBe(true);
      expect(tamperCheck.tamperedRecipientFingerprint).not.toBe(
        tamperCheck.originalSenderFingerprint
      );

      // Original ciphertext still decapsulates cleanly
      const reDec = decapsulateForSession(gen.sessionId);
      expect(reDec.secretsMatch).toBe(true);
    }
  );

  it('produces deterministic KAT outputs matching @noble/post-quantum@0.7.1 primitives on fixed seeds', () => {
    const kemCases = [
      { id: 'ML-KEM-512' as const, prim: ml_kem512 },
      { id: 'ML-KEM-768' as const, prim: ml_kem768 },
      { id: 'ML-KEM-1024' as const, prim: ml_kem1024 },
    ];

    for (const { id, prim } of kemCases) {
      const seed = makeSeed(64, 11);
      const msgRand = makeSeed(32, 23);

      const a = generateKemKeypair(id, seed);
      const b = generateKemKeypair(id, seed);
      encapsulateForSession(a.sessionId, msgRand);
      encapsulateForSession(b.sessionId, msgRand);

      const decA = decapsulateForSession(a.sessionId);
      const decB = decapsulateForSession(b.sessionId);
      expect(decA.publicKeyFingerprint).toBe(decB.publicKeyFingerprint);
      expect(decA.ciphertextFingerprint).toBe(decB.ciphertextFingerprint);
      expect(decA.senderSharedFingerprint).toBe(decB.senderSharedFingerprint);

      const directKp = prim.keygen(seed);
      const directEnc = prim.encapsulate(directKp.publicKey, msgRand);
      const artA = getKemPublicArtifacts(a.sessionId)!;
      expect(artA.publicKey).toEqual(directKp.publicKey);
      expect(artA.ciphertext).toEqual(directEnc.cipherText);
    }

    const dsaCases = [
      { id: 'ML-DSA-44' as const, prim: ml_dsa44 },
      { id: 'ML-DSA-65' as const, prim: ml_dsa65 },
      { id: 'ML-DSA-87' as const, prim: ml_dsa87 },
    ];
    for (const { id, prim } of dsaCases) {
      const seed = makeSeed(32, 41);
      const entropy = makeSeed(32, 7);
      const msg = new TextEncoder().encode('KAT-HELLO-VECTOR');

      const d1 = generateDsaKeypair(id, seed);
      const d2 = generateDsaKeypair(id, seed);
      const s1 = signWithSession(d1.sessionId, msg, entropy);
      const s2 = signWithSession(d2.sessionId, msg, entropy);
      expect(s1.publicKeyFingerprint).toBe(s2.publicKeyFingerprint);
      expect(s1.signatureFingerprint).toBe(s2.signatureFingerprint);

      const directKp = prim.keygen(seed);
      const directSig = prim.sign(msg, directKp.secretKey, { extraEntropy: entropy });
      expect(getDsaPublicKey(d1.sessionId)).toEqual(directKp.publicKey);
      expect(prim.verify(directSig, msg, directKp.publicKey)).toBe(true);
    }
  });

  it('rejects malformed ML-KEM ciphertext lengths cleanly without crashing', () => {
    const gen = generateKemKeypair('ML-KEM-768');
    const dec = decapsulateForSession(gen.sessionId, new Uint8Array(12));
    expect(dec.secretsMatch).toBe(false);
    expect(dec.error).toMatch(/Malformed KEM ciphertext length/i);
  });

  it.each<MlDsaParamId>(['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87'])(
    'completes %s keygen, sign, verify and rejects modified messages, signatures, or wrong keys',
    (paramId) => {
      const spec = ML_DSA_SPECS[paramId];
      const kp = generateDsaKeypair(paramId);
      expect(kp.publicKeyBytesLen).toBe(spec.publicKeyBytes);
      expect(kp.secretKeyBytesLen).toBe(spec.secretKeyBytes);

      const msg = new TextEncoder().encode('ENIGMA-INFINITY-HELLO');
      const signed = signWithSession(kp.sessionId, msg);
      expect(signed.signatureBytesLen).toBe(spec.signatureBytes);

      const valid = verifyWithSession(kp.sessionId, msg);
      expect(valid.verified).toBe(true);

      // Modified message
      const badMsg = new Uint8Array(msg);
      badMsg[0] ^= 0x01;
      expect(verifyWithSession(kp.sessionId, badMsg).verified).toBe(false);

      // Wrong trusted public key
      const otherKp = generateDsaKeypair(paramId);
      const otherPk = getDsaPublicKey(otherKp.sessionId)!;
      expect(verifyWithSession(kp.sessionId, msg, undefined, otherPk).verified).toBe(false);

      // Malformed signature length
      expect(verifyWithSession(kp.sessionId, msg, new Uint8Array(16)).verified).toBe(false);
    }
  );

  it('derives HKDF AES-256-GCM keys, seals/opens payloads, and rejects tampered AAD or truncated binary envelopes', async () => {
    const shared = makeSeed(32, 99);
    const salt = makeSeed(32, 5);
    const key = await deriveAes256GcmKeyFromSecret(shared, salt);
    expect(key.type).toBe('secret');

    const kemCt = makeSeed(1088, 3);
    const unsigned = await sealEnvelopePayload({
      plaintext: 'HELLO AES',
      senderSharedSecret: shared,
      kemParamId: 'ML-KEM-768',
      dsaParamId: 'ML-DSA-65',
      kemCiphertext: kemCt,
      recipientKemPkFingerprint: 'AAAA-BBBB',
      senderDsaPkFingerprint: 'CCCC-DDDD',
    });
    expect(unsigned.authTag.byteLength).toBe(AES_GCM_TAG_BYTES);

    const opened = await openEnvelopePayload({
      envelope: unsigned,
      recipientSharedSecret: shared,
    });
    expect(opened).toBe('HELLO AES');

    // Mismatched AAD must fail GCM tag verification
    await expect(
      openEnvelopePayload({
        envelope: { ...unsigned, senderDsaPkFingerprint: 'TAMPERED-FP' },
        recipientSharedSecret: shared,
      })
    ).rejects.toThrow();

    const encoded = encodeSignedEnvelopeBytes({ ...unsigned, signature: makeSeed(3309, 1) });
    const decoded = decodeSignedEnvelopeBytes(encoded);
    expect(decoded.unsigned.kemParamId).toBe('ML-KEM-768');
    expect(decoded.unsigned.dsaParamId).toBe('ML-DSA-65');
    expect(encodeUnsignedEnvelopeBytes(decoded.unsigned)).toEqual(
      encodeUnsignedEnvelopeBytes(unsigned)
    );

    expect(() => decodeSignedEnvelopeBytes(encoded.slice(0, 14))).toThrow(/Truncated|Short/i);
    const badMagic = new Uint8Array(encoded);
    badMagic[4] = 0x00; // bytes 0..3 hold unsigned chunk length; byte 4 begins ENIGMAINF1 magic
    expect(() => decodeSignedEnvelopeBytes(badMagic)).toThrow(/magic/i);
  });

  it('runs complete ML-KEM + AES-256-GCM + ML-DSA demo for HELLO and Unicode text, enforcing zero raw secret bytes in public result', async () => {
    for (const plaintext of ['HELLO', 'ENIGMA ∞ PQC 🔐 Hallo 世界']) {
      const { demoId, result } = await runCompletePqcMessageDemo({
        plaintext,
        kemParamId: 'ML-KEM-768',
        dsaParamId: 'ML-DSA-65',
      });

      expect(result.stage).toBe('complete');
      expect(result.secretAgreed).toBe(true);
      expect(result.signatureValid).toBe(true);
      expect(result.gcmAuthenticated).toBe(true);
      expect(result.recoveredMessage).toBe(plaintext);
      expect(result.tampered).toBe(false);
      expect(result.failureLayer).toBe('none');
      expect(result.envelope?.aesCiphertextPreviewBytes.length).toBe(
        Math.min(64, result.envelope?.aesCiphertextBytesLen ?? 0)
      );

      // Verify zero raw secret keys or shared secret byte properties appear in public metadata
      expect('secretKey' in result.kem).toBe(false);
      expect('recipientSecretKey' in result.kem).toBe(false);
      expect('senderSharedSecret' in result.kem).toBe(false);
      expect('recipientSharedSecret' in result.kem).toBe(false);
      expect('secretKey' in result.dsa).toBe(false);

      releaseDemoBundle(demoId);
    }
  });

  it.each<{ target: TamperTarget; expectedLayer: string }>([
    { target: 'message', expectedLayer: 'signature' },
    { target: 'signature', expectedLayer: 'signature' },
    { target: 'signed_envelope', expectedLayer: 'signature' },
    { target: 'kem_ciphertext', expectedLayer: 'kem' },
    { target: 'aes_ciphertext', expectedLayer: 'aes_gcm' },
  ])(
    'rejects copy tampered at $target at $expectedLayer without leaking plaintext and preserves clean original bundle',
    async ({ target, expectedLayer }) => {
      const { demoId, result: clean } = await runCompletePqcMessageDemo({
        plaintext: 'HELLO',
        kemParamId: 'ML-KEM-512',
        dsaParamId: 'ML-DSA-44',
      });
      expect(clean.recoveredMessage).toBe('HELLO');

      const rejected = await evaluateTamperOnDemoCopy(demoId, target);
      expect(rejected.stage).toBe('rejected');
      expect(rejected.tampered).toBe(true);
      expect(rejected.tamperTarget).toBe(target);
      expect(rejected.failureLayer).toBe(expectedLayer);
      expect(rejected.recoveredMessage).toBeNull();

      // Original untampered bundle remains completely intact
      const restored = restoreUntamperedDemoResult(demoId)!;
      expect(restored.stage).toBe('complete');
      expect(restored.tampered).toBe(false);
      expect(restored.recoveredMessage).toBe('HELLO');

      releaseDemoBundle(demoId);
    }
  );

  it('encrypts live typed letters in an agreed ML-KEM session via AES-256-GCM without leaking secrets', async () => {
    const gen = generateKemKeypair('ML-KEM-768');
    encapsulateForSession(gen.sessionId);
    const dec = decapsulateForSession(gen.sessionId);
    expect(dec.secretsMatch).toBe(true);

    const enc0 = await encryptLetterInKemSession(gen.sessionId, 'H', 0);
    const enc1 = await encryptLetterInKemSession(gen.sessionId, 'H', 1);
    expect(enc0.cipherByte).toBeGreaterThanOrEqual(0);
    expect(enc0.cipherByte).toBeLessThanOrEqual(255);
    expect(enc0.cipherHex).toMatch(/^[0-9A-F]{2}$/);
    // Unique counter IV produces fresh ciphertext output even for repeated identical letters
    expect(enc1.cipherHex).not.toBe(enc0.cipherHex);
  });
});
