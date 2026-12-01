# Design Document — ENIGMA Q (Generation II, `enigma_q`)

## Overview

ENIGMA Q is split into six layers. Only the top three know about React or Three.js.

1. **Pure BB84 engine** (`src/quantum/`): produces a complete, immutable `Bb84ExperimentResult` from a config and a `RandomSource`.
2. **QKD bridge** (`src/crypto/qkdBridge.ts`): gates and runs the AES-256-GCM demo.
3. **Store** (`useQuantumStore`): lifecycle, scenarios, playback cursor, hardware state, UX.
4. **Hardware rig** (`QuantumRig.tsx`): GLB, exact-name bindings, mechanical motion, materials.
5. **Animation and displays** (`PhotonAnimation`, `BlochSphere`, `QuantumIndicators`, `QuantumDisplays`): consume results and the playback cursor.
6. **Educational UI** (`QuantumExperimentPanel`, `QuantumInspector`, `QuantumGuides`, HUD bar).

The simulation always finishes before playback starts. Animation reads the result; it never computes it.

Requirements: #[[file:.kiro/specs/enigma-q/requirements.md]].

---

## 1. Architecture

```mermaid
flowchart TB
  subgraph ENGINE["src/quantum (pure)"]
    RND[random.ts<br/>crypto / seeded]
    ST[states.ts<br/>H V D A, Bloch, mathBlochToModelLocal]
    MEAS[measurement.ts<br/>Born rule, collapse]
    CH[channel.ts<br/>Pauli I/X/Y/Z]
    EVE[eavesdropping.ts]
    SIFT[sifting.ts]
    PE[parameterEstimation.ts<br/>sample 0.3, min 4, abort 0.11]
    PA[privacyAmplification.ts<br/>h2, Toeplitz, 320-bit gate]
    BB[bb84.ts<br/>runSinglePhotonRound, evaluateRoundsProtocol,<br/>runBb84Experiment, buildExperimentEvents]
  end
  BR[crypto/qkdBridge.ts]
  STORE[(useQuantumStore)]
  subgraph SCENE["src/scene"]
    RIG[QuantumRig.tsx]
    PH[PhotonAnimation.tsx]
    BL[BlochSphere.tsx]
    IND[QuantumIndicators.tsx]
    DSP[QuantumDisplays.tsx]
    QMC[quantumMeshContract.ts]
    CAB[PlugboardCables.tsx]
  end
  subgraph UI["src/components"]
    PANEL[QuantumExperimentPanel]
    INSP[QuantumInspector]
    GUIDE[QuantumGuides]
  end
  BB --> RND & ST & MEAS & CH & EVE & SIFT & PE & PA
  STORE --> BB
  STORE --> BR --> WC[[crypto.subtle]]
  RIG --> QMC
  RIG --> PH & BL & IND & DSP & CAB
  RIG & PH & BL & IND & DSP -->|selectors| STORE
  PANEL & INSP & GUIDE --> STORE
```

---

## 2. BB84 Engine

### 2.1 Data path per round (`runSinglePhotonRound`)

```text
Alice: bit ← rng, basis ← rng → state = encodeState(bit, basis) → Bloch r
Channel (Eve OFF): r' = applyPauliNoise(r, p, rng)
Channel (Eve ON):  Eve basis ← rng | manual → measureState(r, eveBasis) collapses
                   → Eve re-prepares the eigenstate → applyPauliNoise(…)
Bob: basis ← rng | manual → measureState(r', bobBasis) → outcome bit, detector 0/1
Record: PhotonRoundRecord { alice, eve?, noise op, bob, basesMatch, error }
```

- Born rule: `bornProbabilityPlus(r, basis) = (1 + r · n) / 2`; `measureState` samples with the injected rng and returns the collapsed eigenstate.
- Pauli channel: with probability `p` choose X/Y/Z uniformly. For Z/X eigenstates, X or Y flips a Z-basis state and Z or Y flips an X-basis state, so the expected flip rate is `2p/3` (`expectedPauliBb84Qber`).
- Intercept-resend: a wrong Eve basis (½) gives a random resend, so Bob sees an error ½ of the time on matching bases. The expected sifted QBER is ¼ (25%).

### 2.2 Protocol evaluation (`evaluateRoundsProtocol`)

