# Requirements Document — ENIGMA ∞ (Generation III, `enigma_infinity`)

## Introduction

ENIGMA ∞ (ENIGMA Infinity) is the flagship of the family: a historical Enigma transformed into a violet-accented post-quantum cryptography and mathematics workstation. It combines two clearly separated parts:

1. **Real standardized cryptography:** FIPS 203 ML-KEM-512/768/1024 and FIPS 204 ML-DSA-44/65/87 through `@noble/post-quantum@0.7.1`, plus Web Crypto HKDF-SHA-256 and AES-256-GCM, in a four-stage signed and encrypted message flow with tamper experiments.
2. **An educational mathematics laboratory:** a 5×5×3 integer lattice, basis transforms and nearest-point search, educational noise, Toy LWE, negacyclic polynomial arithmetic, a 4×4 matrix register, and a 3-cable routing patchbay. It never touches real keys, randomness, or parameters.

ENIGMA ∞ runs on conventional hardware and needs no quantum computer. The family narrative is *Mechanical Secrecy → Computational Cryptography → Quantum Key Distribution → Post-Quantum Cryptography*. These are complementary approaches, not a security ranking.

The work ran in two phases:

- **Phase I (Blender):** asset research, industrial design, construction, texture production, five authoritative manifests, validation, and renders in `enigma_infinity_phase1/` (now `assets-src/machines/enigma_infinity_phase1/`).
- **Phase II (application):** II-A audit, II-B pure engines, II-C asset and interaction integration, II-D mathematics and animation, II-E user experience, II-F acceptance.

Related documents:

- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §12–13, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Docs: `docs/architecture/ENIGMA_INFINITY_Architecture.md`, `docs/architecture/ENIGMA_INFINITY_Cryptography_Specification.md`, `docs/reports/ENIGMA_INFINITY_{Acceptance,Integration,Runtime_Interaction}_Report.md`, `THIRD_PARTY_NOTICES.md`
- Phase I manifests (local only): Interaction, Lattice, Data Path, Display, Animation. **The final manifests take precedence over provisional names or axes in earlier briefs.**

**Hard deadline:** Friday, December 4, 2026, 2:00 PM PT (Saturday, December 5, 05:00 WIB).

## Glossary

| Term | Definition |
| --- | --- |
| **PQC_Core** | `src/pqc/` excluding `playground/`: `algorithms`, `kem`, `signatures`, `envelope`, `messageDemo`, `random`, `events`, `types`. No React or Three. |
| **Playground** | `src/pqc/playground/`: `lattice`, `vectors`, `modularArithmetic`, `polynomials`, `toyLwe`, `patchRouting`. Toy math only. |
| **INF_Store** | `src/store/useEnigmaInfinityStore.ts`: experience, selectors, message, Math Lab state, public crypto metadata, opaque session handles, playback, tamper, events. |
| **INF_Rig** | `src/scene/InfinityRig.tsx` plus `LatticePlayground`, `InfinityPatchbay`, `InfinityPolynomialEngine`, `InfinityDisplays`, `InfinityIndicators`, `InfinityDataFlow`. |
| **INF_Contract** | `src/scene/infinityMeshContract.ts`: 83 baseline + 171 `INF_*` = 254 required names. |
| **Session_Vault** | Module-scope maps in `kem.ts`, `signatures.ts`, and `messageDemo.ts` holding secret keys and shared secrets behind opaque IDs. |
| **Envelope** | Versioned, length-prefixed binary bundle: KEM ciphertext, HKDF salt, IV, AES ciphertext, tag, algorithm codes, public-key fingerprints, ML-DSA signature. |
| **Public_Metadata** | `KemPublicMetadata`, `DsaPublicMetadata`, `EnvelopePublicSummary`: sizes, fingerprints, statuses, timings. No secret bytes. |

---

## Requirements

### Requirement 1: Industrial Design & Heritage (Phase I)

**User Story:** As a judge, I want ENIGMA ∞ to be an unmistakable Enigma descendant that is clearly more advanced than ENIGMA II and distinct from ENIGMA Q.

