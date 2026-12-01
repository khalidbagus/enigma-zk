# ENIGMA Q — Phase II Engineering Acceptance Report

## 1. Executive Summary

**ENIGMA Q** (Generation 2: BB84 Quantum Key Distribution) has been integrated end-to-end into the existing Enigma React + Three.js + Web Crypto application alongside **ENIGMA ZK** (Classic rotor cipher) and **ENIGMA II** (AES-256-GCM cipher).

All core simulation logic resides in an isolated, framework-independent pure TypeScript engine (`src/quantum/`), paired with an independent Zustand store (`src/store/useQuantumStore.ts`), an optional educational QKD → AES-256-GCM bridge (`src/crypto/qkdBridge.ts`), interactive WebGL scene modules (`src/scene/`), and HUD panels (`src/components/`).

---

## 2. Protected Boundaries & Asset Integrity

| Path | Policy | Verification |
|---|---|---|
| `.kiro/` | Strictly READ-ONLY | Unmodified |
| `public/models/enigma_machine.glb` | Immutable | Unmodified |
| `enigma_ii_phase1_r2/` | Immutable | Unmodified |
| `enigma_q_phase1/` | Approved & Immutable | Unmodified |
| `public/models/enigma_q.glb` | Byte-for-byte copy of `enigma_q_phase1/ENIGMA_Q_Static.glb` | Verified identical SHA-256: `CFD7CE2B5869D77757775EF64DBBA8D46CF7E8300822F1AB0B4C82A9B75DCFEC` |

Existing Classic ZK (`src/enigma/engine.ts`, `src/crypto/zk.ts`, `EnigmaRig.tsx`) and ENIGMA II (`src/crypto/aesGcm.ts`, `src/store/useEnigmaIIStore.ts`, `EnigmaIIRig.tsx`, `EnigmaIIPanel.tsx`) implementations were preserved intact.

---

## 3. Architecture & File Inventory

### A. Pure BB84 Quantum Simulation Engine (`src/quantum/`)
- `src/quantum/types.ts` — Strongly typed protocol records (`Bit`, `Basis`, `QuantumStateId`, `BlochVector`, `ChannelNoiseLevel`, `PauliError`, `PhotonRoundRecord`, `QuantumEvent`, `SiftingResult`, `ParameterEstimationResult`, `PrivacyAmplificationResult`, `Bb84Config`, `Bb84ExperimentResult`, `QkdAesDemoResult`, `ScenarioId`).
- `src/quantum/random.ts` — `createCryptoRandomSource()` backed by `crypto.getRandomValues()` with unbiased rejection sampling (`sampleUnbiasedInt`), plus deterministic `createSeededRandomSource()` (Mulberry32) strictly for automated testing. Zero `Math.random()` usage in production.
- `src/quantum/states.ts` — Canonical BB84 polarization states `H (+Z)`, `V (-Z)`, `D (+X)`, `A (-X)`, encoding/decoding helpers, and the rigid right-handed coordinate map `mathBlochToModelLocal(v) = { x: v.x, y: v.z, z: -v.y }`.
- `src/quantum/measurement.ts` — Born-rule measurement probability $P(+) = (1 + \mathbf{r} \cdot \mathbf{n}) / 2$ and projective collapse (`measureState`).
- `src/quantum/channel.ts` — Symmetric Pauli depolarizing channel ($p \in \{0, 0.05, 0.15, 0.25\}$ selecting $X/Y/Z$ uniformly, giving expected BB84 eigenstate QBER $2p/3$ without Eve).
- `src/quantum/eavesdropping.ts` — Intercept-resend eavesdropper (`performEveInterceptResend`, `createBypassEveRecord`).
- `src/quantum/sifting.ts` — Basis reconciliation (`siftRounds`), marking `authenticatedClassicalChannelAssumed: true`.
- `src/quantum/parameterEstimation.ts` — Public random QBER sample selection (25–35%, minimum `4` sifted bits; returns `'insufficient_data'` with `qber: null` below 4 sifted bits), strict exclusion of revealed sample bits from remaining secret bits, and `11%` abort threshold (`DEFAULT_ABORT_THRESHOLD = 0.11`).
- `src/quantum/privacyAmplification.ts` — Binary entropy $h_2(q)$, asymptotic secret fraction $\max(0, 1 - 2 h_2(q))$, 2-universal GF(2) Toeplitz matrix hashing (`toeplitzUniversalHash`), and strict `MIN_AES256_SECRET_BITS = 320` gate before generating `keyBytes`.
- `src/quantum/bb84.ts` — Round execution (`runSinglePhotonRound`), protocol evaluation (`evaluateRoundsProtocol`), and full experiment orchestration (`runBb84Experiment`).