1. `siftRounds`: keep `aliceBasis === bobBasis`.
2. `estimateParameters`: the ratio is clamped to `[0.25, 0.35]`, and a Fisher-Yates partial shuffle (rejection-sampled `nextInt`) selects `max(4, min(n, round(n · ratio)))` sifted indices. QBER = mismatches ÷ sample size. Sampled rounds are excluded from `remainingKeyBits`. Fewer than 4 sifted bits gives `insufficient_data` and `qber: null`. QBER ≥ 0.11 gives `aborted`.
3. `runPrivacyAmplification`: on the remaining bits, compute `r = max(0, 1 − 2h₂(q))`, `estimatedSecretBits = floor(r · n)`, then Toeplitz-hash with `n + m − 1` CSPRNG seed bits to `m ≤ estimatedSecretBits`. When `estimatedSecretBits ≥ 320`, extract the 256-bit `keyBytes` and set `aes256Eligible`. Otherwise status is `aborted_qber`, `insufficient_data`, or `insufficient_entropy`, and no key is produced.

### 2.3 Randomness

`createCryptoRandomSource()` draws from `crypto.getRandomValues` with rejection sampling for bounded integers. `createSeededRandomSource(seed = 20261130)` is Mulberry32 and is used only by tests (via `rngOverride` parameters on store actions).

### 2.4 Events

`buildExperimentEvents` turns rounds and the protocol result into an ordered `QuantumEvent[]` (emit, transit, Eve measure/resend, Bob measure, detector, sift, estimate, PA, accept/abort). The event log is immutable and drives playback.

---

## 3. QKD Bridge

```text
canUseQkdForAes256(privacy) → { eligible, reason }
  aborted_qber        → "BB84 experiment aborted (QBER >= 11%) …"
  insufficient_data   → "Insufficient sifted data …"
  bits < 320 or key ≠ 32 B → "Insufficient estimated secret material (x/320 …)"
runQkdAesDemo(privacy, plaintext, aad = 'ENIGMA-Q-BB84-DEMO')
  importKey(raw keyBytes, AES-GCM 256, extractable=false, [encrypt, decrypt])
  iv ← getRandomValues(12) → encrypt → decrypt → { ivHex, ciphertextHex, authTagHex, decryptedPlaintext, verified, educationalDisclaimer }
verifyQkdAesTamperRejection(...) → flips a ciphertext copy, expects rejection
```

The bridge has its own local IV/tag constants and does not touch `aesGcm.ts` or `zk.ts`.

---

## 4. Hardware Integration

### 4.1 Mapping

| Node | Store binding | Motion |
| --- | --- | --- |
| `Rotor_0` / `Rotor_1` / `Rotor_2` | manual Alice bit / Alice basis / Bob basis (`stepRotorSelector`) | local X, `2π/26` steps |
| `Q_ALICE_BASIS_SELECTOR`, `Q_BOB_ANALYZER` | Alice / Bob basis | local X, 0° (Z) / 45° (X) |
| `Q_EVE_BASIS_SELECTOR` | Eve basis | local Z |
| `Q_EVE_SWITCH` (+ `_LED`) | `eveEnabled` | local X, −22° / +22° |
| `Q_EVE_CARRIAGE` | `eveEnabled` | glTF Z, bypass ↔ intercept anchors |
| `Q_MODE_DIAL_KNOB` (+ `Q_MODE_TICK_0..3`) | `channelNoise` | local Y detents |
| `Q_BLOCH_VECTOR`, `Q_STATE_H/V/D/A` | `selectedBlochState` / current round | quaternion slerp from `UP_Y` |
| `Q_BTN_RUN/PAUSE/STEP/RESET/AUTO/MANUAL/BASIS_Z/BASIS_X` | `triggerButtonPress` | local −Y, 2 mm |
| `Q_ALICE_APERTURE`, `Q_ALICE_STATE_LED` | current emission | emissive |
| `Q_BOB_DETECTOR_0/1_LED` | measured bit | emissive |
| `Q_EVE_WARNING_LED` | Eve active | red emissive |
| `Q_SIFT_*_LED`, `Q_KEY_BIT_01..16` | sifting stage, sifted preview | emissive (bit 0 `#1677FF`, bit 1 `#54DFFF`) |
| `Q_QRNG_CORE` | rng activity | pulse |
| `Q_EXPERIMENT_DISPLAY`, `Q_QBER_DISPLAY` | result + cursor | `CanvasTexture` |
| `Key_*`, `Lamp_*`, `Socket_*` | `pressPhysicalKey`, `activeLamp`, `clickPlugSocket` | keys 12 mm along the manifest key axis; lamp lit `#54DFFF` |

### 4.2 Materials & glass

`QuantumRig` clones the cached scene, then in `useEffect` clones each owned material (single or array), records the originals, and on cleanup restores them and disposes only owned clones and generated textures. Glass in `Q_OPTICAL_GLASS_NAMES` keeps its alpha, with `transparent = true`, `depthWrite = false`, and targeted `renderOrder`. Decorative and transient meshes use `raycast={() => null}`.

