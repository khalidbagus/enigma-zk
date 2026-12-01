# Requirements Document — Enigma ZK

## Introduction

Enigma ZK resurrects the WWII Enigma I / M3 cipher machine as an interactive 3D Zero-Knowledge Secret Sharer for `.env` files, API keys, and sensitive notes (Kiroween 2026, Category: **Resurrection**). The 3D mechanism is the user interface: rotors turn, keys depress, lamps glow, and plugboard cables sag physically. Underneath, the machine's initial setup (rotor order, start positions, plugboard pairs) plus an optional passphrase becomes the key factor for modern authenticated encryption (`PBKDF2-SHA256` → `AES-256-GCM`). Ciphertext travels only inside the URL hash fragment (`#v1.<base64url>`). Everything runs 100% client-side, with procedurally synthesized Web Audio foley and no external audio assets.

The source of truth is the project specification:

#[[file:docs/SPEC.md]]

Where this document and `docs/SPEC.md` disagree, `docs/SPEC.md` wins. Raise the conflict instead of silently picking one.

**Scope:** these requirements cover the Classic machine (Gen 0, `classic`) only. The project has since grown into the four-machine ENIGMA Evolution Workstation. ENIGMA II (AES-256-GCM), ENIGMA Q (BB84), and ENIGMA ∞ (ML-KEM / ML-DSA) have their own specs in `.kiro/specs/enigma-ii/`, `.kiro/specs/enigma-q/`, and `.kiro/specs/enigma-infinity/`. Their requirements include not regressing anything specified here.

**Hard deadline:** Friday, December 4, 2026, 2:00 PM PT (Saturday, December 5, 05:00 WIB).

## Glossary

| Term | Definition |
| --- | --- |
| **ZK_Codec** | `src/crypto/zk.ts`: compression, KDF, AES-GCM, wire format, and `#v1.` codec. It canonicalizes keys through `canonicalizeMachineKey` / `validateMachineConfig`, exported by `src/enigma/engine.ts`. |
| **Enigma_Engine** | `src/enigma/engine.ts`: pure Enigma I / M3 simulation (stepping, signal path, plugboard). |
| **Enigma_Store** | `src/store/useEnigmaStore.ts`: Zustand store bridging HUD, crypto, audio, and 3D rig. |
| **Enigma_Rig** | `src/scene/EnigmaRig.tsx`: binds animation, materials, and raycasts to meshes by exact name. |
| **Mesh_Contract** | `src/scene/meshContract.ts`: required node names, physical constants, and dev-mode validator. |
| **Procedural_Machine** | `src/scene/ProceduralEnigma.tsx`: Three.js machine built in code that satisfies the Mesh_Contract. |
| **Foley_Engine** | `src/audio/foley.ts`: Web Audio synthesizer for all sound effects. |
| **HUD** | The dark-glass overlay (`Hud`, `EncryptPanel`, `DecryptPanel`, `ZkInspector`). |
| **MachineKeyConfig** | `{ rotors, positions, plugboard }` as defined in SPEC.md §3.1. |
| **Canonical_Key** | Deterministic string `ENIGMA-ZK-V1\|R:…\|P:…\|S:…` derived from a MachineKeyConfig. |
| **keyConfig** | The configured MachineKeyConfig used as the cryptographic key factor. |
| **livePositions** | Rotor letters as they advance during live typing or replay. Never used as key material. |
| **ZK_Link** | Full shareable URL whose fragment is `#v1.<base64url>`. |
| **Letter** | Uppercase `A`–`Z`, index `0..25`. |

---

## Requirements

### Requirement 1: Mechanical Key-Factor Canonicalization

**User Story:** As a sender, I want the machine setup I dial to act as a deterministic key, so the recipient can reproduce it exactly by dialing the same physical setup.

#### Acceptance Criteria

