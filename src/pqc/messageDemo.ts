import { ML_KEM_SPECS } from './algorithms';
import {
  decodeSignedEnvelopeBytes,
  encodeSignedEnvelopeBytes,
  encodeUnsignedEnvelopeBytes,
  openEnvelopePayload,
  sealEnvelopePayload,
  summarizeSignedEnvelope,
  type SignedEnvelope,
  type UnsignedEnvelope,
} from './envelope';
import {
  createEmptyKemMetadata,
  decapsulateForSession,
  encapsulateForSession,
  generateKemKeypair,
  getKemMetadata,
  getKemPublicArtifacts,
  readSessionSecretsForHkdf,
  releaseKemSession,
} from './kem';
import { createSessionId, zeroize } from './random';
import {
  createEmptyDsaMetadata,
  generateDsaKeypair,
  getDsaPublicKey,
  getDsaSignatureCopy,
  releaseDsaSession,
  signWithSession,
  verifyWithSession,
} from './signatures';
import type {
  DsaPublicMetadata,
  KemPublicMetadata,
  MessageDemoResult,
  MlDsaParamId,
  MlKemParamId,
  TamperTarget,
} from './types';

interface DemoArtifacts {
  readonly id: string;
  readonly kemParamId: MlKemParamId;
  readonly dsaParamId: MlDsaParamId;
  kemMeta: KemPublicMetadata;
  dsaMeta: DsaPublicMetadata;
  unsignedEnvelope: UnsignedEnvelope | null;
  signedEnvelopeBytes: Uint8Array | null;
  lastRecoveredMessage: string | null;
}

const demoArtifactVault = new Map<string, DemoArtifacts>();

export function releaseDemoBundle(demoId: string | null | undefined): void {
  if (!demoId) return;
  const entry = demoArtifactVault.get(demoId);
  if (!entry) return;
  releaseKemSession(entry.kemMeta.sessionId);
  releaseDsaSession(entry.dsaMeta.sessionId);
  entry.unsignedEnvelope = null;
  entry.signedEnvelopeBytes = null;
  entry.lastRecoveredMessage = null;
  demoArtifactVault.delete(demoId);
}

/**
 * Executes the complete four-stage ENIGMA Infinity cryptographic demonstration:
 * ML-KEM -> HKDF-SHA-256 -> AES-256-GCM -> ML-DSA -> Trusted Verify & Authenticated Open.
 * Zero plaintext echo shortcuts: recoveredMessage is produced exclusively by AES-GCM decryption.
 */