### 4.3 Bloch mapping

`mathBlochToModelLocal({ x, y, z }) = { x, y: z, z: −y }`, a −90° rotation about X (determinant +1). H (+Z_math) → +Y, V → −Y, D → +X, A → −X; the vector rest direction is local +Y (H). The Phase II brief suggested `(x, −z, y)`, which matches on the four BB84 states but is a reflection, so the code keeps the rotation. Unit-tested in `bb84.test.ts`.

---

## 5. Playback, Animation & Displays

- `runExperiment` computes the full result synchronously, then sets `animatedRoundLimit = min(rounds, 48)`, `playbackRoundIndex = 0`, `playbackPhase = 0`, `isPlaying = true`.
- `advancePlayback(dt)` (called from `useFrame`) advances only the cursor. `pause` and `resume` toggle `isPaused`; `step` advances one round (manual mode runs one fresh photon).
- `PhotonAnimation` reads anchor world positions every flight (the Eve anchors move with the carriage) and colors the pulse Z `#54DFFF`, X `#329CF5`, Eve `#FF453A`, noise `#FBBF24`.
- `QuantumDisplays` draws the captured GLB artwork, masks fixed rectangles, writes live rows, copies `flipY` / `offset` / `repeat` / `rotation` / `center` from the original texture, and assigns the result to `map` and `emissiveMap`. It repaints only when its inputs change.

## 6. Store Contract (abridged)

| Group | Fields / actions |
| --- | --- |
| Config | `status`, `scenario`, `mode`, `eveEnabled`, `channelNoise`, `batchSize`; `setScenario`, `setMode`, `setEveEnabled`, `setChannelNoise`, `setBatchSize` |
| Manual | `manualAliceBit`, `manualAliceBasis`, `manualBobBasis`, `manualEveBasis`, `selectedBlochState`; setters, `stepRotorSelector` |
| Results | `experiment`, `manualRounds`, `aesDemo`, `aesPlaintext` (default `HELLO`), `isAesBusy` |
| Playback | `isPlaying`, `isPaused`, `playbackRoundIndex`, `playbackPhase`, `animatedRoundLimit`; `runExperiment`, `pauseExperiment`, `resumeExperiment`, `stepExperiment`, `resetExperiment`, `advancePlayback` |
| Two-stage | `runStage1KeyEstablishment` (2,048 rounds), `runStage2AnimatedSend`, `executeAesDemo`, `isSendingMessage`, `lastTypedLetter`, `lastTypedBits` |
| Hardware | `pressedButton`, `pressedKey`, `activeLamp`, `lastCipherTrace`, `plugboard`, `pendingPlugSocket`; `triggerButtonPress`, `pressPhysicalKey`, `backspaceAesPlaintext`, `clickPlugSocket`, `clearPlugboard` |
| UX | `activeConcept`, `isInspectorOpen`, `reducedMotion`, `runToken`; `setActiveConcept`, `toggleInspector`, `setReducedMotion` |

`experiment.privacy.keyBytes` (the extracted QKD key) is held in store state so the lamp readout and the bridge can use it. It is never persisted, logged, or displayed (see tasks.md 3.2).

## 7. Security & Honesty

- No `Math.random` anywhere in `src/quantum` or the store.
- `QKD_AES_DISCLAIMER` and the "authenticated classical channel assumed" note are always visible next to the relevant output.
- The QRNG chamber is labeled as browser CSPRNG visualization.

## 8. Testing Strategy

| Suite | Tests |
| --- | --- |
| `quantum/bb84.test.ts` | 10: states, Bloch→glTF mapping, deterministic vs 50/50 measurement, collapse, Pauli symmetries, ~0% QBER / ~50% agreement, Eve ~25% + abort, `2p/3` across all four settings, sample exclusion + insufficient data, `h₂` + Toeplitz + 320 gate |
| `crypto/qkdBridge.test.ts` | 2: 320-bit gate / aborted / undersized; round-trip, fresh IVs, tamper |
| `store/useQuantumStore.test.ts` | 6: scenarios A–F (F = 2048), run/pause/resume/step/reset, manual controls + rotors + plugboard, stale AES cancellation, Auto typing vs Manual 5-bit streaming, two-stage demo blocked by Eve |
| `scene/quantumMeshContract.test.ts` | 3: 160-node contract incl. missing-node failure, exact classification, ancestor resolution |
| `scene/quantumDisplays.test.ts` | 3: artwork preservation + masking, `--.-%`, flipY/UV copy |