1. WHEN a MachineKeyConfig is canonicalized, THE ZK_Codec SHALL produce exactly `ENIGMA-ZK-V1|R:${rotors.join('-')}|P:${positions.join('')}|S:${plugboardCanonical}`.
2. IF `rotors` does not contain exactly 3 distinct values from `I`, `II`, `III`, `IV`, `V`, THEN THE ZK_Codec SHALL reject the config with a descriptive validation error and SHALL NOT derive a key.
3. IF `positions` does not contain exactly 3 uppercase `A`–`Z` letters, THEN THE ZK_Codec SHALL reject the config with a descriptive validation error.
4. IF `plugboard` contains more than 5 pairs, a self-loop (`a === b`), or any letter used more than once, THEN THE ZK_Codec SHALL reject the config with a descriptive validation error.
5. WHEN canonicalizing the plugboard, THE ZK_Codec SHALL sort each pair alphabetically (`['M','A']` → `AM`), sort pairs lexicographically, and join them with `,`.
6. WHEN the plugboard is empty, THE ZK_Codec SHALL emit `S:NONE`.
7. WHEN two configs differ only in plugboard pair order or in-pair order, THE ZK_Codec SHALL produce identical Canonical_Key strings (e.g. `[['M','A'],['T','B']]` ≡ `[['B','T'],['A','M']]` → `S:AM,BT`).
8. THE ZK_Codec SHALL use the same canonical format in every code path (KDF input, AAD, Inspector). No locale-dependent, whitespace-variant, or alternate serializations are allowed.

### Requirement 2: Plaintext Bounds & Compression

**User Story:** As a sender, I want large secrets to be handled safely and compactly, so links stay shareable and hostile payloads cannot crash the recipient's browser.

#### Acceptance Criteria

1. WHEN encrypting, THE ZK_Codec SHALL measure plaintext size as UTF-8 byte length (via `TextEncoder`), not JavaScript string length.
2. IF the UTF-8 plaintext exceeds `65_536` bytes, THEN THE ZK_Codec SHALL reject it with an error that names the 64 KiB limit, before any compression or key derivation.
3. WHEN encrypting, THE ZK_Codec SHALL compress the UTF-8 bytes with `fflate` deflate at `level: 6` before encryption.
4. WHEN decrypting, THE ZK_Codec SHALL inflate the decrypted bytes with an output cap of `1_048_576` bytes.
5. IF inflated output would exceed `1_048_576` bytes, THEN THE ZK_Codec SHALL abort inflation as soon as the cap is crossed (without first inflating the full payload) and fail with a "1 MiB safety limit" error.
6. WHEN the generated `#v1.` hash exceeds `8_000` characters, THE HUD SHALL show a non-blocking warning about URL length limits in messaging apps and browsers, and SHALL still produce the link.

### Requirement 3: Key Derivation (PBKDF2-SHA256)

**User Story:** As a sender, I want the key to be derived with a slow, salted KDF, so a weak passphrase or guessable machine setup is expensive to brute-force.

#### Acceptance Criteria

1. THE ZK_Codec SHALL derive keys with PBKDF2 using SHA-256 and exactly `250_000` iterations (`PBKDF2_ITERATIONS`).
2. WHEN encrypting, THE ZK_Codec SHALL generate a fresh 16-byte salt with `crypto.getRandomValues`.
3. THE ZK_Codec SHALL use the UTF-8 bytes of `${passphrase}\x00${canonicalKey}` as input key material.
4. WHERE no passphrase is supplied, THE ZK_Codec SHALL use the empty string, so the IKM is `\x00${canonicalKey}` and the mechanical config alone is the key factor.
5. THE ZK_Codec SHALL derive a non-extractable 256-bit `AES-GCM` `CryptoKey` restricted to `['encrypt']` for encryption and `['decrypt']` for decryption.

### Requirement 4: Authenticated Encryption (AES-256-GCM with AAD)

**User Story:** As a recipient, I want any tampering or wrong setup to be detected, so I never see corrupted or forged plaintext.

#### Acceptance Criteria

1. WHEN encrypting, THE ZK_Codec SHALL generate a fresh 12-byte IV with `crypto.getRandomValues` for every encryption, never reusing an IV.
2. THE ZK_Codec SHALL pass the UTF-8 bytes of `v1|${canonicalKey}` as `additionalData` on both encrypt and decrypt.
3. THE ZK_Codec SHALL use a 128-bit GCM authentication tag appended to the ciphertext (`ciphertext || tag`).
4. IF any byte of the salt, IV, ciphertext, or tag is modified, THEN decryption SHALL fail AES-GCM authentication and surface the authentication-failure message (Requirement 6.2).
5. IF any rotor ID, start position, plugboard pair, or the passphrase differs from the sender's, THEN decryption SHALL fail AES-GCM authentication and surface the authentication-failure message (Requirement 6.2).

### Requirement 5: Wire Format & URL Hash Transport

