# Design Document — ENIGMA ∞ (Generation III, `enigma_infinity`)

## Overview

ENIGMA ∞ separates seven concerns:

1. **Real cryptography:** `src/pqc/` (ML-KEM, ML-DSA, HKDF, AES-GCM, envelope, message demo).
2. **Educational mathematics:** `src/pqc/playground/`.
3. **Experiment state:** `useEnigmaInfinityStore`.
4. **Physical interaction:** `InfinityRig`, `InfinityPatchbay`, `LatticePlayground`.
5. **Event-driven animation:** `InfinityDataFlow`, `InfinityPolynomialEngine`, `InfinityIndicators`.
6. **Live displays:** `InfinityDisplays`.
7. **Education:** `InfinityExperimentPanel`, `InfinityInspector`, `InfinityGuides`.

Domain modules have no React or Three dependencies. Cryptographic results never depend on rendering, frame rate, camera, or model availability. Deeper detail lives in `docs/architecture/ENIGMA_INFINITY_Architecture.md` and `docs/architecture/ENIGMA_INFINITY_Cryptography_Specification.md`. This document is the Kiro-side summary that the tasks reference.

Requirements: #[[file:.kiro/specs/enigma-infinity/requirements.md]].

---

## 1. Architecture

```mermaid
flowchart TB
  subgraph PQC["src/pqc (real crypto, pure)"]
    ALG[algorithms.ts<br/>ML_KEM_SPECS, ML_DSA_SPECS, refs, limitations]
    RND[random.ts<br/>getSecureRandomBytes, fingerprint, constantTimeEqual, zeroize]
    KEM[kem.ts<br/>session vault, keygen/encaps/decaps, tamper test]
    DSA[signatures.ts<br/>session vault, keygen/sign/verify]
    ENV[envelope.ts<br/>AAD, binary codec, HKDF, seal/open, live letter]
    DEMO[messageDemo.ts<br/>4-stage demo, tamper-on-copy, restore]
    EVT[events.ts]
  end
  subgraph PG["src/pqc/playground (toy, pure)"]
    LAT[lattice.ts] --- VEC[vectors.ts] --- MOD[modularArithmetic.ts]
    POLY[polynomials.ts] --- LWE[toyLwe.ts] --- PATCH[patchRouting.ts]
  end
  NOBLE[[@noble/post-quantum 0.7.1]]
  WC[[crypto.subtle]]
  STORE[(useEnigmaInfinityStore<br/>public metadata + opaque IDs)]
  subgraph SCENE["src/scene"]
    RIG[InfinityRig.tsx]
    LP[LatticePlayground.tsx]
    PB[InfinityPatchbay.tsx]
    PE[InfinityPolynomialEngine.tsx]
    DF[InfinityDataFlow.tsx]
    IND[InfinityIndicators.tsx]
    DSP[InfinityDisplays.tsx]
    IMC[infinityMeshContract.ts]
  end
  KEM & DSA --> NOBLE
  ENV --> WC
  DEMO --> KEM & DSA & ENV
  STORE --> DEMO & KEM & DSA & EVT
  STORE --> PG
  RIG --> IMC & LP & PB & PE & DF & IND & DSP
  SCENE -->|selectors / actions| STORE
```

Import rule: the playground never imports `kem`, `signatures`, `envelope`, or `messageDemo`, and those never import the playground. The playground uses only `../types` and `../random` (`createDeterministicToyPrng`).

---

## 2. Cryptography

### 2.1 Session vaults

`kem.ts`, `signatures.ts`, and `messageDemo.ts` keep `Map<sessionId, entry>` at module scope. Entries hold secret keys and shared secrets. Callers receive only `sessionId` + Public_Metadata. `release*Session` / `releaseAll*Sessions` / `releaseDemoBundle` wipe entries with `zeroize`. The store calls these on reset and on parameter changes.

### 2.2 ML-KEM (FIPS 203)

```text
generateKemKeypair(paramId)        → recipient (ek, dk) in vault; metadata: sizes, pk fingerprint, keygen ms
encapsulateForSession(sessionId)   → (ct, ss_sender) ; metadata: ct size + fingerprint
decapsulateForSession(sessionId)   → ss_recipient = decaps(ct, dk) ; secretsMatch = constantTimeEqual(ss_s, ss_r)
testKemCiphertextTamper(...)       → flips a copy of ct, real decaps → implicit rejection → mismatch
```