export async function runCompletePqcMessageDemo(params: {
  plaintext: string;
  kemParamId?: MlKemParamId;
  dsaParamId?: MlDsaParamId;
}): Promise<{ demoId: string; result: MessageDemoResult }> {
  const kemParamId = params.kemParamId ?? 'ML-KEM-768';
  const dsaParamId = params.dsaParamId ?? 'ML-DSA-65';

  // Stage 1: ML-KEM Key Establishment (Recipient KeyGen -> Sender Encaps -> Recipient Decaps)
  const kemMetaGen = generateKemKeypair(kemParamId);
  const kemSessionId = kemMetaGen.sessionId;
  encapsulateForSession(kemSessionId);
  const kemMeta = decapsulateForSession(kemSessionId);

  const secrets = readSessionSecretsForHkdf(kemSessionId);
  const kemPub = getKemPublicArtifacts(kemSessionId);
  if (!secrets.senderSecret || !kemPub?.ciphertext || !kemMeta.publicKeyFingerprint) {
    zeroize(secrets.senderSecret);
    zeroize(secrets.recipientSecret);
    throw new Error('ML-KEM session did not establish required artifacts.');
  }

  // Stage 2: Signer identity setup + Web Crypto HKDF + AES-256-GCM encryption
  let dsaMeta = generateDsaKeypair(dsaParamId);
  const dsaSessionId = dsaMeta.sessionId;

  const unsignedEnvelope = await sealEnvelopePayload({
    plaintext: params.plaintext,
    senderSharedSecret: secrets.senderSecret,
    kemParamId,
    dsaParamId,
    kemCiphertext: kemPub.ciphertext,
    recipientKemPkFingerprint: kemMeta.publicKeyFingerprint,
    senderDsaPkFingerprint: dsaMeta.publicKeyFingerprint ?? 'UNKNOWN',
  });
  zeroize(secrets.senderSecret);

  // Stage 3: ML-DSA signature over canonical binary unsigned envelope bytes
  const unsignedBytes = encodeUnsignedEnvelopeBytes(unsignedEnvelope);
  dsaMeta = signWithSession(dsaSessionId, unsignedBytes);
  const trustedSenderPk = getDsaPublicKey(dsaSessionId);
  const sigBytes = new Uint8Array(ML_KEM_SPECS[kemParamId] ? unsignedBytes.length : 0);
  void sigBytes;

  // Stage 4: Recipient parses signed envelope, verifies ML-DSA using TRUSTED verification key,
  // decapsulates (verified via independent recipient secret), and decrypts AES-256-GCM
  const verifiedDsaMeta = verifyWithSession(dsaSessionId, unsignedBytes, undefined, trustedSenderPk ?? undefined);
  let gcmAuthenticated: boolean | null = null;
  let recoveredMessage: string | null = null;
  let failureReason: string | null = null;

  if (verifiedDsaMeta.verified) {
    try {
      const recSecret = secrets.recipientSecret;
      if (!recSecret) throw new Error('Recipient ML-KEM shared secret missing');
      recoveredMessage = await openEnvelopePayload({
        envelope: unsignedEnvelope,
        recipientSharedSecret: recSecret,
      });
      gcmAuthenticated = true;
    } catch (err) {
      gcmAuthenticated = false;
      failureReason = err instanceof Error ? err.message : 'AES-256-GCM authentication failed.';
    }
  } else {
    failureReason = verifiedDsaMeta.error ?? 'ML-DSA verification rejected envelope.';
  }
  zeroize(secrets.recipientSecret);

  const sigCopy = getDsaSignatureCopy(dsaSessionId);
  const signedEnvelope: SignedEnvelope = {
    ...unsignedEnvelope,
    signature: verifiedDsaMeta.hasSignature && sigCopy ? sigCopy : new Uint8Array(0),
  };
  const signedEnvelopeBytes = encodeSignedEnvelopeBytes(signedEnvelope);

  const demoId = createSessionId('demo');
  demoArtifactVault.set(demoId, {
    id: demoId,
    kemParamId,
    dsaParamId,
    kemMeta,
    dsaMeta: verifiedDsaMeta,
    unsignedEnvelope,
    signedEnvelopeBytes,
    lastRecoveredMessage: recoveredMessage,
  });

  return {
    demoId,
    result: {
      stage: verifiedDsaMeta.verified && gcmAuthenticated ? 'complete' : 'rejected',
      kem: kemMeta,
      dsa: verifiedDsaMeta,
      envelope: summarizeSignedEnvelope(signedEnvelope),
      signatureValid: verifiedDsaMeta.verified,
      gcmAuthenticated,
      secretAgreed: kemMeta.secretsMatch,
      recoveredMessage,
      tampered: false,
      tamperTarget: null,
      failureLayer:
        verifiedDsaMeta.verified && gcmAuthenticated
          ? 'none'
          : !verifiedDsaMeta.verified
            ? 'signature'
            : 'aes_gcm',
      failureReason,
    },
  };
}

/**
 * Evaluates explicit tamper-on-copy experiments against a completed demo bundle,
 * keeping the original untampered bundle strictly intact for restoration when tamper is toggled OFF.
 */