**User Story:** As a sender, I want one copy-pasteable link that carries the encrypted secret, so I can share it over any chat app without a server.

#### Acceptance Criteria

1. THE ZK_Codec SHALL lay out the binary payload as `version (1 B = 0x01) | salt (16 B) | iv (12 B) | ciphertext+tag (N B)`, at offsets `0`, `1`, `17`, `29`.
2. THE ZK_Codec SHALL encode the payload with RFC 4648 §5 Base64url (`+`→`-`, `/`→`_`, no `=` padding).
3. THE ZK_Codec SHALL format the hash as `#v1.<base64url>`.
4. IF a hash lacks the exact `#v1.` prefix, THEN THE ZK_Codec SHALL fail with an "Invalid Enigma ZK link" / "Malformed base64url payload" error.
5. IF the Base64url body contains characters outside `[A-Za-z0-9_-]` or has an impossible length (`len % 4 === 1`), THEN THE ZK_Codec SHALL fail with an "Invalid Enigma ZK link" / "Malformed base64url payload" error.
6. IF the decoded payload is shorter than `45` bytes (1 + 16 + 12 + 16-byte tag), THEN THE ZK_Codec SHALL fail with a "truncated payload" error.
7. IF the version byte is not `0x01`, THEN THE ZK_Codec SHALL fail with an "Unsupported payload version" error.
8. WHEN the user clicks "Encrypt & Copy ZK Link", THE HUD SHALL write the hash to `window.location.hash` with `history.replaceState` and copy the full URL (origin + path + hash) to the clipboard.

### Requirement 6: Decryption Outcome & Error Feedback

**User Story:** As a recipient, I want clear feedback when unlocking fails, so I know whether to re-dial the machine or ask for a new link.

#### Acceptance Criteria

1. WHEN decryption succeeds, THE HUD SHALL show the plaintext, offer a one-click "Copy Decrypted Secret" action, and THE Foley_Engine SHALL play `playUnlockChime()`.
2. IF AES-GCM decryption fails (Web Crypto `OperationError`), THEN THE HUD SHALL show exactly: *"Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match."*
3. IF the link is malformed, truncated, or an unsupported version, THEN THE HUD SHALL show a distinct "invalid link" message that is separate from the authentication-failure message.
4. WHILE key derivation and decryption are running, THE Enigma_Store SHALL set `isProcessing = true` and THE HUD SHALL disable the Unlock and Encrypt CTAs.
5. THE ZK_Codec SHALL NOT include plaintext, passphrase, IKM, or key bytes in any error message, thrown error, or log.

### Requirement 7: Zero Persistence & Zero Network Leakage

**User Story:** As a security-conscious user, I want proof that my secret never leaves my browser, so I can trust the tool with production credentials.

#### Acceptance Criteria

1. THE application SHALL perform all cryptography with the browser-native Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`) and SHALL NOT use JavaScript crypto libraries or `Math.random` for any security value.
2. THE application SHALL NOT write plaintext, passphrase, keyConfig, Canonical_Key, derived keys, or ciphertext to `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or URL query parameters.
3. THE application SHALL carry the encrypted payload only in the URL hash fragment.
4. THE application SHALL NOT make runtime requests to any cross-origin host. This covers analytics, CDN fonts, CDN Draco decoders, CDN HDR environments, and error reporting.
5. THE Enigma_Store SHALL NOT use Zustand `persist` middleware or any equivalent persistence.
6. THE application SHALL NOT log plaintext, passphrase, IKM, or derived-key material to the console in any build mode.

### Requirement 8: Zero-Knowledge Inspector Telemetry

**User Story:** As a hackathon judge, I want to see the cryptographic internals live, so I can verify the zero-knowledge claims myself.

#### Acceptance Criteria

1. WHEN encryption or decryption completes, THE ZK_Codec SHALL return a `ZkTelemetry` object with `version: 1`, `saltHex` (32 lowercase hex chars), `ivHex` (24 lowercase hex chars), `canonicalKey`, `ciphertextHex` (lowercase), `plaintextBytes`, `compressedBytes`, `urlLength`, and `iterations: 250000`.
2. THE ZK_Inspector SHALL be collapsible, controlled by `isInspectorOpen`, and SHALL display Canonical Mechanical Key, PBKDF2 Iterations (250,000), Salt (Hex), IV (Hex), Compressed / Plaintext Bytes, URL Hash Length, and Ciphertext + Auth Tag (Hex).
3. THE `ZkTelemetry` object SHALL NOT contain plaintext, passphrase, IKM, or derived-key bytes.
4. WHEN `ciphertextHex` exceeds the display budget, THE ZK_Inspector SHALL keep its layout fixed by showing the value in a height-capped scroll area or a truncated preview.