Malformed lengths throw a distinct error (tested). `decapsulationRejectedImplicitly` records the implicit-rejection case.

### 2.3 ML-DSA (FIPS 204)

`generateDsaKeypair` → `signWithSession(message bytes)` → `verifyWithSession` calls `dsa.verify(signature, message, publicKey)`. The trusted verification key is the one generated in-session. The envelope cannot replace it.

### 2.4 Envelope & HKDF

```text
AAD = "ENIGMAINF1" | u8 version(1) | u8 kemCode | u8 dsaCode
      | u32 len‖hkdfSalt | u32 len‖iv | u32 len‖recipientKemFp | u32 len‖senderDsaFp
key = HKDF-SHA-256(ikm = 32-B shared secret, salt = 32 B random,
                   info = "ENIGMA-INFINITY-V1-AES256GCM") → AES-GCM-256, non-extractable
seal: iv = 12 B random, AES-256-GCM(plaintext UTF-8, AAD) → ciphertext + 16-B tag; zeroize plaintext bytes
unsigned envelope bytes = canonical length-prefixed encoding (encodeUnsignedEnvelopeBytes)
signed envelope = unsigned ‖ ML-DSA signature over the unsigned bytes
```

`decodeUnsignedEnvelopeBytes` / `decodeSignedEnvelopeBytes` bounds-check every read and throw `Truncated binary envelope …`.

### 2.5 Four-stage demo (`runCompletePqcMessageDemo`)

| Stage (`WorkflowStageId`) | Action | Event |
| --- | --- | --- |
| `kem_keygen` | recipient keypair | `PQC_KEYGEN_COMPLETED`, `PQC_PUBLIC_KEY_AVAILABLE` |
| `kem_encapsulate` | sender encaps | `PQC_ENCAPSULATION_COMPLETED`, `PQC_KEM_CIPHERTEXT_TRANSFER` |
| `kem_decapsulate` | recipient decaps + agreement | `PQC_DECAPSULATION_COMPLETED`, `PQC_SECRET_AGREEMENT` |
| `aes_encrypt` | sender HKDF + seal | `PQC_AES_ENCRYPTED` |
| `dsa_sign` | sign unsigned envelope | `PQC_SIGNATURE_CREATED` |
| `verify_and_open` | verify → decaps → HKDF → open | `PQC_SIGNATURE_VERIFIED` / `PQC_AUTHENTICATION_FAILED`, `PQC_MESSAGE_RECOVERED` |
| `complete` / `rejected` | final | — |

`MessageDemoResult` reports `signatureValid`, `gcmAuthenticated`, `secretAgreed`, `recoveredMessage` (decrypted only), `tampered`, `tamperTarget`, `failureLayer`, and `failureReason`.

### 2.6 Tamper-on-copy

`evaluateTamperOnDemoCopy(demoId, target)` reconstructs a copy of the original artifacts and mutates one field:

| Target | Expected first failure |
| --- | --- |
| `message` | ML-DSA verify → `failureLayer: 'signature'` |
| `signature` | ML-DSA verify → `'signature'` |
| `signed_envelope` | ML-DSA verify → `'signature'` |
| `kem_ciphertext` | standalone: real decaps → implicit rejection → secret mismatch → `'kem'` (downstream AES-GCM rejects) |
| `aes_ciphertext` | standalone: AES-GCM tag → `'aes_gcm'` |

The `'envelope'` layer value is reserved for parse and truncation errors.

`restoreUntamperedDemoResult` returns the verified original.

### 2.7 Live Cipher Stream

With an agreed session, `encryptLetterInKemSession` encrypts each typed letter with AES-256-GCM using a counter-derived unique IV. The lamp and telemetry show only ciphertext-derived characters (`liveCipherStream`), never key or keystream bytes.

---

## 3. Mathematics Playground