#### Acceptance Criteria

1. THE model SHALL import the Classic GLB and preserve the 83 logical node identities. Inherited meshes MAY be physically modernized; the runtime SHALL use the final manifests, not Classic assumptions.
2. THE walnut enclosure, lid, plaque, badge, stepped deck, lampboard, three rotors (as CNC encoder thumbwheels), and front flap SHALL remain recognizable.
3. THE signature feature SHALL be an elevated mathematical computation gantry with a lattice chamber, not a recolored Q optical gantry or Bloch Sphere.
4. Violet (`#7038D4`, `#A16BF5`, `#BB86FC`, `#D9C2FF`, `#26183F`) SHALL accent the computational instruments. Walnut, gunmetal, chrome, and restrained brass SHALL stay structural. Amber `#FFC857` marks educational noise and red `#FF3B30` marks verification failure.
5. As built: `0.4200 × 0.4814 × 0.4494 m`, lowest glTF world Y `−0.0710 m`. Inherited hardware stays at true scale. The machine is extended with integrated wings, not uniformly enlarged.

### Requirement 2: Physical Assemblies (Phase I)

**User Story:** As a learner, I want every new module to correspond to a real concept.

#### Acceptance Criteria

1. Integrated left and right walnut/gunmetal wings SHALL hold flush controls, displays, verification status, and the tamper switch, with no floating or intersecting parts.
2. THE lattice SHALL have 75 nodes `INF_LATTICE_NODE_X0{0-4}_Y0{0-4}_Z0{0-2}`, 170 nearest-neighbor edges grouped as `INF_LATTICE_EDGES_X/Y/Z`, three basis vectors `INF_LATTICE_VECTOR_X/Y/Z` pointing inward from `X00_Y00_Z00`, `INF_QUERY_POINT`, `INF_PERTURBATION_POINT`, `INF_NEAREST_POINT_MARKER`, frame, base, and origin anchor.
3. THE polynomial engine SHALL have four independently rotating rollers `INF_POLY_ROLLER_01..04` (axle-centered pivots, integrated spur gears), four stage LEDs, four read-head sensors, and in/out anchors, labeled with general stages (ENCODE, TRANSFORM, COMBINE, REDUCE).
4. THE matrix register SHALL have 16 cells `INF_MATRIX_CELL_01..16`, `INF_MATRIX_DISPLAY`, a status LED, and in/out anchors. No fake cryptographic values SHALL be baked into geometry.
5. THE noise chamber SHALL have a transparent window, amber particle core, emitter, level LED, anchor, and a 4-detent dial (OFF/LOW/MED/HIGH) that controls the playground only.
6. Sender and recipient key stations SHALL show public-key, encapsulate, decapsulate, sender/recipient secret, and `INF_SECRET_MATCH_LED` indicators. No physical path SHALL suggest a shared secret travels publicly.
7. THE shared-key capsule (`INF_KEY_CAPSULE`, slot, latch, LED, inserted/ejected anchors) SHALL represent confirmed agreement and SHALL NOT display secret bytes.
8. THE signature stamp (`INF_SIGNATURE_STAMP`, guide rails, output, valid/invalid LEDs, rest/press anchors) SHALL have a short, mechanically plausible stroke.
9. THE guarded tamper switch (`INF_TAMPER_SWITCH`, LED, twin crimson guards) SHALL trigger tamper-on-copy experiments only.
10. THE control deck SHALL provide `INF_BTN_RUN`, `PAUSE`, `STEP`, `RESET`, `KEYGEN`, `SEND`, `SIGN`, `VERIFY` with about 2 mm travel.
11. THE final keyboard SHALL use modern Cherry MX-derived QWERTY keycaps under the same `Key_A..Z` names. The 26 sockets SHALL be relocated into a horizontal top-right patchbay with three baked cables. A front telemetry console (`INF_FRONT_TELEMETRY_DISPLAY`) SHALL replace the vertical plugboard.
12. THE lid SHALL add an ENIGMA ∞ nameplate and a scientifically correct FIPS 203 / FIPS 204 architecture plate showing the two separate workflows.