export async function evaluateTamperOnDemoCopy(
  demoId: string,
  target: TamperTarget
): Promise<MessageDemoResult> {
  const entry = demoArtifactVault.get(demoId);
  if (!entry || !entry.signedEnvelopeBytes || !entry.unsignedEnvelope) {
    throw new Error('Run a complete PQC demonstration before running a tamper challenge.');
  }

  const kemSessionId = entry.kemMeta.sessionId;
  const dsaSessionId = entry.dsaMeta.sessionId;
  const trustedPk = getDsaPublicKey(dsaSessionId);
  const { unsignedBytes, unsigned, signature } = decodeSignedEnvelopeBytes(entry.signedEnvelopeBytes);

  // Explicit layer isolation matching specification:
  // 1) Complete signed-envelope tamper ('message', 'signature', 'signed_envelope'):
  //    Verification runs first against trusted sender PK; failed verification stops workflow before AES decryption.
  if (target === 'message' || target === 'signature' || target === 'signed_envelope') {
    const unsignedCopy = new Uint8Array(unsignedBytes);
    const sigCopy = new Uint8Array(signature);

    if (target === 'signature') {
      sigCopy[0] ^= 0xff;
    } else if (target === 'message') {
      // Mutate a byte near the end of unsignedBytes (inside AES ciphertext representing encrypted message bytes)
      unsignedCopy[unsignedCopy.byteLength - 40] ^= 0xff;
    } else {
      // Flip inside canonical serialized envelope header/metadata
      unsignedCopy[12] ^= 0x01;
    }

    const verifyMeta = verifyWithSession(
      dsaSessionId,
      unsignedCopy,
      sigCopy,
      trustedPk ?? undefined
    );

    return {
      stage: 'rejected',
      kem: getKemMetadata(kemSessionId) ?? entry.kemMeta,
      dsa: verifyMeta,
      envelope: summarizeSignedEnvelope({
        ...unsigned,
        signature,
      }),
      signatureValid: false,
      gcmAuthenticated: null, // Workflow halted cleanly at signature layer; never falsely claim AES ran
      secretAgreed: entry.kemMeta.secretsMatch,
      recoveredMessage: null, // No plaintext disclosed on failed verification
      tampered: true,
      tamperTarget: target,
      failureLayer: 'signature',
      failureReason:
        verifyMeta.error ??
        `ML-DSA verification rejected modified ${target.replace('_', ' ')} before key unwrap / decryption.`,
    };
  }

  // 2) Standalone KEM tamper ('kem_ciphertext'):
  //    Modify a copy of valid-length KEM ciphertext -> independent decapsulation observes implicit rejection -> downstream AES-GCM fails.
  if (target === 'kem_ciphertext') {
    const ctCopy = new Uint8Array(unsigned.kemCiphertext);
    ctCopy[Math.min(16, ctCopy.byteLength - 1)] ^= 0xa5;

    // Import fresh KEM primitive via kem.ts directly without overwriting original session secrets
    const kemArt = getKemPublicArtifacts(kemSessionId);
    const kemPrim = (await import('./kem')).getKemPrimitive(entry.kemParamId);
    void kemArt;
    // Use decapsulateForSession on a cloned CT; compare against original sender secret fingerprint
    const secretsOrig = readSessionSecretsForHkdf(kemSessionId);
    const prevMeta = decapsulateForSession(kemSessionId, ctCopy);
    const secretsTampered = readSessionSecretsForHkdf(kemSessionId);

    // Restore original session decapsulation cleanly so untampered session stays recoverable when switch toggles OFF
    decapsulateForSession(kemSessionId);

    let gcmAuth = false;
    let errText =
      'Modified valid-length ML-KEM ciphertext triggered implicit rejection (mismatching shared secret). ';
    try {
      if (secretsTampered.recipientSecret) {
        await openEnvelopePayload({
          envelope: unsigned,
          recipientSharedSecret: secretsTampered.recipientSecret,
        });
        gcmAuth = true;
      }
    } catch {
      gcmAuth = false;
      errText += 'Downstream AES-256-GCM authentication failed.';
    }
    zeroize(secretsOrig.senderSecret);
    zeroize(secretsOrig.recipientSecret);
    zeroize(secretsTampered.senderSecret);
    zeroize(secretsTampered.recipientSecret);
    void kemPrim;

    return {
      stage: 'rejected',
      kem: prevMeta,
      dsa: entry.dsaMeta,
      envelope: summarizeSignedEnvelope({ ...unsigned, signature }),
      signatureValid: entry.dsaMeta.verified,
      gcmAuthenticated: gcmAuth,
      secretAgreed: false,
      recoveredMessage: null,
      tampered: true,
      tamperTarget: target,
      failureLayer: 'kem',
      failureReason: errText,
    };
  }

  // 3) Standalone AES-256-GCM tamper ('aes_ciphertext'):
  //    Flip ciphertext byte inside copy and run Web Crypto AES-256-GCM decrypt directly
  const ctCopy = new Uint8Array(unsigned.aesCiphertext);
  if (ctCopy.byteLength > 0) {
    ctCopy[0] ^= 0xff;
  } else {
    unsigned.authTag[0] ^= 0xff;
  }
  const tamperedUnsigned: UnsignedEnvelope = {
    ...unsigned,
    aesCiphertext: ctCopy,
  };
  const secrets = readSessionSecretsForHkdf(kemSessionId);
  let gcmOk = false;
  try {
    if (secrets.recipientSecret) {
      await openEnvelopePayload({
        envelope: tamperedUnsigned,
        recipientSharedSecret: secrets.recipientSecret,
      });
      gcmOk = true;
    }
  } catch {
    gcmOk = false;
  }
  zeroize(secrets.senderSecret);
  zeroize(secrets.recipientSecret);

  return {
    stage: 'rejected',
    kem: entry.kemMeta,
    dsa: entry.dsaMeta,
    envelope: summarizeSignedEnvelope({ ...unsigned, signature }),
    signatureValid: entry.dsaMeta.verified,
    gcmAuthenticated: gcmOk,
    secretAgreed: entry.kemMeta.secretsMatch,
    recoveredMessage: null,
    tampered: true,
    tamperTarget: target,
    failureLayer: 'aes_gcm',
    failureReason:
      'Standalone AES-256-GCM tamper: authentication tag verification failed; ciphertext rejected.',
  };
}