### Requirement 9: Historical Enigma I / M3 Wiring & Signal Path

**User Story:** As a cipher enthusiast, I want the simulated machine to behave exactly like a real Enigma I, so the resurrection is authentic.

#### Acceptance Criteria

1. THE Enigma_Engine SHALL use the historical wirings and notches for Rotors I–V (`Q`, `E`, `V`, `J`, `Z`) and Reflector UKW-B, exactly as in SPEC.md §4.1.
2. THE Enigma_Engine SHALL fix the ring setting (Ringstellung) at `A` for all rotors.
3. WHEN an `A`–`Z` key is pressed, THE Enigma_Engine SHALL step the rotors first and then route the signal: plugboard → Rotor_2 → Rotor_1 → Rotor_0 → UKW-B → Rotor_0⁻¹ → Rotor_1⁻¹ → Rotor_2⁻¹ → plugboard.
4. THE Enigma_Engine SHALL use the forward transform `((wiring[(idx + p) % 26] - p) + 26) % 26` and the reverse transform `((inverseWiring[(idx + p) % 26] - p) + 26) % 26`.
5. THE Enigma_Engine SHALL never map a letter to itself.
6. WHEN typing `AAAAA` with rotors `I-II-III`, positions `AAA`, no plugboard, and UKW-B, THE Enigma_Engine SHALL output `BDZGO`.
7. WHEN a ciphertext is fed back through a machine with identical initial settings, THE Enigma_Engine SHALL return the original `A`–`Z` text (reciprocity).
8. THE Enigma_Engine SHALL be pure TypeScript with no DOM, Three.js, React, or Zustand imports.

### Requirement 10: Rotor Stepping & Double-Stepping Anomaly

**User Story:** As a cipher enthusiast, I want to see the famous double-step on the 3D rotors, so the mechanical quirk is faithfully reproduced.

#### Acceptance Criteria

1. WHEN an `A`–`Z` key is pressed and the middle rotor is at its notch, THE Enigma_Engine SHALL advance both the left and middle rotors (double-step).
2. WHEN an `A`–`Z` key is pressed and the middle rotor is not at its notch but the right rotor is, THE Enigma_Engine SHALL advance the middle rotor.
3. WHEN an `A`–`Z` key is pressed, THE Enigma_Engine SHALL always advance the right rotor.
4. WHEN three keys are pressed with rotors `I-II-III` starting at `A-D-U`, THE Enigma_Engine SHALL produce positions `A-D-V`, then `A-E-W`, then `B-F-X`.
5. WHEN a non-`A`–`Z` character is processed, THE Enigma_Engine SHALL NOT step any rotor or produce a lamp letter.
6. THE Enigma_Engine SHALL report which rotor slots stepped on each keypress, so the Enigma_Rig and Foley_Engine can animate and sound only those rotors.

### Requirement 11: Plugboard Reciprocity & Pairing

**User Story:** As a user, I want to patch plugboard cables by clicking two sockets, so I can configure swaps the way a WWII operator did.

#### Acceptance Criteria

1. THE Enigma_Engine SHALL build a symmetric plugboard map, so if `A↔M` then `map[A] = M` and `map[M] = A`, and every unpatched letter maps to itself.
2. WHEN a user clicks a free socket while `pendingPlugSocket` is `null`, THE Enigma_Store SHALL set `pendingPlugSocket` to that letter.
3. WHEN a user clicks a second free socket while `pendingPlugSocket` is set, THE Enigma_Store SHALL add the pair to `keyConfig.plugboard`, clear `pendingPlugSocket`, and THE Foley_Engine SHALL play `playPlugSnap()`.
4. WHEN a user clicks the pending socket again, THE Enigma_Store SHALL cancel the pending selection.
5. WHEN a user clicks a socket that is already patched, THE Enigma_Store SHALL remove that pair.
6. IF 5 pairs already exist and the user tries to add a sixth, THEN THE Enigma_Store SHALL reject the action and THE HUD SHALL show a brief non-blocking notice.
7. WHEN the plugboard changes, THE Enigma_Store SHALL clear any stale `generatedUrl` and `telemetry` that were produced with the previous key.

