# Requirements Document — ENIGMA II (Generation I, `enigma_ii`)

## Introduction

ENIGMA II is the first modernization of the Classic ENIGMA ZK machine in the ENIGMA Evolution Workstation (Kiroween 2026, Resurrection category). It keeps the complete original Enigma enclosure and hardware and adds a compact, gold-accented AES-256-GCM instrument: a 14-indicator AES round row, a 4×4 GHASH authentication matrix, a removable key cartridge, and two live OLED displays. The cryptography is real Web Crypto AES-256-GCM with non-extractable CSPRNG keys. The rotors, plugboard, round row, and GHASH matrix are educational visualizations and never provide key entropy.

The work ran in two phases:

- **Phase I R2 (Blender):** baseline-inherited modeling, asset research, and construction. The R1 prototype (oversized chassis, cylindrical processor barrel, 43-key QWERTY) was rejected as a visual direction and archived.
- **Phase II R2 (application):** R3F integration, animation, audio, and AES-GCM behavior as a separate mode next to the Classic machine.

Related documents:

- Classic spec (behavior that must be preserved): #[[file:.kiro/specs/enigma-zk/requirements.md]]
- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §10, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Phase I / II source reports (local only, gitignored): `assets-src/machines/enigma_ii_phase1_r2/ENIGMA_II_R2_Phase_I_Report.md`, `ENIGMA_II_R2_Phase_II_Acceptance_Report.md`, `ENIGMA_II_R2_Interaction_Manifest.json`

**Hard deadline:** Friday, December 4, 2026, 2:00 PM PT (Saturday, December 5, 05:00 WIB).

## Glossary

| Term | Definition |
| --- | --- |
| **II_Codec** | `src/crypto/aesGcm.ts`: Web Crypto AES-256-GCM cartridge generation, encryption, decryption, and tamper helper. |
| **II_Store** | `src/store/useEnigmaIIStore.ts`: Zustand store for the cartridge, crypto results, AES/GHASH visual state machines, transport controls, and inherited hardware. |
| **II_Rig** | `src/scene/EnigmaIIRig.tsx`: loads `enigma_ii.glb`, binds meshes by exact name, animates hardware, and paints the OLED `CanvasTexture`s. |
| **II_Contract** | `src/scene/enigmaIIMeshContract.ts`: required names (83 baseline + 43 `II_*` = 126), exact-name classifier, ancestor resolver, validator. |
| **Cartridge** | `AesCartridge`: a non-extractable 256-bit AES-GCM `CryptoKey` with a random badge ID and a `usedNonces` set. |
| **Round_Row** | `II_AES_ROUND_01..14`: 14 gold indicators that visualize the AES-256 round schedule conceptually. |
| **GHASH_Matrix** | `II_GCM_CELL_01..16` + `II_GCM_AUTH_LED`: 4×4 gold cells that visualize GCM authentication. |
| **OLEDs** | `II_CIPHERTEXT_DISPLAY` and `II_AUTH_TAG_DISPLAY`, repainted at runtime through `CanvasTexture`. |
| **Baseline_Nodes** | The 83 Classic contract names (`Chassis_*`, `Rotor_0..2`, `Key_A..Z`, `Lamp_A..Z`, `Socket_A..Z`). |

---

## Requirements

### Requirement 1: Baseline-Inherited Industrial Design (Phase I)

**User Story:** As a judge, I want ENIGMA II to read instantly as the original Enigma with a restrained upgrade, so the generational story is believable.

#### Acceptance Criteria

1. THE Phase I model SHALL be built by importing `public/models/enigma_machine.glb` and SHALL preserve all 83 Baseline_Nodes with their original names, transforms, pivots, and hierarchy paths.
2. THE model SHALL preserve the walnut case, hinged lid, front flap, stepped deck, rotor hood, 26-key QWERTZ keyboard, 26-lamp lampboard, three rotors, selector hardware, and 26-socket front plugboard. It SHALL NOT replace the keyboard with a QWERTY layout, reduce the socket count, or remove the rotor hood.
3. THE overall envelope SHALL stay within 5% of the baseline (as built: `0.2800 × 0.4814 × 0.4493 m`, max deviation 0.009%).
4. THE AES core SHALL be a narrow recessed row of 14 independently addressable gold indicators on the upper deck, with no protruding barrel or processing tower.
5. THE GHASH module SHALL be a compact 4×4 matrix of 16 independently addressable gold cells under smoked glass with a brass bezel, placed near the right-side selector area.
6. THE key cartridge SHALL be a miniature removable metallic cartridge with an insertion slot, one status LED, and insert/eject anchors, placed near the right-side dual-knob area without removing original controls.
7. THE ciphertext and auth-tag displays SHALL be compact surfaces with clean `[0..1]` UV quads for runtime `CanvasTexture` replacement. The lid SHALL NOT become a screen.
8. THE inner lid SHALL keep the original plaque and badge and MAY add only a small AES-256-GCM schematic plate and nameplate.
9. Gold SHALL be used selectively (round indicators, GHASH cells, cartridge status, selector markings, nameplate accents, active lamp). Structural panels and keycaps SHALL NOT be gold.
10. New objects SHALL use the `II_` prefix. Original objects SHALL NOT be renamed.