### Requirement 3: Asset Research, Textures, Manifests & Validation (Phase I)

**User Story:** As the integration engineer, I want authoritative contracts, so I never reverse-engineer the model.

#### Acceptance Criteria

1. Asset research SHALL record source, author, license, redistribution and modification rights, complexity, and decision for each evaluated asset. External geometry SHALL be limited to licensed parts: Cherry MX keycap (MIT), MEH01 encoder thumbwheel (MIT), and involute spur gear (CC0-1.0). The baseline license SHALL be tracked separately.
2. Instrument artwork SHALL be generated deterministically (20 original PNGs), with neutral idle values (`READY`, `---`, `0 / 4`) and no baked success results.
3. Five manifests SHALL be produced: Interaction, Lattice (75 IDs, integer coordinates, 170 edges, basis, transform), Data Path (19 anchors, 11 flows, public vs local), Display (texture-to-material-to-mesh mappings, UV orientation, dynamic pixel rectangles, idle values), and Animation (rest/target pose, axis, travel, trigger, duration, reset).
4. Clean-scene validation SHALL report: 943,992 B; SHA-256 `A3957DDF996784E7A0859C51AA0111757DFF7E55730A1903B9AB5FA3907A49BC`; 498 objects (479 meshes, 19 empties); 61,737 vertices; 97,809 triangles; 70 materials; 53 packed textures; glTF 2.0 Y-up, WebP Q72, Draco level 6, and the extensions `KHR_draco_mesh_compression`, `KHR_materials_transmission`, `KHR_materials_emissive_strength`, `KHR_materials_specular`, `EXT_texture_webp`.
5. Eleven studio renders SHALL include the four-machine family comparison at true relative scale.

### Requirement 4: Runtime Asset & Mesh Contract

**User Story:** As a developer, I want the exact approved GLB with a verified 254-node contract.

#### Acceptance Criteria

1. THE approved GLB SHALL be copied byte-for-byte to `public/models/enigma_infinity.glb` after recording hashes of the existing models. The destination SHA-256 SHALL equal the approved hash, and a test SHALL enforce it (`APPROVED_INFINITY_GLB_SHA256`).
2. THE INF_Rig SHALL load it with `useGLTF(url, '/draco/')` and preload it.
3. THE INF_Contract SHALL require exactly 254 names (83 + 171, including 75 lattice nodes and 19 `INF_ANCHOR_*`) and SHALL be validated against the parsed GLB JSON, not only a TypeScript list.
4. Classification SHALL use exact regexes, `Set`s, and ancestor traversal, distinguishing runtime controls from decorative nodes, with no broad `startsWith`.

### Requirement 5: ML-KEM Key Establishment

**User Story:** As a user, I want real FIPS 203 key establishment between two modeled parties.

#### Acceptance Criteria

1. THE PQC_Core SHALL support ML-KEM-512, 768 (default), and 1024 with standardized sizes: pk 800/1184/1568 B, dk 1632/2400/3168 B, ct 768/1088/1568 B, shared secret 32 B (`ML_KEM_SPECS`).
2. THE flow SHALL be: recipient keygen → public key to sender → sender encapsulation (ciphertext + local secret) → ciphertext to recipient → independent decapsulation → local agreement check with `constantTimeEqual`. Agreement SHALL NOT be simulated by copying the sender secret.
3. Public_Metadata SHALL show sizes, fingerprints, agreement, and measured durations, and SHALL never contain secret keys or shared secrets.
4. A valid-length modified ciphertext SHALL be decapsulated for real (implicit rejection → mismatching secret → downstream AES-GCM failure). A malformed-length ciphertext SHALL be rejected as a separate error. No fictitious validity oracle SHALL exist.

### Requirement 6: ML-DSA Signatures

**User Story:** As a user, I want real FIPS 204 signing and verification.