### Requirement 12: Key State vs. Live Simulation State

**User Story:** As a sender, I want typing and replay animations to never silently change my shareable key, so the recipient can always decrypt.

#### Acceptance Criteria

1. THE Enigma_Store SHALL keep `keyConfig.positions` (key factor) separate from `livePositions` (animation state).
2. WHEN a physical key is pressed or Auto-Type Replay advances, THE Enigma_Store SHALL update only `livePositions`, never `keyConfig`.
3. WHEN the user activates "Sync/Reset to Key Position", THE Enigma_Store SHALL set `livePositions` equal to `keyConfig.positions`.
4. WHEN the user adjusts a rotor start position in setup/dial mode (`setKeyPosition`, `stepKeyPosition`), THE Enigma_Store SHALL update both `keyConfig.positions` and `livePositions`. WHEN the user changes a rotor wheel (`setRotorId`), THE Enigma_Store SHALL update `keyConfig.rotors`. If that wheel is already in another slot, the two slots swap so all rotors stay distinct.
5. WHILE `livePositions` differs from `keyConfig.positions`, THE HUD SHALL show the Sync/Reset badge in a highlighted "out of sync" state.
6. THE ZK_Codec SHALL only ever receive `keyConfig`, never `livePositions`, as key material.

### Requirement 13: 3D Machine & Blender ↔ Three.js Mesh Contract

**User Story:** As a 3D artist, I want a strict naming contract, so I can drop in a Blender `.glb` and have it animate with no code changes.

#### Acceptance Criteria

1. THE Mesh_Contract SHALL export the exact, case-sensitive list of 83 required node names: `Chassis_Wood`, `Chassis_TopPlate`, `Rotor_0`, `Rotor_1`, `Rotor_2`, `Key_A`…`Key_Z`, `Lamp_A`…`Lamp_Z`, `Socket_A`…`Socket_Z`.
2. THE Procedural_Machine SHALL create every Mesh_Contract node with exactly those names.
3. WHEN a scene mounts in development mode, THE Mesh_Contract validator SHALL check every required name and log each missing node by exact name in one grouped console report.
4. THE Enigma_Rig SHALL bind animations, materials, and raycasts strictly by Mesh_Contract node name, never by child index or traversal order.
5. THE scene SHALL use metric scale (`1 unit = 1 m`), center the machine at the origin, point the front panel and plugboard toward `+Z`, and use `+Y` as up, with an envelope of about `0.28 m W × 0.15 m H × 0.34 m D`.

### Requirement 14: Authentic QWERTZ Physical Layout

**User Story:** As a cipher enthusiast, I want the keyboard, lampboard, and plugboard in the historical layout, so the machine looks right.

#### Acceptance Criteria

1. THE Procedural_Machine SHALL lay out `Key_*`, `Lamp_*`, and `Socket_*` in three rows: `Q W E R T Z U I O` (9), `A S D F G H J K` (8), `P Y X C V B N M L` (9).
2. THE Mesh_Contract SHALL export these rows as a single shared constant consumed by the Procedural_Machine and the HUD dialing guide.

### Requirement 15: Interactive Rotors, Keys & Lamps

**User Story:** As a user, I want to press keys and watch rotors turn and lamps light, so the machine feels physical and tactile.

#### Acceptance Criteria

1. WHEN a `Key_<L>` mesh is clicked (pointer down), THE Enigma_Rig SHALL call `pressPhysicalKey(L)`.
2. WHEN a physical keyboard `A`–`Z` key is pressed while focus is not in a text input, textarea, or contenteditable element, THE application SHALL call `pressPhysicalKey(L)`.
3. WHEN `pressedKey` is `L`, THE Enigma_Rig SHALL translate `Key_<L>` along local `-Y` by `0.008` m from its rest position, and SHALL spring it back when released.
4. WHEN a rotor slot steps, THE Enigma_Rig SHALL rotate `Rotor_<i>` around its local X-axis by `2π/26` radians per step, animated smoothly along the shortest angular path (so `Z → A` moves one step forward), with rotation `0` showing letter `A` upright.
5. WHEN `activeLamp` is `L`, THE Enigma_Rig SHALL drive `Lamp_<L>` `material.emissive` to `#ffb84d` and `emissiveIntensity` from `0.0` toward `4.0`, and SHALL fade it back to `0.0` when cleared.
6. THE Enigma_Rig SHALL give each `Lamp_*` its own material instance, so lighting one lamp never lights another.
7. THE EnigmaScene SHALL render Bloom with `luminanceThreshold={1.0}`, so only emissive lamps bloom.
8. WHEN a key press produces output, THE Foley_Engine SHALL play `playKeyClack()`, `playRotorRatchet(steppedCount)`, and `playLampRelay()`.
9. THE HUD SHALL provide camera presets `overview`, `rotors`, and `plugboard` that tween the camera smoothly, with OrbitControls clamped to sensible distances and angles.

