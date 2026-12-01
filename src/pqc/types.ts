export type InfinityExperienceId = 'math_lab' | 'ml_kem' | 'ml_dsa';
export type InfinityScenarioId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type MlKemParamId = 'ML-KEM-512' | 'ML-KEM-768' | 'ML-KEM-1024';
export type MlDsaParamId = 'ML-DSA-44' | 'ML-DSA-65' | 'ML-DSA-87';

export type KemOperationId = 'keygen' | 'encapsulate' | 'decapsulate';
export type DsaOperationId = 'keygen' | 'sign' | 'verify';
export type MathOperationId = 'select' | 'transform' | 'calculate';
export type InfinityOperationId = KemOperationId | DsaOperationId | MathOperationId;

export type MathLessonId = 'lattice' | 'toy_lwe' | 'polynomials';

export type TamperTarget =
  | 'message'
  | 'signature'
  | 'kem_ciphertext'
  | 'aes_ciphertext'
  | 'signed_envelope';

export type WorkflowStageId =
  | 'idle'
  | 'kem_keygen'
  | 'kem_encapsulate'
  | 'kem_decapsulate'
  | 'aes_encrypt'
  | 'dsa_sign'
  | 'verify_and_open'
  | 'complete'
  | 'rejected';

export type NoiseDetentLevel = 0 | 1 | 2 | 3;

export interface KemPublicMetadata {
  readonly sessionId: string;
  readonly paramId: MlKemParamId;
  readonly hasKeypair: boolean;
  readonly publicKeyBytesLen: number;
  readonly secretKeyBytesLen: number;
  readonly publicKeyFingerprint: string | null;
  readonly hasCiphertext: boolean;
  readonly ciphertextBytesLen: number;
  readonly ciphertextFingerprint: string | null;
  readonly senderSharedFingerprint: string | null;
  readonly recipientSharedFingerprint: string | null;
  readonly secretsMatch: boolean | null;
  readonly decapsulationRejectedImplicitly: boolean;
  readonly lastKeygenMs: number | null;
  readonly lastEncapsulateMs: number | null;
  readonly lastDecapsulateMs: number | null;
  readonly error: string | null;
}

export interface DsaPublicMetadata {
  readonly sessionId: string;
  readonly paramId: MlDsaParamId;
  readonly hasKeypair: boolean;
  readonly publicKeyBytesLen: number;
  readonly secretKeyBytesLen: number;
  readonly publicKeyFingerprint: string | null;
  readonly hasSignature: boolean;
  readonly signatureBytesLen: number;
  readonly signatureFingerprint: string | null;
  readonly verified: boolean | null;
  readonly lastKeygenMs: number | null;
  readonly lastSignMs: number | null;
  readonly lastVerifyMs: number | null;
  readonly error: string | null;
}

export interface EnvelopePublicSummary {
  readonly protocolVersion: number;
  readonly kemParamId: MlKemParamId;
  readonly dsaParamId: MlDsaParamId;
  readonly kemCiphertextBytesLen: number;
  readonly kemCiphertextFingerprint: string;
  readonly aesCiphertextBytesLen: number;
  readonly aesCiphertextPreviewBytes: readonly number[];
  readonly authTagBytesLen: number;
  readonly ivHex: string;
  readonly saltHex: string;
  readonly senderSigningKeyFingerprint: string;
  readonly recipientKemKeyFingerprint: string;
  readonly totalEnvelopeBytes: number;
  readonly envelopeFingerprint: string;
  readonly aadDescription: string;
}

export interface MessageDemoResult {
  readonly stage: WorkflowStageId;
  readonly kem: KemPublicMetadata;
  readonly dsa: DsaPublicMetadata;
  readonly envelope: EnvelopePublicSummary | null;
  readonly signatureValid: boolean | null;
  readonly gcmAuthenticated: boolean | null;
  readonly secretAgreed: boolean | null;
  readonly recoveredMessage: string | null;
  readonly tampered: boolean;
  readonly tamperTarget: TamperTarget | null;
  readonly failureLayer: 'none' | 'signature' | 'kem' | 'aes_gcm' | 'envelope';
  readonly failureReason: string | null;
}

export type InfinityEventType =
  | 'PQC_KEYGEN_COMPLETED'
  | 'PQC_PUBLIC_KEY_AVAILABLE'
  | 'PQC_ENCAPSULATION_COMPLETED'
  | 'PQC_KEM_CIPHERTEXT_TRANSFER'
  | 'PQC_DECAPSULATION_COMPLETED'
  | 'PQC_SECRET_AGREEMENT'
  | 'PQC_AES_ENCRYPTED'
  | 'PQC_SIGNATURE_CREATED'
  | 'PQC_SIGNATURE_VERIFIED'
  | 'PQC_AUTHENTICATION_FAILED'
  | 'PQC_MESSAGE_RECOVERED'
  | 'PLAYGROUND_BASIS_CHANGED'
  | 'PLAYGROUND_QUERY_MOVED'
  | 'PLAYGROUND_NOISE_APPLIED'
  | 'PLAYGROUND_POLYNOMIAL_RESULT'
  | 'PLAYGROUND_ROUTE_CHANGED';

export interface InfinityEvent {
  readonly id: number;
  readonly type: InfinityEventType;
  readonly timestampMs: number;
  readonly label: string;
  readonly detail: string;
  readonly routeId?: string;
}

export type Vec3Tuple = readonly [number, number, number];
export type BasisPresetId = 'orthogonal' | 'skewed' | 'shear';

export interface BasisMatrix {
  readonly col0: Vec3Tuple;
  readonly col1: Vec3Tuple;
  readonly col2: Vec3Tuple;
  readonly det: number;
  readonly isUnimodular: boolean;
  readonly label: string;
}

export interface LatticeNodeData {
  readonly id: string;
  readonly mathCoords: Vec3Tuple;
  readonly initialGltfPos: Vec3Tuple;
}

export interface LatticeEdgeData {
  readonly id: string;
  readonly axis: 'X' | 'Y' | 'Z';
  readonly fromNode: string;
  readonly toNode: string;
}

export interface LatticePointSnapshot {
  readonly nodeId: string;
  readonly mathCoords: Vec3Tuple;
  readonly worldMathPos: Vec3Tuple;
  readonly gltfPos: Vec3Tuple;
  readonly distanceToQuery: number;
}

export type PatchRole =
  | 'operand_a'
  | 'operand_b'
  | 'noise_source'
  | 'poly_engine'
  | 'matrix_reg'
  | 'lattice_bus'
  | 'math_monitor'
  | 'matrix_cells'
  | 'telemetry_trace';

export interface PatchRoute {
  readonly id: string;
  readonly fromSocket: string;
  readonly toSocket: string;
  readonly fromRole: PatchRole;
  readonly toRole: PatchRole;
  readonly description: string;
  readonly valid: boolean;
}