| Module | Key exports | Notes |
| --- | --- | --- |
| `lattice.ts` | `LATTICE_GRID_DIMS = [5,5,3]`, `LATTICE_ORIGIN_GLTF`, `LATTICE_STEP_M`, `mathToGltfPos`, `CANONICAL_LATTICE_NODES` (75), `CANONICAL_LATTICE_EDGES` (170), `buildBasisMatrix`, `matrixDet3`, `transformMathPoint`, `evaluateLatticeGrid` | `p = Bn`; exhaustive nearest search with deterministic tie-break |
| `vectors.ts` | `REST_QUERY_POINT_MATH`, `NOISE_MAGNITUDES`, `NOISE_LABELS`, `clampQueryPointMath`, `applyNoisePerturbation` | detents 0..3 = OFF/LOW/MED/HIGH |
| `modularArithmetic.ts` | `modPositive`, `addMod`, `mulMod`, `matVecMulExact`, `matVecMulMod` | |
| `polynomials.ts` | `TOY_RING_DEGREE = 4`, `addPolynomialsMod`, `multiplyPolynomialsNegacyclic` (stages ENCODE/TRANSFORM/COMBINE/REDUCE) | `x⁴ ≡ −1` |
| `toyLwe.ts` | `solveToyLwe`, `TOY_LWE_DISCLAIMER` | seeded toy PRNG only |
| `patchRouting.ts` | `PATCH_MAX_CABLES = 3`, `PATCH_SOCKET_TABLE`, `validatePatchRoute`, `DEFAULT_PATCH_ROUTES` (A→J, D→M, G→P), `GUIDED_PATCH_PRESETS` | sources A–I, processors J–R, sinks S–Z |

Store defaults: `polyF = [3,5,2,7]`, `polyG = [2,1,6,4]`, `q = 17`, op `multiply`, `lweSeed = 2026`, selected node `X02_Y02_Z01`. `computeFullPlaygroundState` recomputes every derived value from inputs in one pass.

---

## 4. Scene Integration

### 4.1 Motion constants (`InfinityRig.tsx`)

| Constant | Value | Use |
| --- | --- | --- |
| `MODERN_KEY_TRAVEL_M` | 0.004 | Cherry MX keys |
| `BTN_DEPRESS_M` | 0.002 | deck buttons |
| `HOVER_DIP_M` | 0.0012 | key hover |
| `CAPSULE_EJECT_Y_M` | 0.024 | capsule travel |
| `STAMP_STROKE_M` | 0.018 | signature stamp |
| `DETENT_RAD` | 2π/12 | CNC rotor detents (local X) |
| `NOISE_DIAL_DELTA_Z` | per-detent | noise dial about local Z |

### 4.2 Lattice rendering

`LatticePlayground` keeps node identity by `NODE_INDEX_BY_ID`. Node colors: base `#BB86FC`, selected `#FFC857`, nearest `#F4EFE5`. Basis rest directions: X `(1,0,0)`, Y `(0,0,−1)` (verified inward), Z `(0,1,0)`. On a basis change it hides `INF_LATTICE_EDGES_X/Y/Z` and fills one reusable `lineSegments` buffer (`raycast={() => null}`) from `CANONICAL_LATTICE_EDGES`. Dragging `INF_QUERY_POINT` calls `setOrbitControlsEnabled(false)` and restores it on release, cancel, or loss.

### 4.3 Patchbay

`InfinityPatchbay` hides `INF_BAKED_PATCH_MESHES` on mount and restores them on unmount. It places a flush runtime plane `INF_PATCHBAY_HITBOX` and resolves the nearest socket (Voronoi) in patchbay-local XZ. It draws arched tube cables (r = 1.8 mm, colors `#A16BF5`, `#FFC857`, `#D9C2FF`) with a preview cable and hover ring. A 2D companion matrix in the HUD mirrors the sockets.

### 4.4 Displays

`InfinityDisplays` exports `OP_DISPLAY_*` 384×512, `OUT_DISPLAY_*` 384×256, `MAT_DISPLAY_*` 512×256, `FRONT_DISPLAY_*` 768×192. Each binding captures `*OrigTex`, draws it as the background (or `drawFallbackBg`), clears only manifest rectangles, writes values (palette `#120D1E`, `#26183F`, `#BB86FC`, `#F4EFE5`, `#D9C2FF`, amber, red), copies texture transforms, and assigns `map` + `emissiveMap`.