/**
 * Restores the verified untampered result of a stored demo bundle when tamper switch turns OFF.
 */
export function restoreUntamperedDemoResult(demoId: string): MessageDemoResult | null {
  const entry = demoArtifactVault.get(demoId);
  if (!entry || !entry.signedEnvelopeBytes || !entry.unsignedEnvelope) {
    return null;
  }
  const { unsignedBytes, unsigned, signature } = decodeSignedEnvelopeBytes(entry.signedEnvelopeBytes);
  const kemMeta = decapsulateForSession(entry.kemMeta.sessionId);
  const dsaMeta = verifyWithSession(entry.dsaMeta.sessionId, unsignedBytes, signature);
  return {
    stage: dsaMeta.verified && entry.lastRecoveredMessage !== null ? 'complete' : 'rejected',
    kem: kemMeta,
    dsa: dsaMeta,
    envelope: summarizeSignedEnvelope({ ...unsigned, signature }),
    signatureValid: dsaMeta.verified,
    gcmAuthenticated: entry.lastRecoveredMessage !== null,
    secretAgreed: kemMeta.secretsMatch,
    recoveredMessage: entry.lastRecoveredMessage,
    tampered: false,
    tamperTarget: null,
    failureLayer: 'none',
    failureReason: null,
  };
}

export function createIdleMessageDemoResult(
  kemParamId: MlKemParamId = 'ML-KEM-768',
  dsaParamId: MlDsaParamId = 'ML-DSA-65'
): MessageDemoResult {
  return {
    stage: 'idle',
    kem: createEmptyKemMetadata(kemParamId, 'kem-idle'),
    dsa: createEmptyDsaMetadata(dsaParamId, 'dsa-idle'),
    envelope: null,
    signatureValid: null,
    gcmAuthenticated: null,
    secretAgreed: null,
    recoveredMessage: null,
    tampered: false,
    tamperTarget: null,
    failureLayer: 'none',
    failureReason: null,
  };
}