#### Acceptance Criteria

1. THE PQC_Core SHALL support ML-DSA-44, 65 (default), and 87: pk 1312/1952/2592 B, sk 2560/4032/4896 B, signature 2420/3309/4627 B (`ML_DSA_SPECS`).
2. Signing SHALL cover exact message bytes. Verification SHALL use `verify(signature, message, publicKey)` (the noble argument order) and SHALL reject a modified message, modified signature, wrong key, and malformed input.
3. THE UI SHALL state that a signature proves consistency with a verification key, not a real-world identity.

### Requirement 7: Secret Handling & Randomness

**User Story:** As a security reviewer, I want secrets isolated from UI, state, and educational controls.

#### Acceptance Criteria

1. Randomness SHALL come from library randomness or `crypto.getRandomValues()` (`getSecureRandomBytes`). Deterministic seeds SHALL be limited to tests and the Toy LWE playground.
2. Real keys SHALL NOT be derived from rotor positions, patch wiring, keyboard timing, lattice coordinates, educational noise, or `Math.random()`.
3. Secret keys and shared secrets SHALL live only in the Session_Vault behind opaque IDs. They SHALL never enter Zustand state, React props, events, logs, URLs, or storage.
4. Secrets SHALL be released on reset and on algorithm or parameter changes, and wiped with `zeroize()` where practical, without claiming guaranteed memory erasure.

### Requirement 8: Four-Stage Message Demonstration

**User Story:** As a first-time user, I want one flow that shows key establishment, encryption, signing, and verified recovery.

#### Acceptance Criteria

1. THE demo SHALL run ML-KEM → HKDF-SHA-256 → AES-256-GCM → ML-DSA → verify & open, with `HELLO` as the default message and support for full UTF-8 (spaces, punctuation, Unicode).
2. Sender and recipient SHALL derive AES keys independently with HKDF-SHA-256 (32-byte random salt, info `ENIGMA-INFINITY-V1-AES256GCM`, non-extractable output) and a fresh 96-bit IV.
3. THE AAD SHALL be the canonical binary encoding of magic `ENIGMAINF1`, protocol version 1, KEM/DSA codes, salt, IV, and both public-key fingerprints. JSON SHALL NOT be used for signed bytes.
4. ML-DSA SHALL sign the canonical length-prefixed unsigned Envelope. The trusted sender verification key SHALL come from the local experiment and SHALL NOT be replaceable by the received Envelope.
5. THE recipient SHALL parse, verify the signature, decapsulate, derive, and authenticate-decrypt, and SHALL reveal plaintext only after all checks pass. Success shows `SIGNATURE: VALID`, `GCM AUTH: VERIFIED`, `RECOVERED MESSAGE: HELLO`, and the recovered text SHALL come from decryption, never an echo.
6. Changing any prerequisite (message, parameter set, keys) SHALL invalidate dependent results.
7. THE flow SHALL support individual stages, one-click completion, pause/resume/step, replay, reset, and `0.5× / 1×` playback.

### Requirement 9: Tamper Challenge

**User Story:** As a judge, I want to see each security layer reject tampering for real.

#### Acceptance Criteria

1. Tamper targets SHALL be `message`, `signature`, `kem_ciphertext`, `aes_ciphertext`, and `signed_envelope`, always applied to a copy (`evaluateTamperOnDemoCopy`).
2. THE result SHALL report the failure layer accurately. Message, signature, and signed-envelope tampering fail at `signature`. A valid-length KEM ciphertext fails at `kem` (implicit-rejection mismatch, then downstream AES-GCM). AES ciphertext fails at `aes_gcm`. `envelope` is reserved for parse errors. IF signature verification stops the workflow, THEN THE UI SHALL NOT claim the AES layer also rejected.
3. Turning tamper off SHALL restore the verified original (`restoreUntamperedDemoResult`).
4. No failed verification SHALL ever reveal plaintext.

### Requirement 10: Mathematical Separation

