# Requirements Document — ENIGMA Q (Generation II, `enigma_q`)

## Introduction

ENIGMA Q is the quantum-cryptography evolution of the Enigma family: a historical Enigma transformed into a miniature quantum communication laboratory. It keeps the walnut enclosure, lid, keyboard, lampboard, rotors, and plugboard, and adds blue-accented optical hardware: an elevated optical gantry, Alice transmitter, Bob receiver, a movable Eve interception carriage, an interactive Bloch Sphere, a control deck, a sifting register, a QRNG chamber, and live instrument displays.

The application runs a scientifically coherent **educational simulation of BB84** on classical hardware. It is not a quantum computer, a photon source, or a hardware QKD system, and it never claims real-world quantum security. Every animation, LED, lamp, and display is driven by the same pure simulation results. An optional bridge shows how accepted QKD key material can feed AES-256-GCM.

The work ran in two phases:

- **Phase I (Blender):** asset research, industrial design, construction, and validation in `enigma_q_phase1/` (now `assets-src/machines/enigma_q_phase1/`).
- **Phase II (application):** II-A audit, II-B pure engine, II-C hardware integration, II-D photon animation and displays, II-E UX and guided scenarios, II-F acceptance.

Related documents:

- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §11, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Acceptance evidence: `docs/reports/ENIGMA_Q_Phase_II_Acceptance_Report.md`
- Phase I sources (local only): `ENIGMA_Q_Phase_I_Report.md`, `ENIGMA_Q_Interaction_Manifest.json`, `ENIGMA_Q_Optical_Path_Manifest.json`

**Hard deadline:** Friday, December 4, 2026, 2:00 PM PT (Saturday, December 5, 05:00 WIB).

## Glossary

| Term | Definition |
| --- | --- |
| **BB84_Engine** | Pure modules in `src/quantum/` (`states`, `measurement`, `channel`, `eavesdropping`, `sifting`, `parameterEstimation`, `privacyAmplification`, `random`, `bb84`). No React, Three, or Zustand. |
| **QKD_Bridge** | `src/crypto/qkdBridge.ts`: gate and AES-256-GCM demonstration on privacy-amplified key bits. |
| **Q_Store** | `src/store/useQuantumStore.ts`: experiment lifecycle, scenarios, manual playground, playback, hardware, and UX state. |
| **Q_Rig** | `src/scene/QuantumRig.tsx` plus `PhotonAnimation`, `BlochSphere`, `QuantumIndicators`, `QuantumDisplays`. |
| **Q_Contract** | `src/scene/quantumMeshContract.ts`: 83 baseline + 77 `Q_*` = 160 required names, classifier, resolver, validator. |
| **RandomSource** | Injectable randomness interface. Production: `createCryptoRandomSource()` (CSPRNG). Tests: `createSeededRandomSource()` (Mulberry32). |
| **Round** | One photon: Alice bit + basis → state → channel (± Eve, ± noise) → Bob basis → outcome (`PhotonRoundRecord`). |
| **QBER** | Revealed sample mismatches ÷ revealed sample size, on sifted rounds only. |
| **Event_Log** | Immutable `QuantumEvent[]` built from completed rounds (`buildExperimentEvents`); drives animation. |

---

## Requirements

### Requirement 1: Industrial Design & Heritage (Phase I)

**User Story:** As a judge, I want ENIGMA Q to look like a genuine successor to ENIGMA II, with recognizable Enigma heritage, so the family reads as one evolving machine.

#### Acceptance Criteria

1. THE model SHALL retain the walnut enclosure, upright hinged lid, front flap, stepped QWERTZ keyboard, circular lampboard, three rotor wheels, 26-socket front plugboard, metal hardware, badge, and instruction plaque.
2. THE model MAY extend the machine with integrated side wings and a raised optical gantry. Target footprint ≈ 1.2–1.35× the original; as built `0.3720 × 0.4814 × 0.4494 m` (1.329× width).
3. Blue (`#1677FF`, `#329CF5`, `#54DFFF`, `#174CB8`) SHALL be the technological accent on optical paths, photon indicators, the Bloch Sphere, state markers, detectors, and new controls. Walnut and gunmetal SHALL stay dominant; the enclosure SHALL NOT be repainted blue.
4. THE design SHALL take precedence in this order: original ENIGMA ZK geometry, accepted ENIGMA II family design, then the ENIGMA Q concept board.