### Requirement 2: Asset Research, Salvage & Licensing (Phase I)

**User Story:** As the maintainer, I want every external or salvaged component documented, so the public GLB can be redistributed safely.

#### Acceptance Criteria

1. BEFORE construction, THE Phase I work SHALL evaluate online sources for compact AES-processor, rotary selector, 4×4 matrix, cartridge, display, connector, and switch components, and SHALL record source, license, and redistribution rights in `ENIGMA_II_R2_Asset_Research.md`.
2. THE Phase I work SHALL salvage from R1 only components that fit the original dimensions (as built: four display, schematic, and nameplate textures).
3. WHERE no suitable licensed asset exists, THE component SHALL be generated procedurally in Blender.
4. THE R1 directory SHALL be preserved unmodified (now `assets-src/archive/enigma_ii_phase1/`).

### Requirement 3: Phase I Deliverables & Validation

**User Story:** As the integration engineer, I want a validated GLB and a machine-readable manifest, so Phase II never guesses names or pivots.

#### Acceptance Criteria

1. THE Phase I output SHALL include `ENIGMA_II_R2_Master.blend`, `ENIGMA_II_R2_Static.glb`, `ENIGMA_II_R2_Asset_Research.md`, `ENIGMA_II_R2_Interaction_Manifest.json`, `ENIGMA_II_R2_Phase_I_Report.md`, four studio renders, a side-by-side baseline comparison render, a component inventory, a material specification, and geometry/export statistics.
2. THE manifest SHALL map every inherited and new node and SHALL distinguish inherited from newly created components.
3. THE GLB SHALL be re-imported into a clean Blender scene and validated (as built: 163 objects, 160 meshes, 3 empties, 60,858 vertices, 76 materials, 1,044,332 B, Draco level 6).
4. THE model SHALL be exported glTF Y-up with the front facing +Z.

### Requirement 4: Runtime Asset & Mesh Contract

**User Story:** As a developer, I want ENIGMA II bound by exact names, so Blender revisions cannot silently break interaction.

#### Acceptance Criteria

1. THE runtime model SHALL be a byte-for-byte copy of `ENIGMA_II_R2_Static.glb` at `public/models/enigma_ii.glb`, copied only while the Vite dev server is stopped (Windows EBUSY / chokidar).
2. THE II_Rig SHALL load it with `useGLTF('/models/enigma_ii.glb', '/draco/')` and SHALL preload it.
3. THE II_Contract SHALL require exactly the 83 Baseline_Nodes plus 43 `II_*` names: `II_AES_ROUND_01..14`, `II_GCM_CELL_01..16`, `II_AES_CORE_HOUSING`, `II_GCM_HOUSING`, `II_GCM_AUTH_LED`, `II_KEY_CARTRIDGE`, `II_KEY_CARTRIDGE_SLOT`, `II_KEY_CARTRIDGE_LED`, `II_CIPHERTEXT_DISPLAY`, `II_AUTH_TAG_DISPLAY`, `II_OUTPUT_ANCHOR`, `II_KEY_INSERT_ANCHOR`, `II_KEY_EJECT_ANCHOR`, `II_LID_SCHEMATIC_PLATE`, `II_LID_NAMEPLATE`.
4. WHEN a pointer event hits a mesh, THE resolver SHALL walk up `parent` links and match exact regexes and an explicit `Set`. It SHALL NOT use broad `startsWith` matching, and SHALL reject out-of-range names such as `II_AES_ROUND_15`.
5. WHEN required nodes are missing in DEV, THE II_Rig SHALL log one `[EnigmaIIRig] Mesh contract incomplete` warning and SHALL NOT throw.

### Requirement 5: Side-by-Side Staging & Camera

**User Story:** As a viewer, I want ENIGMA II next to its ancestor at the same scale, so I can compare them directly.

#### Acceptance Criteria

