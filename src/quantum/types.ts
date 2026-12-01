export type Bit = 0 | 1;

/** Z = rectilinear (+ / H,V), X = diagonal (x / D,A) */
export type Basis = 'Z' | 'X';

export type QuantumStateId = 'H' | 'V' | 'D' | 'A';

export type ChannelNoiseLevel = 0 | 0.05 | 0.15 | 0.25;

export type PauliError = 'I' | 'X' | 'Y' | 'Z';

/** Abstract mathematical Bloch vector (H = +Z, V = -Z, D = +X, A = -X) */
export interface BlochVector {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ModelLocalVector {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type ExperimentStatus =
  | 'idle'
  | 'preparing'
  | 'transmitting'
  | 'measuring'
  | 'sifting'
  | 'estimating'
  | 'accepted'
  | 'aborted'
  | 'completed';

export type ScenarioId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface EveRoundRecord {
  readonly intercepted: boolean;
  readonly eveBasis: Basis | null;
  readonly eveBit: Bit | null;
  readonly resentState: QuantumStateId | null;
  readonly resentVector: BlochVector | null;
  readonly probabilityPlus: number | null;
}

export interface PhotonRoundRecord {
  readonly roundIndex: number;
  readonly aliceBit: Bit;
  readonly aliceBasis: Basis;
  readonly preparedState: QuantumStateId;
  readonly preparedVector: BlochVector;
  readonly eve: EveRoundRecord;
  readonly pauliErrorPreEve: PauliError;
  readonly pauliErrorPostEve: PauliError;
  readonly vectorArrivingAtBob: BlochVector;
  readonly bobBasis: Basis;
  readonly bobBit: Bit;
  readonly bobCollapsedState: QuantumStateId;
  readonly bobProbabilityPlus: number;
  readonly basisMatch: boolean;
  readonly bitError: boolean;
  readonly revealedInSample: boolean;
  readonly keptInKey: boolean;
}

export type QuantumEventKind =
  | 'QRNG_SAMPLE'
  | 'ALICE_PREPARE'
  | 'PHOTON_EMIT'
  | 'CHANNEL_NOISE'
  | 'EVE_INTERCEPT'
  | 'EVE_RESEND'
  | 'BOB_MEASURE'
  | 'ROUND_SIFT'
  | 'QBER_ESTIMATE'
  | 'PRIVACY_AMPLIFY'
  | 'EXPERIMENT_DECISION';

export interface QuantumEvent {
  readonly id: number;
  readonly roundIndex: number | null;
  readonly kind: QuantumEventKind;
  readonly summary: string;
  readonly bit?: Bit;
  readonly basis?: Basis;
  readonly state?: QuantumStateId;
  readonly pauliError?: PauliError;
  readonly qber?: number | null;
  readonly decision?: 'accepted' | 'aborted' | 'insufficient_data';
}

export interface SiftingResult {
  readonly totalRounds: number;
  readonly siftedRounds: readonly PhotonRoundRecord[];
  readonly discardedCount: number;
  readonly aliceBits: readonly Bit[];
  readonly bobBits: readonly Bit[];
  readonly basisAgreementRate: number;
  /** Explicit modeling note: physical plugboard visualizes this assumption only. */
  readonly authenticatedClassicalChannelAssumed: true;
}

export type EstimationStatus = 'accepted' | 'aborted' | 'insufficient_data';

export interface ParameterEstimationResult {
  readonly status: EstimationStatus;
  readonly totalSifted: number;
  readonly sampleIndicesInSifted: readonly number[];
  readonly sampleRoundIndices: readonly number[];
  readonly sampleSize: number;
  readonly mismatches: number;
  /** Fraction in [0, 1], or null when insufficient data */
  readonly qber: number | null;
  readonly abortThreshold: number;
  readonly remainingAliceBits: readonly Bit[];
  readonly remainingBobBits: readonly Bit[];
  readonly note: string;
}

export type PrivacyAmplificationStatus =
  | 'extracted'
  | 'aborted_qber'
  | 'insufficient_data'
  | 'insufficient_entropy';

export interface PrivacyAmplificationResult {
  readonly status: PrivacyAmplificationStatus;
  readonly inputBitCount: number;
  readonly qber: number | null;
  readonly binaryEntropy: number | null;
  /** Educational asymptotic secret-key fraction r = max(0, 1 - 2 h2(QBER)) */
  readonly secretFraction: number;
  readonly estimatedSecretBits: number;
  readonly extractedBits: readonly Bit[];
  readonly extractedHexPreview: string;
  readonly toeplitzSeedLength: number;
  /** Strictly requires >= 320 estimated secret bits (256-bit key + 64-bit reserve) */
  readonly aes256Eligible: boolean;
  readonly keyBytes: Uint8Array | null;
  readonly methodNote: string;
}

export interface Bb84Config {
  readonly roundCount: number;
  readonly eveEnabled: boolean;
  readonly channelNoise: ChannelNoiseLevel;
  readonly sampleRatio?: number;
  readonly abortThreshold?: number;
  readonly forcedAliceBit?: Bit;
  readonly forcedAliceBasis?: Basis;
  readonly forcedBobBasis?: Basis;
  readonly forcedEveBasis?: Basis;
}

export interface Bb84ExperimentResult {
  readonly config: Bb84Config;
  readonly rounds: readonly PhotonRoundRecord[];
  readonly sifting: SiftingResult;
  readonly estimation: ParameterEstimationResult;
  readonly privacy: PrivacyAmplificationResult;
  readonly events: readonly QuantumEvent[];
  readonly expectedNoiseQberWithoutEve: number;
}

export interface QkdAesDemoResult {
  readonly eligible: boolean;
  readonly reason: string;
  readonly ivHex: string | null;
  readonly ciphertextHex: string | null;
  readonly authTagHex: string | null;
  readonly decryptedPlaintext: string | null;
  readonly verified: boolean;
  readonly educationalDisclaimer: string;
}