### Requirement 2: Quantum Assemblies (Phase I)

**User Story:** As a learner, I want every quantum component to correspond to a real step of the experiment, so the hardware teaches.

#### Acceptance Criteria

1. THE optical gantry SHALL be a visibly elevated precision assembly (frame, transparent tubes, housings, beam splitter, analyzer, connectors, blue paths, adjustment knobs) readable from the three-quarter view.
2. Alice (left) SHALL include emitter, aperture, basis selector, state LED, optical output, emission anchor, and an `ALICE` label.
3. Bob (right) SHALL include optical input, analyzer, beam splitter, two independently addressable detectors with LEDs, status window, and a `BOB` label.
4. Eve SHALL be a sliding carriage with measurement apparatus, basis selector, resender, switch, red warning LED, and in/out anchors, with distinct **bypass** and **intercept** positions.
5. THE Bloch Sphere SHALL be prominent (≈ 0.09–0.11 m diameter) with shell, equator, three axes, pivot, movable vector, four selectable markers `Q_STATE_H/V/D/A`, and an illuminated pedestal.
6. THE three rotors SHALL become quantum selectors: `Rotor_0` Alice bit, `Rotor_1` Alice basis, `Rotor_2` Bob basis.
7. THE control deck SHALL provide independently clickable `Q_BTN_RUN`, `PAUSE`, `STEP`, `RESET`, `AUTO`, `MANUAL`, `BASIS_Z`, `BASIS_X`, the Eve switch, the noise dial `Q_MODE_DIAL_KNOB`, `Q_EXPERIMENT_DISPLAY`, and `Q_QBER_DISPLAY`, using mechanical buttons over a flat touchscreen.
8. THE 26 lamps SHALL serve as round indicators, with a secondary sifting register (`Q_SIFT_RAW/BASIS/ACCEPT/DISCARD/ERROR_LED`) and a 16-cell key buffer (`Q_KEY_BIT_01..16`).
9. THE lid SHALL keep the badge and plaque and add a quantum architecture plate showing Alice → Quantum Channel → Bob with an Eve branch.

### Requirement 3: Asset Research, Construction & Validation (Phase I)

**User Story:** As the maintainer, I want a reproducible, licensed, validated asset, so the runtime can trust it.

#### Acceptance Criteria

1. BEFORE construction, THE work SHALL search Sketchfab, BlenderKit, Poly Haven, CGTrader, TurboSquid, GrabCAD, and Open3DModel for optical and instrument parts, recording source, author, license, attribution, modifications, and redistribution rights. No purchases without authorization.
2. THE model SHALL be built in Blender 5.2.3 LTS by a deterministic background builder (`scripts/build_enigma_q.py`) and validated by `scripts/validate_glb.py` in a clean scene.
3. THE export SHALL be glTF Y-up / front +Z, Draco level 6, WebP textures (≈ Q80–85), with rotating origins on axle centers.
4. THE deliverables SHALL include Master `.blend`, Static `.glb`, Asset Research, Interaction Manifest, Optical Path Manifest, Phase I report, scripts, source assets, and renders (three-quarter, front, top, side, ZK vs Q, ZK/II/Q family).
5. As validated: 1,161,340 B; 338 objects (326 meshes, 12 empties); 66,393 vertices; 76,268 triangles; 94 materials; 76 textures; 83/83 baseline + 77/77 `Q_*`. This size is accepted; Phase II SHALL NOT re-optimize it without profiling evidence.

### Requirement 4: Runtime Asset & Mesh Contract

**User Story:** As a developer, I want ENIGMA Q bound by exact names from the approved manifests.

#### Acceptance Criteria