**User Story:** As a learner, I want to know which values are real cryptography and which are toy math.

#### Acceptance Criteria

1. THE Playground SHALL never alter ML-KEM/ML-DSA parameters, keys, randomness, or authentication, and real crypto SHALL never import from it.
2. THE UI SHALL distinguish real outputs, public standardized parameters, conceptual stage animations, and actual toy calculations. Toy content SHALL be badged (`TOY LWE — EDUCATIONAL MODEL ONLY`, "TOY MODULAR ARITHMETIC").
3. THE cryptographic demo SHALL work even if no patch cables are configured.

### Requirement 11: Interactive Lattice

**User Story:** As a learner, I want to manipulate a lattice and see the math respond.

#### Acceptance Criteria

1. Clicking a node SHALL show its ID and integer and mathematical coordinates and highlight it. Selecting two nodes SHALL show their difference vector and Euclidean length.
2. Basis presets `orthogonal`, `skewed`, `shear` (bounded) and reset SHALL move nodes by `p = Bn`. THE UI SHALL distinguish a unimodular basis change from a transform that changes the lattice.
3. THE nearest displayed node to the query `t` SHALL minimize `‖Bn − t‖₂` over the 75 candidates with deterministic tie handling, and SHALL be labeled a finite-grid search, not general CVP.
4. THE query point SHALL be draggable on bounded planes and adjustable via HUD inputs. `OrbitControls` SHALL be disabled during the drag and restored on pointer up, cancel, or loss.
5. One explicit mapping (`mathToGltfPos`) SHALL convert math to model coordinates, with the verified inward Y-arrow direction.
6. WHEN the basis changes, THE INF_Rig SHALL hide the three baked edge groups and rebuild the 170 edges into one reusable line buffer, preserving node identities, and SHALL restore the baked edges when appropriate. It SHALL NOT rebuild geometry objects every frame.

### Requirement 12: Noise, Toy LWE & Polynomials

**User Story:** As a learner, I want hands-on lattice-crypto intuitions without fake crypto.

#### Acceptance Criteria

1. `INF_NOISE_DIAL` SHALL rotate about its verified glTF **local Z** axis through OFF/LOW/MED/HIGH detents, applying a bounded perturbation vector that SHALL be visualized (original query, vector, perturbed query, changed nearest node, amber particles).
2. Toy LWE SHALL compute `b = As + e (mod q)` with a small public matrix, educational secret, bounded error, and illustrative modulus. It SHALL allow noise on/off, reveal A, s, e, and the steps, and explain that ML-KEM uses module lattices over polynomial rings.
3. Polynomial arithmetic SHALL run in `Z_q[x] / (x⁴ + 1)` (add, multiply, negacyclic folding `x⁴ ≡ −1`, modular reduction), animated on the rollers as ENCODE → TRANSFORM → COMBINE → REDUCE, with each stage tied to the documented operation.
4. THE 16 matrix cells SHALL show a defined matrix or coefficient view, never random flashing. No intermediate coefficients SHALL be fabricated from the real library.

### Requirement 13: Modernized Hardware Interaction

**User Story:** As a user, I want the modern keyboard, rotors, capsule, and stamp to feel precise.

#### Acceptance Criteria

1. Modern keys SHALL depress 4.0 mm (`MODERN_KEY_TRAVEL_M`, Cherry MX), not the 12 mm typewriter travel. Key clicks and the physical keyboard SHALL update the message, animate the key, play foley, and light a single violet lamp. Backspace SHALL delete.
2. Keyboard input SHALL route only while ENIGMA ∞ is active and SHALL ignore form fields, contenteditable elements, and browser shortcuts. Escape SHALL cancel a pending patch.
3. Alphabetic lamps SHALL NOT be mapped to computation stages, and lamp output SHALL NOT be presented as real ciphertext. Dedicated indicators SHALL show stages.
4. `Rotor_0` (experience: Math Lab / ML-KEM / ML-DSA), `Rotor_1` (parameter set or lesson), and `Rotor_2` (valid operation) SHALL rotate about local X with detents, SHALL permit only valid combinations (`getValidOperationsForExperience`), and SHALL stay in sync with the HUD.
5. THE capsule SHALL run latch release → 24 mm travel → latch close → status, reflecting actual agreement. Reset SHALL restore it.
6. THE stamp SHALL perform an 18 mm stroke (prepare, descend, contact, hold, return) on successful signing. The valid/invalid LEDs SHALL reflect actual verification.
7. Rollers and their gears SHALL rotate coherently. Read-head sensors SHALL pulse per stage, with pause, step, resume, and reset.