### B. Educational QKD → AES-256-GCM Bridge (`src/crypto/`)
- `src/crypto/qkdBridge.ts` — `canUseQkdForAes256`, `runQkdAesDemo`, and `verifyQkdAesTamperRejection` using Web Crypto `AES-GCM` with fresh 96-bit random IVs and strict rejection unless `estimatedSecretBits >= 320` and QBER `< 11%`.

### C. State, Audio & 3D Scene Integration (`src/store/`, `src/audio/`, `src/scene/`)
- `src/audio/foley.ts` — Additive procedural Web Audio synthesizer methods (`playPhotonEmit`, `playPhotonTransit`, `playDetectorClick`, `playEveAlert`, `playSiftConfirm`, `playKeyEstablished`, `playSecurityAbort`).
- `src/store/useEnigmaStore.ts` — Extended `MachineId` (`'classic' | 'enigma_ii' | 'enigma_q'`) and `CameraPreset` (`familyOverview`, `qHero`, `qGantry`, `qBloch`, `qControls`, `qInstruments`, `qTopDown`).
- `src/store/useQuantumStore.ts` — Independent Zustand 5 store supporting Scenarios `A–F` (Scenario `F` defaults to `2,048` photons), `run`/`pause`/`resume`/`step`/`reset`, `advancePlayback`, manual photon controls, rotor/button/plugboard interactions, and `runToken` stale-async cancellation guard.
- `src/scene/quantumMeshContract.ts` — Exact 160-node contract (`83` baseline + `77` `Q_*` nodes), exact-name classification (`classifyQuantumNodeName`), ancestor traversal (`resolveQuantumTarget`), and contract validator.
- `src/scene/QuantumDisplays.tsx` — Live offscreen 2D canvases and matched `CanvasTexture`s (`flipY`/UV preservation) updating `Q_EXPERIMENT_DISPLAY` (`384×512`) and `Q_QBER_DISPLAY` (`256×160`) while preserving static border/label artwork.
- `src/scene/BlochSphere.tsx` — Quaternion slerp of `Q_BLOCH_VECTOR` (`H/V/D/A`) and marker emissive pulsing.
- `src/scene/PhotonAnimation.tsx` — Single-photon pulse traveling dynamically between live world-space anchors (`Q_ANCHOR_PHOTON_EMIT`, `Q_ANCHOR_EVE_MEASURE`/`Q_ANCHOR_EVE_RESEND`, `Q_ANCHOR_BOB_MEASURE`, `Q_ANCHOR_DETECTOR_0/1`).
- `src/scene/QuantumIndicators.tsx` — Cloned emissive indicators for `Q_KEY_BIT_01..16`, `Q_SIFT_*_LED`, `Q_BOB_DETECTOR_0/1_LED`, `Q_EVE_WARNING_LED`, `Q_EVE_SWITCH_LED`, `Q_QRNG_CORE`, `Q_MODE_TICK_0..3`, optical beams, and `Lamp_A..Z`.
- `src/scene/QuantumRig.tsx` — StrictMode-safe `useEffect`-managed material cloning with cleanup restoration, GLB load + contract validation, mechanical animations (Eve carriage slide along glTF `Z`, Eve switch `X` toggle, Noise dial `Y` rotation, Alice/Bob/Eve basis selectors, rotors, buttons, keys), and pointer interaction handlers.
- `src/scene/EnigmaScene.tsx` & `src/App.tsx` — 3-machine staging (`CLASSIC_X = -0.44`, `ENIGMA_II_X = -0.04`, `ENIGMA_Q_X = 0.40`), camera preset handling, and global keyboard routing isolated by `activeMachine`.