1. THE runtime model SHALL be a byte-for-byte copy of `ENIGMA_Q_Static.glb` at `public/models/enigma_q.glb`. IF the destination exists, THEN hashes SHALL be compared first and a different file SHALL NOT be silently overwritten.
2. THE Q_Rig SHALL load it with `useGLTF(url, '/draco/')` and preload it.
3. THE Q_Contract SHALL require exactly 160 names (83 baseline + 77 `Q_*`, including 12 `Q_ANCHOR_*`), taken from the manifests rather than invented.
4. THE resolver SHALL walk ancestors and match exact names and `Set`s, with no broad `startsWith`, and SHALL avoid prefix collisions (e.g. `Q_BTN_*` vs `Q_BLOCH_*`).
5. IF any required node is missing, THEN THE validator SHALL report it (DEV warning `[QuantumRig] Mesh contract incomplete`) without throwing.

### Requirement 5: BB84 States & Measurement

**User Story:** As a learner, I want measurements to follow real quantum rules, so the Bloch Sphere shows physics, not decoration.

#### Acceptance Criteria

1. THE BB84_Engine SHALL encode H = (Z, 0, +Z), V = (Z, 1, −Z), D = (X, 0, +X), A = (X, 1, −X) as Bloch vectors.
2. Measurement SHALL use the Born rule `P(+) = (1 + r · n) / 2` and SHALL collapse the state onto the measured eigenstate.
3. WHEN bases match on an ideal channel, THE outcome SHALL be deterministic. WHEN bases differ, THE outcome SHALL be 50/50.

### Requirement 6: Randomness

**User Story:** As a security reviewer, I want experiment randomness from a CSPRNG, so the demo models the protocol honestly.

#### Acceptance Criteria

1. Production randomness for Alice bits and bases, Bob bases, Eve bases, channel errors, sample selection, and privacy-amplification seeds SHALL come from `crypto.getRandomValues()` with unbiased rejection sampling (no modulo bias).
2. Tests SHALL inject a deterministic `RandomSource`. Test randomness SHALL never become a production fallback. `Math.random()` SHALL NOT be used.
3. THE UI SHALL describe the QRNG chamber as a visualization of browser CSPRNG randomness, not a physical quantum RNG.

### Requirement 7: Quantum Channel Noise

**User Story:** As a learner, I want channel noise to affect actual outcomes, so I can see why QBER rises.

#### Acceptance Criteria

1. THE channel SHALL apply a symmetric Pauli channel: with probability `p ∈ {0, 0.05, 0.15, 0.25}`, apply X, Y, or Z with equal probability; otherwise identity.
2. THE expected sifted QBER without Eve SHALL be ≈ `2p/3` (`expectedPauliBb84Qber`). THE UI SHALL NOT equate the dial percentage with measured QBER.
3. `Q_MODE_DIAL_KNOB` SHALL control `p`, and its detent SHALL match the selected value (`165°` 0%, `120°` 5%, `60°` 15%, last detent 25%, about glTF local Y).

### Requirement 8: Eve Intercept-Resend

**User Story:** As a learner, I want to watch eavesdropping get detected.

#### Acceptance Criteria

1. WHEN Eve is enabled, THE engine SHALL let Eve pick a random basis (or the manual basis), measure and collapse the state, prepare the corresponding state, and resend it to Bob.
2. Under full intercept-resend on an ideal channel, sifted QBER SHALL converge near 25% from simulation, not from a hardcoded value.
3. `Q_EVE_SWITCH` SHALL control both the simulation and the carriage: OFF → bypass, ON → intercept. Children move with the carriage, and Eve anchor positions SHALL be read in world space every time they are needed.

### Requirement 9: Sifting & Classical Channel

**User Story:** As a learner, I want to understand why mismatched rounds are discarded.

#### Acceptance Criteria

1. Sifting SHALL keep rounds where Alice and Bob bases match and discard the rest.
2. THE experiment display SHALL show total photons, matching bases, discarded mismatches, and sifted bits.
3. THE plugboard MAY visualize the classical basis-exchange stage. THE UI SHALL state that the simulation **assumes** an authenticated public classical channel and that the plugboard provides no cryptographic authentication.

### Requirement 10: Parameter Estimation

**User Story:** As a learner, I want QBER estimated the way BB84 does it.