### Requirement 14: Top-Right Patchbay

**User Story:** As a learner, I want patch cables that route meaningful math signals.

#### Acceptance Criteria

1. An Infinity-specific patchbay SHALL support socket selection, pending preview, magnetic snapping, connect/disconnect, stable arched cables, and at most 3 cables (`PATCH_MAX_CABLES`). Classic, II, and Q cables SHALL stay unchanged.
2. Baked `INF_PATCH_CABLE_01..03` and plugs SHALL be hidden while runtime cables are shown and restored on cleanup. The GLB SHALL NOT be modified.
3. Sockets SHALL map visibly to roles: sources A–I (operand A, operand B, noise), processors J–R (poly engine, matrix register, lattice bus), and sinks S–Z (math monitor, matrix cells, telemetry). Self-loops, same-role, source→source, and sink→sink routes SHALL be rejected with a reason.
4. THE patchbay SHALL provide default routes, guided presets, reset, and manual routing.

### Requirement 15: Four Live Displays

**User Story:** As a viewer, I want the approved screen artwork to show live, honest values.

#### Acceptance Criteria

1. THE displays SHALL be `INF_OPERATION_DISPLAY` 384×512, `INF_OUTPUT_DISPLAY` 384×256, `INF_MATRIX_DISPLAY` 512×256, and `INF_FRONT_TELEMETRY_DISPLAY` 768×192, following the Display Manifest.
2. Each SHALL draw the embedded artwork, mask only the documented rectangles, replace `map`/`emissiveMap` where originally bound, match `flipY`, offset, repeat, rotation, center, wrapping, and color space, and repaint only on relevant changes.
3. Operation: experience, algorithm, parameter set, operation, stage, progress, status, failure reason. Output: public sizes, fingerprints, agreement status (no secret), signature and auth results, tamper status. Matrix: toy matrix and vector values, lattice coordinates, distances, polynomial coefficients. Telemetry: message input, latest letter, operation, public ciphertext or signature preview, processing, verification and recovery status.
4. No display SHALL show raw keys, shared secrets, AES keystream, or recovered plaintext before verification and authentication succeed.

### Requirement 16: StrictMode, Materials & Transmission

**User Story:** As the maintainer, I want the rig to survive React 19 StrictMode remounts.

#### Acceptance Criteria

1. THE INF_Rig SHALL clone the cached scene, bind materials in `useEffect` (never `useMemo`), restore originals and dispose owned clones and `CanvasTexture`s on cleanup, and handle material arrays.
2. Lamps, 75 nodes, 16 cells, sensors, stage LEDs, rotor windows, station LEDs, match LED, capsule LED, signature LEDs, tamper LED, and noise indicators SHALL animate independently.
3. Transmission glass (`KHR_materials_transmission`) SHALL keep its approved look and be non-raycastable where non-interactive. Any runtime fallback SHALL be documented.

### Requirement 17: Data Flow, Store & Playback

**User Story:** As a presenter, I want animations driven by real results at a controllable pace.

#### Acceptance Criteria

1. Data pulses SHALL follow the Data Path Manifest. Public conduits SHALL carry only public keys, KEM ciphertext, message ciphertext, and signatures. Local agreement SHALL be shown as matching local outcomes. Anchors SHALL be resolved through live world transforms.
2. THE INF_Store SHALL hold public metadata and opaque handles only, plus a `runToken` so that stale async results never overwrite a reset or newer run.
3. Domain operations SHALL emit typed safe-metadata events (`PQC_*`, `PLAYGROUND_*`) with no secret bytes.
4. Operation completion SHALL be separate from playback (`FULL_PLAYBACK_STEPS`). Pause SHALL affect playback only. The visual narrative SHALL NOT jump ahead when async work finishes early.