### D. HUD & Educational UI (`src/components/`)
- `src/components/QuantumExperimentPanel.tsx` — Guided scenarios `A–F`, Auto/Manual toggle, Run/Pause/Step/Reset, Eve & Pauli noise controls, Bloch state controls, and Optional QKD → AES-256-GCM Demo.
- `src/components/QuantumInspector.tsx` — Protocol telemetry (basis agreement, revealed sample & mismatches, QBER, $2p/3$ expectation, $h_2(q)$, secret fraction, estimated secret bits, Toeplitz preview, recent rounds, and classical authentication note).
- `src/components/QuantumGuides.tsx` — Contextual explainer covering 12 core concepts (`alice`, `bob`, `eve`, `bloch`, `qrng`, `channel`, `measurement`, `reconciliation`, `sifting`, `qber`, `privacy`, `classical`).
- `src/components/Hud.tsx` — Top-bar `ENIGMA Q` tab, ENIGMA Q camera preset bar, `Motion` & `Q Inspector` toggles, and bottom telemetry footer.

---

## 4. Verification Summary

### Automated Tests (`npm test` -> `vitest run`)
- **Result**: **9 test files passed, 40 tests passed (0 failed, 0 skipped)**:
  - `src/enigma/engine.test.ts` — 6 tests passed
  - `src/crypto/zk.test.ts` — 5 tests passed
  - `src/crypto/aesGcm.test.ts` — 4 tests passed
  - `src/scene/enigmaIIMeshContract.test.ts` — 3 tests passed
  - `src/quantum/bb84.test.ts` — 10 tests passed
  - `src/crypto/qkdBridge.test.ts` — 2 tests passed
  - `src/store/useQuantumStore.test.ts` — 4 tests passed
  - `src/scene/quantumMeshContract.test.ts` — 3 tests passed
  - `src/scene/quantumDisplays.test.ts` — 3 tests passed

### Production Build (`npm run build` -> `tsc -b && vite build`)
- **Result**: Exited `0` cleanly (`2,194` modules transformed; `dist/assets/index-D0TKrER_.js 1,689.04 kB`).

### Browser Visual Acceptance (`http://localhost:5173/`, `1440×900` Chromium)
- **Console / Network**: `0` console errors, `0` uncaught exceptions, `0` failed network requests across all passes (`enigma_machine.glb`, `enigma_ii.glb`, `enigma_q.glb` all returned HTTP `200`).
- **Issue Found & Resolved During Visual QA**:
  - Initially under React `<StrictMode>`, cloning materials inside `useMemo` left `QuantumDisplays` referencing orphaned materials while meshes kept static WebP textures. Refactoring material cloning/assignment into `useEffect` with cleanup material restoration resolved live updates completely, verified visually across Idle (`--.-%`, `STATUS: IDLE`), Scenario A (`0.0%` cyan, `STATUS: ACCEPTED`, `EVE: BYPASS`), and Scenario C (`33.3%` red past threshold tick, `STATUS: ABORTED`, `EVE: INTERCEPT`).
  - Adjusted `familyOverview`, `qControls`, and `qInstruments` camera presets and narrowed the right inspector rail (`max-w-xs`) so all 3 machines and the ENIGMA Q right-wing displays frame cleanly at `1440×900`.
- **Verified Behaviors**: Eve linear carriage slide + red warning LED, Bloch sphere `H/V/D/A` vector alignment, Scenario `F` (`2,048` photons -> `727` estimated secret bits -> `512` Toeplitz output bits) + AES-256-GCM round-trip verification, and Classic ZK / ENIGMA II non-regression.

---

## 5. Educational Scope & Limitations

- ENIGMA Q is an interactive **educational simulation** demonstrating BB84 quantum-state preparation, Born-rule measurement, sifting, QBER estimation, and privacy amplification.
- Client-side browser randomness comes from Web Crypto `crypto.getRandomValues()` rather than physical quantum hardware, and public classical reconciliation explicitly assumes an authenticated classical channel.
- Asymptotic secret-fraction estimation and the `320`-bit AES-256-GCM demo gate are instructional safeguards rather than a formal finite-key security proof or physical QKD deployment.