#### Acceptance Criteria

1. THE engine SHALL Fisher-Yates-sample a public subset of sifted rounds (`DEFAULT_SAMPLE_RATIO = 0.3`, within 25–35%) with a minimum of `MIN_QBER_SAMPLE_SIZE = 4`.
2. QBER SHALL equal revealed mismatches ÷ revealed sample size, and revealed bits SHALL be removed from the remaining key material.
3. IF fewer than 4 sifted bits exist, THEN status SHALL be `insufficient_data` with `qber = null`, and the QBER display SHALL show `--.-%` instead of 0%.
4. IF QBER ≥ `DEFAULT_ABORT_THRESHOLD` (0.11), THEN the experiment SHALL abort. THE UI SHALL call the 11% threshold an illustrative asymptotic value, not a finite-key guarantee.

### Requirement 11: Privacy Amplification

**User Story:** As a learner, I want to see how much secret key actually survives.

#### Acceptance Criteria

1. THE engine SHALL compute `h₂(q)` and the asymptotic secret fraction `r = max(0, 1 − 2h₂(QBER))` on the bits left after sampling.
2. Extraction SHALL use a seeded GF(2) Toeplitz universal hash, with output length bounded by the estimated secret bits. A bare digest SHALL NOT be called rigorous privacy amplification.
3. IF the experiment aborted, had insufficient data, or has fewer than `MIN_AES256_SECRET_BITS` (320) estimated secret bits, THEN no final key SHALL be produced.
4. THE 16 key-buffer cells SHALL preview the first 16 sifted, post-sample bits, and SHALL NOT be presented as the AES key.

### Requirement 12: QKD → AES-256-GCM Bridge

**User Story:** As a judge, I want to see the generations connect, so the narrative is complete.

#### Acceptance Criteria

1. `canUseQkdForAes256` SHALL require status `extracted`, `aes256Eligible`, ≥ 320 estimated secret bits (256 + 64 reserve), and exactly 32 key bytes. A 32-bit estimate SHALL never qualify.
2. THE bridge SHALL import the key non-extractable, use a fresh 96-bit IV per encryption, encrypt and decrypt a sample message, and reject tampered ciphertext (`verifyQkdAesTamperRejection`).
3. WHEN ineligible, THE bridge SHALL return the reason (abort, insufficient data, insufficient bits) instead of manufacturing a key.
4. `QKD_AES_DISCLAIMER` SHALL be shown wherever bridge output appears. `aesGcm.ts` and `zk.ts` SHALL stay untouched.

### Requirement 13: Experiment Store & Lifecycle

**User Story:** As a presenter, I want reliable run, pause, step, and reset, so live demos never break.

#### Acceptance Criteria

1. THE Q_Store SHALL be independent of the Classic and ENIGMA II stores and SHALL use `ExperimentStatus`: `idle → preparing → transmitting → measuring → sifting → estimating → accepted | aborted → completed`.
2. THE Q_Store SHALL expose run, pause, resume, step, reset, scenario, noise, Eve, batch size, Auto/Manual mode, manual Alice bit/basis, Bob basis, Eve basis (or `AUTO`), and Bloch-state selection.
3. Simulation results SHALL be computed completely before playback and SHALL NOT depend on playback. Pausing playback SHALL NOT pause or corrupt completed calculations.
4. A `runToken` SHALL discard stale asynchronous results (e.g. an AES demo completing after reset).
5. BB84 mathematics SHALL NOT run inside React components or `useFrame`.

### Requirement 14: Hardware Integration

**User Story:** As a user, I want every physical control to work and stay in sync with the store.

#### Acceptance Criteria