### Requirement 18: Staging, Cameras & Guided Experiences

**User Story:** As a viewer, I want a family gallery and focused, HUD-clear views.

#### Acceptance Criteria

1. Four-machine staging SHALL derive from real bounds (`ENIGMA_INFINITY_X = +0.67`) without a second vertical offset.
2. Presets `infHero`, `infLattice`, `infPolynomial`, `infMatrix`, `infKeyStations`, `infSignature`, `infControls`, `infPatchbay`, `infTelemetry`, `infTopDown`, `familyOverview` SHALL be composed for 1440×900 with HUD panels open, and SHALL remain usable on smaller desktop and mobile (390×844) with collapse controls.
3. Three experiences SHALL be discoverable (Mathematics Lab, Key Establishment, Digital Signatures), and the four-stage demo SHALL be reachable from the main panel.
4. Scenarios A–G (`INFINITY_SCENARIOS`) SHALL use the tested engines: A Explore a Lattice, B Introduce Noise, C Mathematical Computation, D Establish a Shared Key, E Sign and Verify, F Complete Post-Quantum Message, G Tamper Challenge.
5. A live per-keystroke Cipher Stream mode MAY encrypt typed letters with AES-256-GCM under an agreed ML-KEM session, showing only public ciphertext-derived characters.
6. `InfinityExperimentPanel`, `InfinityInspector`, and `InfinityGuides` SHALL use progressive disclosure, violet accents, hover-driven concept tips, and non-color status cues.

### Requirement 19: Audio, Performance & Licensing

**User Story:** As a user, I want restrained instrument sounds and smooth rendering, with honest attribution.

#### Acceptance Criteria

1. THE Foley_Engine SHALL add `playModernKeySwitch`, `playEncoderDetent`, `playLatticePing`, `playNoiseBurst`, `playGearTick`, `playCapsuleSlide`, `playSignatureStamp`, `playVerifyChime`, `playTamperReject`, plus a patch snap, all mute-aware. A reduced-motion toggle SHALL be honored.
2. Windows settings, local Draco, and no CDN requests SHALL be preserved. Runtime cost (draw calls, transmission, four `CanvasTexture`s, dragging, repeated switching and reset, crypto durations) SHALL be profiled before adding a Web Worker or any dependency.
3. `THIRD_PARTY_NOTICES.md` SHALL include `@noble/post-quantum`, the Cherry MX keycap (MIT), MEH01 (MIT), the involute gear (CC0-1.0), and the baseline Enigma provenance, without claiming clearance the evidence does not support.

### Requirement 20: Verification

**User Story:** As the maintainer, I want standards-anchored tests and real browser acceptance.

#### Acceptance Criteria

1. `npm test` SHALL cover: published sizes and references; KATs on fixed seeds against `@noble/post-quantum@0.7.1`; malformed ML-KEM lengths; HKDF + AES seal/open with tampered AAD and truncated envelopes; complete `HELLO` and Unicode demos with zero raw secret bytes in public results; live-letter encryption; the lattice (75 nodes, 170 edges, axis mapping); `p = Bn`, determinants, differences, and nearest lookup; noise detents; modular and matrix arithmetic; negacyclic polynomials; Toy LWE; patch validation and the 3-cable limit; store scenarios, playback, tamper-on-copy, and invalidation; the GLB hash and 254 nodes; classification; and display rendering without secrets.
2. All earlier machine tests SHALL keep passing without being modified to hide regressions.
3. Browser acceptance at 1440×900 and 390×844 SHALL confirm all four GLBs load, no new console errors or failed requests, and every interaction, display, scenario, and regression listed in the Phase II brief.