### 4.5 Indicators & data flow

`InfinityIndicators` drives lamps (single violet), stage LEDs, station LEDs, `INF_SECRET_MATCH_LED` (only after agreement), capsule LED, signature LEDs, tamper LED, noise core, and matrix cells. Colors are violet tiers plus blue/cyan/indigo PQC accents, amber, and red. The post-decrypt lamp sweep runs once and then settles. `InfinityDataFlow` moves a packet and halo between anchors (pk `#D9C2FF`, ct `#7038D4`, local `#BB86FC`, noise `#FFC857`), reading world positions live.

---

## 5. Store Contract (abridged)

| Group | Fields / actions |
| --- | --- |
| Selectors | `experience`, `scenario`, `mathLesson`, `kemParamId` (768), `dsaParamId` (65), `operation`, `rotorDetents`; `setExperience`, `setScenario`, `setMathLesson`, `setKemParamId`, `setDsaParamId`, `setOperation`, `stepRotorSelector` |
| Keyboard | `messageText`, `pressedKey`, `activeLamp`, `pressedButton`, `liveCipherMode`, `livePlainStream`, `liveCipherStream`, `liveCipherCounter`; `pressPhysicalKey`, `backspaceMessage`, `triggerButtonPress`, `setLiveCipherMode` |
| Math Lab | basis, query, perturbation, noise, selection, snapshots, nearest, polynomial, Toy LWE, patch routes; `selectLatticeNode`, `highlightBasisAxis`, `setBasisPreset`, `setQueryPoint`, `setNoiseLevel`, `cycleNoiseLevel`, `setPolyOperands`, `stepPolynomialStage`, `regenerateToyLwe`, `clickPatchSocket`, `applyGuidedPatchPreset`, `resetPatchRoutes`, `cancelPendingPatch` |
| Crypto (public only) | `standaloneKemMeta`, `standaloneDsaMeta`, `demoId`, `demoResult`, `workflowStage`, `keyCapsuleInserted`, `keyCapsuleLatched`, `stampPulseCount`; `runKem*`, `runDsa*`, `runCompleteMessageDemo` |
| Tamper | `tamperEnabled`, `tamperTarget`; `setTamperTarget`, `toggleTamperSwitch` |
| Playback | `isPlaying`, `isPaused`, `playbackCursor`, `playbackSteps`, `playbackPhase`, `playbackSpeed` (0.5 / 1), `isRunningCrypto`, `runToken`, `events`, `activePulseRouteId`; `pausePlayback`, `resumePlayback`, `stepPlayback`, `replayPlayback`, `advancePlayback`, `resetAll` |
| UX | `activeConcept`, `isInspectorOpen`, `reducedMotion` |

Changing a parameter set releases the related vault sessions and invalidates `demoResult`.

---

## 6. Staging & Cameras

`ENIGMA_INFINITY_X = 0.67`. No extra vertical offset: the GLB already rests at its desk height. The eleven presets are composed relative to the active machine X with HUD-clear targets. `familyOverview` shows all four machines.

## 7. Testing Strategy

| Suite | Tests |
| --- | --- |
| `pqc/pqc.test.ts` | 17: sizes, refs, limitations; KATs on fixed seeds; malformed ML-KEM length; HKDF + seal/open + tampered AAD + truncated envelopes; complete demo for `HELLO` and Unicode with no secret bytes in public results; live-letter encryption; per-parameter-set coverage |
| `pqc/playground.test.ts` | 7: lattice 75/170 + axis mapping; `p = Bn`, determinants, nearest; noise detents; modular + mat-vec; negacyclic; Toy LWE; patch validation + 3-cable limit |
| `store/useEnigmaInfinityStore.test.ts` | 5: scenarios A–G; Math Lab updates; complete demo + playback + tamper-on-copy restore; invalidation on parameter switch; live keystroke encryption |
| `scene/infinityMeshContract.test.ts` | 3: GLB SHA-256 + 254 nodes from parsed JSON; classification via hierarchy; four displays drawn without secrets |