1. THE Q_Rig SHALL bind the mapping in design §4.1 (rotors, Alice/Bob/Eve selectors, Eve switch, noise dial, Bloch vector and markers, eight buttons, aperture and state LED, detector LEDs, Eve warning LED, sifting LEDs, key bits, QRNG core, two displays).
2. Motion SHALL respect the manifest axes: rotors local X; keys local +Z; deck buttons local −Y (2 mm); Alice and Bob selectors local X (0° Z basis, 45° X basis); Eve basis selector local Z; Eve switch local X (−22° OFF, +22° ON); noise dial local Y; Eve carriage along glTF Z between bypass and intercept.
3. THE Q_Rig SHALL clone every independently animated material (single and array) in `useEffect`, never mutate the cached `useGLTF` scene, restore originals and dispose clones on cleanup, and never dispose shared geometry.
4. Optical glass (`Q_OPTICAL_GLASS_NAMES`) SHALL keep its approved alpha with `transparent = true` and `depthWrite = false`, using `renderOrder` only where needed, so the Bloch vector, prism, photon paths, and QRNG core stay visible.
5. THE Bloch vector SHALL use one explicit math → model mapping (`mathBlochToModelLocal`) that gives H → +Y, V → −Y, D → +X, A → −X. As built, the mapping is `(x, y, z)_math → (x, z, −y)_model`, a proper rotation (determinant +1). The Phase II brief proposed `(x, −z, y)`, which agrees on all four BB84 states but is a reflection. The sphere and the mathematical states SHALL NOT be redefined to fit the model.

### Requirement 15: Photon Animation

**User Story:** As a viewer, I want to watch photons travel the real experiment.

#### Acceptance Criteria

1. Photon flights SHALL follow the Event_Log: direct Alice → Bob → detector, or intercept Alice → Eve measure → Eve resend → Bob → detector, via `Q_ANCHOR_PHOTON_EMIT`, `Q_ANCHOR_EVE_MEASURE`, `Q_ANCHOR_EVE_RESEND`, `Q_ANCHOR_BOB_MEASURE`, and `Q_ANCHOR_DETECTOR_0/1` resolved in world space.
2. Colors SHALL distinguish the Z basis, the X basis, Eve-resent photons, and noise disturbance. Detector LEDs SHALL light from the actual outcome.
3. Auto mode SHALL animate continuously (first `MAX_ANIMATED_ROUNDS = 48` rounds of a batch). Manual mode SHALL advance one photon per step. Pause SHALL keep the cursor, and reset SHALL restore a clean state.
4. High-frequency motion SHALL use refs, with no per-frame React state and no per-frame allocations.

### Requirement 16: Live Instrument Displays

**User Story:** As a viewer, I want the instrument screens to look like the approved artwork while showing real data.

#### Acceptance Criteria

1. `Q_EXPERIMENT_DISPLAY` (384×512) and `Q_QBER_DISPLAY` (256×160) SHALL draw the original embedded GLB artwork as the background, mask only the variable regions, and render live values.
2. THE generated `CanvasTexture` SHALL replace both `map` and `emissiveMap`, copy `flipY` and the UV transform from the original texture, use `SRGBColorSpace` and linear filtering without mipmaps, and update only when relevant data changes.
3. THE experiment display SHALL show actual Alice bits and bases, Bob bases and bits, KEEP/DROP, sifted preview, status, and Eve status, with no leftover baked sample values.
4. THE QBER display SHALL show numeric QBER, a 0–50% bar (`QBER_BAR_MAX_SCALE = 0.5`), and the threshold, or `--.-%` before enough data exists.
5. THE original 16 PNG source assets SHALL remain untouched.

### Requirement 17: Camera Presets & Staging

**User Story:** As a viewer, I want framed views of each subsystem and of the family.

#### Acceptance Criteria

1. THE scene SHALL provide `qHero`, `qGantry`, `qBloch`, `qControls`, `qInstruments`, `qTopDown`, and `familyOverview` with smooth transitions, and SHALL keep all existing presets.
2. `qHero` SHALL show the whole machine. `familyOverview` SHALL show all generations without clipping. ENIGMA Q is staged at `ENIGMA_Q_X = +0.15` in the four-machine layout.

### Requirement 18: Guided Scenarios & Two-Stage Message

**User Story:** As a first-time user, I want guided demonstrations, so I understand BB84 without prior knowledge.

#### Acceptance Criteria