1. THE scene SHALL stage ENIGMA II at the same 1.0 scale as the Classic machine, offset only along X. The current four-machine offset is `ENIGMA_II_X = -0.30`, which supersedes the Phase II two-machine offset of `+0.21`.
2. THE scene SHALL keep `PlugboardCables` world-anchored while the machine group carries the X offset.
3. THE scene SHALL provide the camera presets `overview`, `classic`, `enigmaII`, `rotors`, `plugboard`, `aesEngine`, and `ghash` with smooth transitions.
4. THE scene SHALL keep the Windows rendering settings (`EffectComposer multisampling={0} enableNormalPass={false}`, `Environment resolution={256} frames={1}`, `ContactShadows frames={1} resolution={256}`, ACESFilmic tone mapping, existing Bloom).

### Requirement 6: AES-256-GCM Cryptography

**User Story:** As a user, I want ENIGMA II to perform real authenticated encryption, so the demo is honest.

#### Acceptance Criteria

1. THE II_Codec SHALL generate keys only with `crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])`.
2. WHEN encrypting, THE II_Codec SHALL allocate a fresh 96-bit IV from `crypto.getRandomValues` and SHALL reject any IV already recorded in the Cartridge's `usedNonces`.
3. THE II_Codec SHALL use a 128-bit tag, SHALL bind optional AAD on encrypt and decrypt, and SHALL release plaintext only after tag verification succeeds.
4. IF plaintext is empty or larger than `AES_GCM_MAX_PLAINTEXT_BYTES` (65,536 UTF-8 bytes), THEN THE II_Codec SHALL reject it.
5. IF the tag, ciphertext, AAD, or Cartridge is wrong, THEN decryption SHALL fail and THE II_Store SHALL set `authStatus = 'REJECTED'` with a non-secret error message.
6. THE rotor positions, plugboard pairs, keyboard input, and visual sequences SHALL NOT feed key, IV, or AAD material.
7. THE II_Codec SHALL never call `exportKey` and SHALL never log key material, plaintext, or decrypted output.

### Requirement 7: Key Cartridge Lifecycle

**User Story:** As a user, I want to insert and eject a physical key cartridge, so key management feels tangible.

#### Acceptance Criteria

1. WHEN the user inserts the cartridge, THE II_Store SHALL reuse the existing Cartridge or generate one if none exists, set `keyCartridgeStatus = 'LOCKED_READY'`, and show the badge ID (`KEY-XXXX-XXXX`).
2. WHEN the user ejects the cartridge, THE II_Store SHALL set `keyInserted = false` and `EJECTED`. WHILE ejected, decryption SHALL be refused with `REJECTED` and a GHASH failure. Re-inserting restores the same key, so the earlier ciphertext decrypts again.
3. WHEN the user rotates the cartridge, THE II_Store SHALL replace it with a newly generated Cartridge and clear the previous ciphertext, IV, tag, and decrypted output.
4. THE II_Rig SHALL slide `II_KEY_CARTRIDGE` between `II_KEY_EJECT_ANCHOR` and `II_KEY_INSERT_ANCHOR` and light `II_KEY_CARTRIDGE_LED` according to status.

### Requirement 8: AES Round Visualization

**User Story:** As a learner, I want to watch the AES-256 round schedule, so I understand the structure of the cipher.

#### Acceptance Criteria

1. THE II_Store SHALL expose `aesSystemBoot`, `aesRoundHighlight`, `aesRoundSequence`, `aesRoundPause`, `aesRoundStep`, and `aesRoundReset`.
2. THE sequence SHALL follow the AES-256 schedule: initial AddRoundKey (round 0), rounds 1–13 (SubBytes → ShiftRows → MixColumns → AddRoundKey), and final round 14 without MixColumns (`AesPhase`: `ADD_ROUND_KEY_0`, `ROUNDS_1_13`, `FINAL_ROUND_14_NO_MIX`).
3. THE round labels SHALL say "Conceptual", because Web Crypto does not expose internal round state.
4. THE II_Rig SHALL light `II_AES_ROUND_01..14` sequentially with compact gold illumination and SHALL NOT animate a barrel.

### Requirement 9: GHASH Visualization

**User Story:** As a learner, I want to see authentication succeed or fail, so the role of the GCM tag is clear.

#### Acceptance Criteria

1. THE II_Store SHALL expose `ghashActivate`, `ghashCellSequence`, `ghashAuthSuccess`, `ghashAuthFailure`, and `ghashReset`.
2. WHEN encryption or verified decryption completes, THE GHASH_Matrix SHALL sequence all 16 cells in restrained gold and finish in the success color.
3. WHEN authentication fails, THE GHASH_Matrix SHALL finish in the failure color and THE Foley_Engine SHALL play the rejection sound.