### Requirement 16: Dynamic Plugboard Cables

**User Story:** As a user, I want patch cables that sag realistically between sockets, so the plugboard looks physically wired.

#### Acceptance Criteria

1. THE PlugboardCables component SHALL render one cable per plugboard pair between the world positions of `Socket_<A>` and `Socket_<B>`.
2. THE PlugboardCables component SHALL build each cable from a `CatmullRomCurve3` and `TubeGeometry` whose midpoint sags along `-Y` and clears the panel along `+Z`.
3. THE PlugboardCables component SHALL render at most 5 cables, each in a distinct high-contrast color.
4. WHEN a pair is removed, THE PlugboardCables component SHALL dispose of that cable's geometry and material.
5. WHILE `pendingPlugSocket` is set, THE Enigma_Rig SHALL visually highlight that socket.
6. Cables SHALL be generated in Three.js only and SHALL NOT be modeled in Blender.

### Requirement 17: GLB Loading & Non-Blocking Procedural Fallback

**User Story:** As a user, I want the machine to appear instantly even if the Blender model is missing or broken, so the demo never fails.

#### Acceptance Criteria

1. WHEN the scene mounts, THE Enigma_Rig SHALL render the Procedural_Machine immediately and attempt to load `/models/enigma_machine.glb` in the background.
2. WHEN the GLB loads and passes Mesh_Contract validation, THE Enigma_Rig SHALL swap to the GLB without losing store state.
3. IF the GLB is absent, fails to parse, or fails Mesh_Contract validation, THEN THE Enigma_Rig SHALL keep the Procedural_Machine, log the reason once, and SHALL NOT show an error to the user.
4. WHERE the GLB uses Draco compression, THE application SHALL load the Draco decoder from a same-origin path (e.g. `/draco/`) and SHALL NOT use the default CDN decoder.

### Requirement 18: Procedural Web Audio Foley

**User Story:** As a user, I want satisfying mechanical sounds without heavy audio downloads, so the machine feels alive and loads fast.

#### Acceptance Criteria

1. THE Foley_Engine SHALL synthesize all sounds with Web Audio nodes (oscillators, noise buffers, filters, envelopes) and THE repository SHALL contain no `.mp3`, `.wav`, `.ogg`, or other audio asset files.
2. THE Foley_Engine SHALL create the `AudioContext` lazily and resume it on the first user gesture (click or keydown).
3. WHILE `isMuted` is `true`, THE Foley_Engine SHALL play no sound.
4. THE Foley_Engine SHALL expose `playKeyClack()`, `playRotorRatchet(steps?: number)`, `playPlugSnap()`, `playLampRelay()`, and `playUnlockChime()` with the timbres described in SPEC.md §6.
5. IF Web Audio is unavailable or the context cannot be created, THEN THE Foley_Engine SHALL become a silent no-op without throwing.
6. THE Foley_Engine SHALL disconnect short-lived nodes after playback to avoid audio graph leaks during long replays.

### Requirement 19: Dark-Glass HUD Top Bar

**User Story:** As a user, I want a minimal control bar, so I can switch modes and views without the UI hiding the machine.

#### Acceptance Criteria

1. THE Hud SHALL display the brand mark **ENIGMA ZK**, an Encrypt/Decrypt mode toggle, camera presets (Overview, Rotors, Plugboard), the Sync/Reset rotor badge, a Mute button, and a ZK Inspector toggle.
2. THE HUD SHALL use a dark translucent glass style (backdrop blur, low-opacity borders) and leave the 3D machine as the visual focus.
3. THE HUD SHALL give every icon-only button an accessible name (`aria-label`) and a visible keyboard focus style.

### Requirement 20: Encrypt Mode

**User Story:** As a sender, I want to paste a secret, dial the machine, and get a link in one click.