1. THE Q_Store SHALL define scenarios A–F (`QUANTUM_SCENARIOS`), all using the same engine:
   - A Secure Transmission (Eve OFF, 0%, 64 rounds)
   - B Basis Mismatch (24 rounds)
   - C Eve Interception (Eve ON, 0%, 64 rounds)
   - D Noisy Channel (0/5/15/25%, 128 rounds)
   - E Manual Photon Playground (single photons)
   - F Complete Experiment (2,048 rounds, configurable batch)
2. No scenario SHALL hardcode QBER or outcomes.
3. THE guided two-stage flow SHALL run Stage 1 (2,048-round QKD key establishment) then Stage 2 (AES-256-GCM send of the default `HELLO`). IF Stage 1 aborts (e.g. Eve), THEN Stage 2 SHALL remain visibly locked with the reason.

### Requirement 19: Keyboard, Lamps & Plugboard

**User Story:** As a user, I want the inherited hardware to keep a clear role.

#### Acceptance Criteria

1. Keyboard input SHALL route to ENIGMA Q only while it is active, ignoring form fields, modifiers, and repeats.
2. IN Auto mode, letters SHALL type into the AES plaintext and Backspace SHALL delete. IN Manual mode, a letter SHALL stream as 5-bit photons (`A = 00000` … `Z = 11001`).
3. A typed letter SHALL light a single cyan lamp. When a key is available, the lamp letter is shifted by key bytes as a labeled visual readout only, not ciphertext.
4. THE 26 sockets SHALL keep historical pairing (up to 5 cables) and represent classical-channel patch pairs.

### Requirement 20: Educational UX

**User Story:** As a learner, I want concise explanations on demand.

#### Acceptance Criteria

1. Hovering a component SHALL set the active concept. `QuantumGuides` SHALL explain 12 concepts (`alice`, `bob`, `eve`, `bloch`, `qrng`, `channel`, `measurement`, `reconciliation`, `sifting`, `qber`, `privacy`, `classical`): what each does, what happens during the run, and why it matters.
2. `QuantumInspector` SHALL show rounds, basis agreement, sifted and discarded counts, revealed sample, sample errors, QBER, `2p/3` expectation, `h₂`, secret fraction, estimated secret bits, PA status, key availability, Eve status, noise, and the authenticated-channel assumption.
3. `QuantumExperimentPanel` SHALL provide scenarios, Auto/Manual, transport, Eve, noise, Bloch-state controls, and the optional AES demo, without obscuring the machine.

### Requirement 21: Audio, Performance & Windows Stability

**User Story:** As a user, I want laboratory-grade feedback at a smooth frame rate.

#### Acceptance Criteria

1. THE Foley_Engine SHALL add `playPhotonEmit`, `playPhotonTransit`, `playDetectorClick`, `playEveAlert`, `playSiftConfirm`, `playKeyEstablished`, and `playSecurityAbort`, restrained and mute-aware.
2. THE HUD SHALL provide a reduced-motion toggle consumed by the animations.
3. THE scene SHALL keep the Windows settings (`dpr [1, 1.5]`, `multisampling={0}`, `enableNormalPass={false}`, `Environment resolution={256} frames={1}`, `ContactShadows frames={1} resolution={256}`), local Draco, and no CDN requests.
4. A 2,048-round batch SHALL NOT cause per-frame React updates or excessive texture recreation.

### Requirement 22: Verification

**User Story:** As the maintainer, I want deterministic tests and real browser acceptance.

#### Acceptance Criteria

1. `npm test` SHALL deterministically cover: states, Born rule, collapse, matching/mismatched bases, Eve ≈ 25%, Pauli ≈ 2p/3, sifting, sample exclusion, insufficient data, 11% abort, `h₂`, Toeplitz, the 320-bit gate, the AES bridge (round-trip, fresh IV, tamper, ineligible), store lifecycle and stale-run cancellation, scenarios, the 160-node contract and resolver, and display artwork preservation, `--.-%`, and UV copy.
2. Classic and ENIGMA II tests SHALL keep passing unmodified.
3. Browser acceptance at 1440×900 SHALL confirm all GLBs load, no console errors, legible unflipped displays, independent LEDs, working Eve carriage, correct photon paths, Bloch states, glass sorting, all presets, all six scenarios, and audio with mute.