### Requirement 10: Live OLED Displays

**User Story:** As a viewer, I want the ciphertext and tag shown on the machine itself, so the output feels physical.

#### Acceptance Criteria

1. THE II_Rig SHALL repaint `II_CIPHERTEXT_DISPLAY` and `II_AUTH_TAG_DISPLAY` through `CanvasTexture` whenever `ciphertextHex` or `authTagHex` changes.
2. THE displays SHALL show public values only (ciphertext hex, tag hex) and SHALL NOT show key bytes or plaintext.
3. THE II_Rig SHALL clone display materials in `useEffect`, restore the originals on cleanup, and dispose clones and textures (StrictMode-safe).

### Requirement 11: Transport Controls

**User Story:** As a presenter, I want RUN, PAUSE, STEP, RESET, and Replay, so I can narrate the sequence.

#### Acceptance Criteria

1. THE II_Store SHALL expose `runEncrypt`, `runDecrypt`, `runTamperTest`, `replaySequence`, `pauseSequence`, `stepSequence`, and `resetAll`. IF the user runs a tamper test or decrypt before encrypting, THEN THE II_Store SHALL show a guidance error instead of failing silently.
2. WHEN `runTamperTest` runs, THE II_Store SHALL decrypt a `tamperLastByte()` copy and SHALL show `REJECTED` while keeping the original ciphertext intact.
3. WHEN `resetAll` runs, THE II_Store SHALL clear the AES/GHASH timers and visual state, the auth status, decrypted output, error, and lamp/key state. The current Cartridge and last ciphertext are kept, so the user can replay or decrypt again.
4. THE store SHALL guard timers so that a reset or newer run cannot be overwritten by a stale timer.

### Requirement 12: Inherited Hardware as Educational Controls

**User Story:** As a user, I want the original keys, lamps, rotors, and plugboard to keep working, so the heritage stays tactile.

#### Acceptance Criteria

1. THE rotors SHALL act as educational selectors: `Rotor_0` operation, `Rotor_1` input/data, `Rotor_2` inspection/visualization (`rotorRoles`). They SHALL NOT be AES key entropy.
2. WHEN the user presses a key (3D click or keyboard while ENIGMA II is active), THE II_Store SHALL animate the key and light one lamp from the educational Enigma trace. The lamp output SHALL NOT be presented as AES ciphertext.
3. THE plugboard SHALL keep the 26 physical sockets and up to 5 Verlet cables (`PlugboardCables`).
4. Keyboard routing SHALL go to ENIGMA II only when `activeMachine === 'enigma_ii'` and SHALL ignore form fields, modifier keys, and repeats.

### Requirement 13: Procedural Audio

**User Story:** As a user, I want subtle mechanical sounds, so the instrument feels alive.

#### Acceptance Criteria

1. THE Foley_Engine SHALL provide `playAesBoot`, `playAesRoundTick`, `playGhashConfirm`, `playCartridgeInsert`, `playAuthSuccess`, and `playAuthReject` using Web Audio only, with no audio files.
2. ALL ENIGMA II sounds SHALL respect the global mute.

### Requirement 14: Independence from Classic ENIGMA ZK

**User Story:** As the maintainer, I want ENIGMA II added without changing the Classic workflow, so existing links keep working.

#### Acceptance Criteria

1. THE Classic `src/crypto/zk.ts`, `src/enigma/engine.ts`, `#v1.` hash format, passphrase behavior, and Classic HUD SHALL remain unchanged.
2. ENIGMA II SHALL be a separate mode with its own store. It SHALL NOT replace the ZK workflow.
3. ENIGMA II SHALL never write to the URL, `localStorage`, `sessionStorage`, or any other storage.

### Requirement 15: Verification

**User Story:** As the maintainer, I want automated and visual checks, so regressions are caught.

#### Acceptance Criteria

1. `npm test` SHALL cover AES-GCM round-trip with AAD, unique IV allocation, rejection of tampered tag/ciphertext/AAD/wrong key, plaintext bounds, and the II_Contract resolver and validator.
2. `npm run verify:scene` and `npm run build` SHALL pass.
3. Live browser inspection SHALL confirm that both GLBs load with HTTP 200, all `II_*` controls are clickable, all 14 rounds and 16 cells animate, displays update, tamper is rejected, cables work, and Classic interactions still work.