#### Acceptance Criteria

1. THE EncryptPanel SHALL provide a secret textarea, an optional passphrase input (`type="password"`, `autocomplete="off"`), a compact key summary (Rotors, Start Pos, Plugboard Pairs), quick rotor selectors, and a Sync-to-Key button.
2. WHEN the user clicks "Paste `.env` Demo", THE Enigma_Store SHALL fill `plaintextInput` with a clearly fake sample `.env` (no real credentials).
3. WHEN the user clicks "Encrypt & Copy ZK Link", THE Enigma_Store SHALL call the ZK_Codec with `keyConfig` and `passphrase`, store `generatedUrl` and `telemetry`, update the URL hash, and copy the full URL to the clipboard.
4. IF clipboard write fails, THEN THE EncryptPanel SHALL show the link in a selectable read-only field with a manual copy hint.
5. IF the plaintext exceeds 64 KiB, THEN THE EncryptPanel SHALL show the size error and SHALL NOT start encryption.
6. WHEN the plaintext is empty, THE EncryptPanel SHALL disable the Encrypt CTA.

### Requirement 21: Decrypt Mode

**User Story:** As a recipient, I want the app to recognize a ZK link and guide me through dialing the key.

#### Acceptance Criteria

1. WHEN the page loads with `window.location.hash` starting with `#v1.`, THE Enigma_Store SHALL set `incomingHash`, switch `mode` to `decrypt`, and THE HUD SHALL show the DecryptPanel.
2. WHEN the user pastes a full ZK_Link or a bare `#v1.` hash into the DecryptPanel, THE Enigma_Store SHALL extract and store the `#v1.` fragment.
3. THE DecryptPanel SHALL guide the recipient to dial rotor order, start positions, plugboard swaps, and the optional passphrase, using the same controls and 3D interactions as Encrypt mode.
4. WHEN the user clicks "Unlock Secret", THE Enigma_Store SHALL call the ZK_Codec with `incomingHash`, `keyConfig`, and `passphrase`.
5. WHEN `hashchange` fires with a new `#v1.` value, THE Enigma_Store SHALL update `incomingHash` and clear any previous `decryptedPlaintext` and `decryptError`.
6. THE DecryptPanel SHALL render decrypted plaintext as text only (no HTML injection, no `dangerouslySetInnerHTML`).

### Requirement 22: Auto-Type Replay

**User Story:** As a hackathon presenter, I want the machine to "type" the secret by itself, so the demo looks alive.

#### Acceptance Criteria

1. WHEN the user clicks "Auto-Type Replay", THE Enigma_Store SHALL sync `livePositions` to `keyConfig.positions`, set `isReplaying = true`, and press each `A`–`Z` character of the uppercased plaintext (up to the first 64 letters) in order through `pressPhysicalKey`.
2. WHILE replaying, THE Enigma_Store SHALL skip non-`A`–`Z` characters without stepping rotors.
3. WHEN the user clicks stop, the mode changes, or the component unmounts, THE Enigma_Store SHALL cancel all pending replay timers and set `isReplaying = false`.
4. WHILE `isReplaying` is `true`, THE HUD SHALL disable manual key input and the Encrypt CTA.
5. THE replay SHALL never modify `keyConfig`.

### Requirement 23: Non-Functional — Performance

#### Acceptance Criteria

1. THE EnigmaScene SHALL target 60 fps on a mid-range laptop integrated GPU, with device pixel ratio clamped to at most `2` (currently `[1, 1.5]`).
2. THE Enigma_Rig SHALL animate meshes in `useFrame` via refs and transient store reads, and SHALL NOT trigger React re-renders per frame.
3. THE application SHALL show the first interactive frame (Procedural_Machine) without waiting for the GLB.
4. THE ZK_Codec SHALL run key derivation through async Web Crypto calls, so the UI never blocks synchronously.

### Requirement 24: Non-Functional — Code Quality & Verification

#### Acceptance Criteria

1. THE project SHALL compile with TypeScript `strict: true` and `npx tsc --noEmit` SHALL report zero errors.
2. `npx vitest run` SHALL pass all suites in `src/enigma/engine.test.ts` and `src/crypto/zk.test.ts`.
3. `npm run build` SHALL produce a clean Vite production bundle with no errors.
4. THE `src/enigma/` and `src/crypto/` modules SHALL be pure and unit-testable in Node without a DOM.
