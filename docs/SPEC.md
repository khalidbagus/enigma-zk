# Enigma ZK — Technical Specification (`SPEC.md`)

**Event:** Kiroween 2026 — Category: **Resurrection**  
**Hard Deadline:** Friday, December 4, 2026, 2:00 PM PT (Saturday, December 5, 05:00 WIB)  
**Repository Governance:** `.kiro/` is managed separately inside Kiro and MUST be treated as strictly **read-only** (never create, modify, overwrite, or delete files inside `.kiro/`).

---

## 1. Overview & Value Proposition

**Enigma ZK** resurrects the mechanical WWII Enigma cipher machine as an interactive, physically tactile 3D Zero-Knowledge Secret Sharer for `.env` files, API keys, and sensitive notes.

- **Core Design Principle:** No flat CSS retro skins. The 3D physical mechanism *is* the user interface—rotors turn, keys depress, lamps glow with warm incandescent Bloom, and plugboard patch cables drape physically—backed by modern authenticated cryptography and procedural Web Audio foley.
- **Zero-Knowledge Guarantee:** 100% client-side execution. Plaintext, passphrases, derived keys, and secrets never leave the browser, never touch any backend, and are never persisted to `localStorage`, `sessionStorage`, cookies, or URL query parameters. Shareable payloads live strictly in the URL hash fragment (`#v1.<base64url>`).

---

## 2. Tech Stack & Module Layout

### 2.1 Dependencies
- **Build & UI:** Vite, React 19, TypeScript (`strict: true`), Tailwind CSS, `lucide-react`
- **3D & Post-Processing:** `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
- **State & Compression:** `zustand`, `fflate`
- **Testing:** `vitest`

### 2.2 Planned Directory & Module Structure
```text
public/
  models/
    enigma_machine.glb          # Optional Blender export (Draco-compressed; procedural fallback if absent)
src/
  audio/
    foley.ts                    # 100% procedural Web Audio API foley synthesizer
  components/
    Hud.tsx                     # Top bar, mode switcher, camera presets, mute, inspector toggle
    EncryptPanel.tsx            # Plaintext input, .env demo, passphrase, Encrypt & Copy Link, Auto-Type Replay
    DecryptPanel.tsx            # #v1. auto-detection, rotor/plugboard dialing guide, Unlock CTA, errors
    ZkInspector.tsx             # Collapsible live IV, salt, canonical key factor, ciphertext hex telemetry
  crypto/
    zk.ts                       # Web Crypto AES-256-GCM + PBKDF2-SHA256 + fflate + #v1. codec
    zk.test.ts                  # Vitest suite for crypto round-trip, key sensitivity, bounds, and URL codec
  enigma/
    engine.ts                   # Pure WWII Enigma I/M3 rotor simulation + double-stepping + plugboard
    engine.test.ts              # Vitest suite for historical vectors, double-stepping, and reciprocity
  scene/
    meshContract.ts             # Mandatory Blender <-> Three.js node names, constants, & dev-mode validator
    ProceduralEnigma.tsx        # Procedural Three.js Enigma machine implementing exact mesh contract
    PlugboardCables.tsx         # Dynamic catenary TubeGeometry cables anchored to Socket_A..Socket_Z
    EnigmaRig.tsx               # Unified controller binding animations/raycasts by exact mesh name
    EnigmaScene.tsx             # R3F Canvas, studio lighting, OrbitControls/camera presets, Bloom
  store/
    useEnigmaStore.ts           # Zustand store bridging HUD, crypto, audio, and 3D rig state
```

---

## 3. Zero-Knowledge Cryptography Specification (`src/crypto/zk.ts`)

All cryptographic operations use the browser-native `window.crypto.subtle` and `window.crypto.getRandomValues` APIs. Zero network requests are made. No secret material is persisted to `localStorage`, `sessionStorage`, or query strings.

### 3.1 Mechanical Key-Factor (`MachineKeyConfig`)
The 3D machine's initial setup serves as a deterministic mechanical key factor:

```ts
export type RotorId = 'I' | 'II' | 'III' | 'IV' | 'V';
export type Letter =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M'
  | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';

export interface MachineKeyConfig {
  /** Left-to-right [Rotor_0, Rotor_1, Rotor_2]; 3 distinct rotors from I..V */
  rotors: [RotorId, RotorId, RotorId];
  /** Initial starting letter positions [Rotor_0, Rotor_1, Rotor_2] */
  positions: [Letter, Letter, Letter];
  /** 0 to 5 disjoint letter swap pairs */
  plugboard: [Letter, Letter][];
}
```

**Canonical Serialization Rules:**
1. Validate `rotors` contains 3 distinct `RotorId` values.
2. Validate `positions` contains 3 uppercase `A–Z` letters.
3. Validate `plugboard` contains `0..5` pairs, with no letter appearing more than once and no self-loops (`a !== b`).
4. Normalize each pair alphabetically (`[min, max]`, e.g., `['M', 'A']` -> `'AM'`), then sort pairs lexicographically and join with `,`. If empty, use `'NONE'`.
5. Produce the deterministic canonical string:
   ```text
   ENIGMA-ZK-V1|R:${rotors.join('-')}|P:${positions.join('')}|S:${plugboardCanonical}
   ```
   Example: `ENIGMA-ZK-V1|R:I-II-III|P:QWE|S:AM,BT`

### 3.2 Compression & Size Bounds
- **Hard Plaintext Cap:** `65_536` bytes (`64 KiB`) UTF-8 input. Inputs exceeding this limit are rejected before encryption.
- **Compression:** `fflate.deflateSync(utf8Bytes, { level: 6 })` prior to encryption.
- **Decompression Guard:** `fflate.inflateSync(compressedBytes)` on decryption enforces a strict `1_048_576` byte (`1 MiB`) output cap to mitigate zip-bomb payloads.
- **Soft URL Warning:** If the resulting `#v1.<base64url>` hash exceeds `8_000` characters, surface a non-blocking UI warning about URL length limits in messaging apps/browsers.

### 3.3 Key Derivation (`PBKDF2-SHA256`)
- **Iterations:** `PBKDF2_ITERATIONS = 250_000`
- **Salt:** `16` bytes generated via `crypto.getRandomValues(new Uint8Array(16))`
- **Input Key Material (IKM):** UTF-8 bytes of:
  ```text
  ${passphrase}\x00${canonicalMachineKey}
  ```
  *(Passphrase is optional; when `""`, the mechanical configuration alone serves as the key factor.)*
- **Derived Key:** Non-extractable 256-bit `AES-GCM` `CryptoKey` (`['encrypt']` or `['decrypt']`).

### 3.4 Authenticated Encryption (`AES-256-GCM`)
- **IV:** `12` bytes generated via `crypto.getRandomValues(new Uint8Array(12))`
- **Additional Authenticated Data (AAD):** UTF-8 bytes of:
  ```text
  v1|${canonicalMachineKey}
  ```
- Encrypts the `fflate`-compressed bytes into `ciphertext || 16-byte GCM tag`.

### 3.5 Wire Format & URL Fragment (`#v1.<base64url>`)
Binary payload layout prior to Base64url encoding:

| Offset | Length | Field | Value / Notes |
| --- | --- | --- | --- |
| `0` | `1 B` | Version | `0x01` |
| `1` | `16 B` | Salt | Random CSPRNG salt |
| `17` | `12 B` | IV | Random CSPRNG 96-bit GCM nonce |
| `29` | `N B` | Ciphertext + Tag | AES-256-GCM output (includes 16-byte auth tag) |

- **Encoding:** RFC 4648 §5 Base64url (`+` -> `-`, `/` -> `_`, strip trailing `=` padding).
- **URL Hash Format:** `#v1.<base64url>`.

### 3.6 Zero-Knowledge Inspector Telemetry (`ZkTelemetry`)
Exposed to the HUD Inspector without leaking plaintext or derived keys:
- `version`: `1`
- `saltHex`: 32-char lowercase hex
- `ivHex`: 24-char lowercase hex
- `canonicalKey`: deterministic mechanical key string
- `ciphertextHex`: lowercase hex preview/dump of encrypted bytes
- `plaintextBytes`: byte length of UTF-8 plaintext
- `compressedBytes`: byte length after `deflateSync`
- `urlLength`: character length of `#v1.<base64url>`
- `iterations`: `250000`

---

## 4. Authentic WWII Enigma I / M3 Visual Simulation (`src/enigma/engine.ts`)

The Enigma engine drives the live 3D mechanical simulation (rotor stepping, key depression, lamp illumination, and plugboard routing) independently from the AES-256-GCM payload encryption.

### 4.1 Historical Wiring Tables & Reflector
All indices are `0..25` corresponding to `A..Z`.

| Component | Wiring (`A..Z` Mapping) | Turnover Notch |
| --- | --- | --- |
| Rotor `I` | `EKMFLGDQVZNTOWYHXUSPAIBRCJ` | `Q` (`16`) |
| Rotor `II` | `AJDKSIRUXBLHWTMCQGZNPYFVOE` | `E` (`4`) |
| Rotor `III` | `BDFHJLCPRTXVZNYEIWGAKMUSQO` | `V` (`21`) |
| Rotor `IV` | `ESOVPZJAYQUIRHXLNFTGKDCMWB` | `J` (`9`) |
| Rotor `V` | `VZBRGITYUPSDNHLXAWMJQOFECK` | `Z` (`25`) |
| Reflector `UKW-B` | `YRUHQSLDPXNGOKMIEBFZCWVJAT` | — |

### 4.2 Stepping & Double-Stepping Anomaly
Rotor slots are indexed `[0, 1, 2]` = `[Left (Slow), Middle, Right (Fast)]`.  
On every `A–Z` key press, **before** evaluating the cipher signal path:

1. `middleAtNotch = (pos[1] === notch[1])`
2. `rightAtNotch = (pos[2] === notch[2])`
3. If `middleAtNotch`:
   - `pos[0] = (pos[0] + 1) % 26`
   - `pos[1] = (pos[1] + 1) % 26` *(double-step anomaly)*
4. Else if `rightAtNotch`:
   - `pos[1] = (pos[1] + 1) % 26`
5. Always:
   - `pos[2] = (pos[2] + 1) % 26`

*(Non-`A–Z` characters do not step the rotors or illuminate a lamp.)*

### 4.3 Signal Path
For an input letter index `x` (`0..25`), using current stepped positions `pos[0..2]`:
1. **Plugboard (In):** `x = plugboardMap[x]`
2. **Forward Pass (Right -> Left):** `Rotor_2` -> `Rotor_1` -> `Rotor_0`
   - Forward rotor transform for rotor `r` at position `p`:  
     `((wiring[(idx + p) % 26] - p) + 26) % 26`
3. **Reflector:** `x = ukwB[x]`
4. **Reverse Pass (Left -> Right):** `Rotor_0⁻¹` -> `Rotor_1⁻¹` -> `Rotor_2⁻¹`
   - Reverse rotor transform for rotor `r` at position `p`:  
     `((inverseWiring[(idx + p) % 26] - p) + 26) % 26`
5. **Plugboard (Out):** `x = plugboardMap[x]` -> output Lamp letter.

### 4.4 Key State vs. Live Simulation State
- **`keyConfig`:** Holds the configured `[rotors, positions, plugboard]` used as the ZK cryptographic key factor.
- **`livePositions`:** Starts equal to `keyConfig.positions` and advances mechanically during live typing or Auto-Type Replay.
- **Sync/Reset Rule:** Clicking a **"Sync/Reset to Key Position"** control snaps `livePositions` back to `keyConfig.positions` so typing/replaying never silently corrupts the shareable starting key. Adjusting a rotor manually in the setup/dial mode updates both `keyConfig.positions` and `livePositions`.

---

## 5. Blender ↔ Three.js 3D Asset & Mesh Naming Contract (`src/scene/`)

### 5.1 Asset Path & Non-Blocking Fallback Rule
- Primary GLB path: `public/models/enigma_machine.glb` (Draco-compressed, 1024×1024 PBR textures).
- **Non-Blocking Fallback:** `ProceduralEnigma.tsx` builds a complete procedural Three.js Enigma machine implementing the **exact** mesh names below. `EnigmaRig.tsx` binds animations, materials, and raycasting strictly by mesh name—loading `enigma_machine.glb` automatically when present and falling back seamlessly to `ProceduralEnigma` when absent or failed.
- A dev-mode validator (`src/scene/meshContract.ts`) verifies every required mesh name on scene mount and logs missing nodes clearly.

### 5.2 Exact Case-Sensitive Mesh Naming Contract

| Category | Exact Mesh Names | Count | Transform / Material / Interaction Behavior |
| --- | --- | --- | --- |
| Static Chassis | `Chassis_Wood`, `Chassis_TopPlate` | 2 | Static enclosure (walnut wood + brushed dark metal/brass plate) |
| Rotors | `Rotor_0`, `Rotor_1`, `Rotor_2` | 3 | Origin centered on rotor axle; rotate around **local X-axis** by `(2π / 26)` radians per step (`Rotor_0` left, `Rotor_2` right) |
| Keys | `Key_A` … `Key_Z` | 26 | Raycast clickable; translate **local `-Y` by `0.008` m (`8 mm`)** on press, spring back on release |
| Lamps | `Lamp_A` … `Lamp_Z` | 26 | Drive `material.emissive` (`#ffb84d`) and `emissiveIntensity` from `0.0` → `4.0` paired with Bloom (`luminanceThreshold={1.0}`) |
| Plugboard Sockets | `Socket_A` … `Socket_Z` | 26 | Raycast click targets + world-space anchors for dynamic sagging `TubeGeometry` patch cables generated in Three.js (**NOT** modeled in Blender) |

### 5.3 Authentic QWERTZ Physical Layout
Keys, Lamps, and Plugboard Sockets follow the historical 3-row Enigma QWERTZ arrangement:
- **Row 1 (9):** `Q W E R T Z U I O`
- **Row 2 (8):** `A S D F G H J K`
- **Row 3 (9):** `P Y X C V B N M L`

### 5.4 Dynamic Plugboard Cables (`src/scene/PlugboardCables.tsx`)
- Generated procedurally in Three.js using `CatmullRomCurve3` + `TubeGeometry` between paired `Socket_<A>` and `Socket_<B>` world positions with downward gravity sag (`-Y` midpoint offset and slight `+Z` outward clearance).
- Maximum `5` simultaneous pairs, rendered in distinct high-contrast braided/insulated cable colors.

### 5.5 Blender Export Checklist (for `public/models/enigma_machine.glb`)
- **Units:** Metric (`1.0` Blender unit = `1.0` meter), approximate envelope `0.28m W × 0.15m H × 0.34m D`.
- **Origin & Orientation:** Machine centered at `[0, 0, 0]`, front panel/plugboard facing `+Z`, up `+Y`.
- **Transforms:** Apply Scale & Rotation (`Ctrl+A`) on `Chassis_Wood`, `Chassis_TopPlate`, `Key_*`, `Lamp_*`, `Socket_*`. For `Rotor_0..2`, set origin strictly on the cylinder axle center so local X-axis rotation spins cleanly without wobble; align letter `A` upright at rotation `0`.
- **Export Format:** glTF Binary (`.glb`), Draco compression enabled, PBR textures capped at `1024×1024`.

---

## 6. Procedural Web Audio Foley (`src/audio/foley.ts`)

100% synthesized using the browser Web Audio API—zero external `.mp3`/`.wav` assets.
- **Lifecycle:** Lazy-creates and resumes `AudioContext` on the first user gesture (click/keydown). Respects global `isMuted` state.
- **Synthesized Events:**
  - `playKeyClack()`: Short filtered noise burst + crisp low-mid transient thump (bakelite/brass key bottoming out).
  - `playRotorRatchet(steps?: number)`: Metallic high-Q bandpass click + subtle spring resonance per stepped rotor.
  - `playPlugSnap()`: Solid double-click jack insertion transient + low body thud.
  - `playLampRelay()`: Subtle soft electrical relay tick when a lamp illuminates.
  - `playUnlockChime()`: Warm resonant brass chord/chime on successful AES-GCM decryption.

---

## 7. Zustand Store & Dark-Glass HUD (`src/store/`, `src/components/`)

### 7.1 `useEnigmaStore` State & Actions (`src/store/useEnigmaStore.ts`)
- **Mode & Hash State:**
  - `mode: 'encrypt' | 'decrypt'`
  - `incomingHash: string | null` (auto-detected from `window.location.hash` if prefixed with `#v1.`)
- **Cryptographic Key & Simulation State:**
  - `keyConfig: MachineKeyConfig` (default `{ rotors: ['I', 'II', 'III'], positions: ['A', 'A', 'A'], plugboard: [] }`)
  - `livePositions: [Letter, Letter, Letter]`
  - `passphrase: string`
  - `pendingPlugSocket: Letter | null` (for 2-click socket pairing in 3D/HUD)
  - `activeLamp: Letter | null`
  - `pressedKey: Letter | null`
  - `lastCipherTrace: string` (rolling visual cipher stream for feedback)
- **Payload & Telemetry State:**
  - `plaintextInput: string`
  - `generatedUrl: string | null`
  - `decryptedPlaintext: string | null`
  - `decryptError: string | null`
  - `isProcessing: boolean`
  - `telemetry: ZkTelemetry | null`
- **Playback, Camera & UI Controls:**
  - `cameraPreset: 'overview' | 'rotors' | 'plugboard'`
  - `isMuted: boolean`
  - `isInspectorOpen: boolean`
  - `isReplaying: boolean`
- **Core Actions:** `setMode`, `setRotorId`, `stepKeyPosition`, `setKeyPosition`, `syncLiveToKey`, `clickPlugSocket`, `removePlugPair`, `clearPlugboard`, `pressPhysicalKey`, `pasteEnvDemo`, `encryptAndBuildLink`, `decryptIncomingHash`, `startAutoTypeReplay`, `stopAutoTypeReplay`, `setCameraPreset`, `toggleMute`, `toggleInspector`, `initFromUrlHash`.

### 7.2 Dark-Glass HUD Components
- **Top Bar (`Hud.tsx`):**
  - Brand mark (**ENIGMA ZK**), Mode Toggle (`Encrypt` / `Decrypt`), Camera Presets (`Overview`, `Rotors`, `Plugboard`), Sync/Reset Rotor badge, Mute button, and ZK Inspector toggle.
- **Encrypt Panel (`EncryptPanel.tsx`):**
  - Secret textarea (`.env`, API keys, notes) + **"Paste `.env` Demo"** one-click preset button.
  - Optional Passphrase input.
  - Compact mechanical key summary (`Rotors`, `Start Pos`, `Plugboard Pairs`) with quick rotor/notch selectors and Sync-to-Key button.
  - **"Encrypt & Copy ZK Link"** CTA (writes `#v1.<base64url>` and copies full shareable URL to clipboard, warning softly if hash > 8,000 chars).
  - **"Auto-Type Replay"** button that animates the plaintext `A–Z` characters sequentially across the 3D keyboard, rotors, lamps, and Web Audio foley.
- **Decrypt Panel (`DecryptPanel.tsx`):**
  - Auto-activates when the page loads with `#v1.` in `window.location.hash` (or accepts pasting a `#v1.` link).
  - Prompts the recipient to dial the matching 3D rotor order, starting positions, and plugboard swaps (plus optional passphrase).
  - **"Unlock Secret"** CTA with clear authentication failure feedback on wrong rotor/plugboard/passphrase (`OperationError` -> *"Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match."*), and one-click Copy Decrypted Secret on success.
- **Zero-Knowledge Inspector (`ZkInspector.tsx`):**
  - Collapsible drawer showing live `Canonical Mechanical Key`, `PBKDF2 Iterations (250,000)`, `Salt (Hex)`, `IV (Hex)`, `Compressed / Plaintext Bytes`, `URL Hash Length`, and `Ciphertext + Auth Tag (Hex)`.

---

## 8. Verification Plan & Phase Roadmap

### 8.1 Automated Tests (`vitest`)
1. **`src/enigma/engine.test.ts`:**
   - Reciprocity property: encrypting with identical initial settings and feeding ciphertext back yields the original `A–Z` text.
   - Historical reference vectors for Rotors `I–III` + `UKW-B` (including known `AAA` -> `BDZGO` and `AAAAA` -> `FTZMG` / verified Enigma I behavior).
   - **Double-stepping anomaly:** Verify `I-II-III` starting at `A-D-U` steps `A-D-U` -> `A-D-V` -> `A-E-W` -> `B-F-X` across three consecutive keystrokes.
   - Plugboard symmetry and round-trip with multiple swaps.
2. **`src/crypto/zk.test.ts`:**
   - Full round-trip `encryptSecret` -> `#v1.<base64url>` -> `decryptSecret` (with and without passphrase, with and without plugboard swaps).
   - Mechanical key sensitivity: changing any rotor ID, starting position, or plugboard pair causes AES-GCM authentication failure.
   - Plugboard order invariance: `[['M', 'A'], ['T', 'B']]` and `[['B', 'T'], ['A', 'M']]` canonicalize identically and cross-decrypt.
   - Boundary & error checks: malformed `#v1.` prefix, truncated payload, >64 KiB plaintext rejection.

### 8.2 Build & Quality Checks
- `npx tsc --noEmit` (zero TypeScript errors)
- `npm test` (all Vitest suites green)
- `npm run build` (clean Vite production bundle)

### 8.3 Execution Roadmap (Orchestrator / Worker Split)
- **Phase 0 (Skeleton):** Scaffold Vite + React 19 + TS + Tailwind + R3F + Vitest project layout. *(Worker)*
- **Phase 1 (Core Logic):** Implement & verify `src/enigma/engine.ts` + `src/crypto/zk.ts` + full Vitest suites. *(Orchestrator design + Worker implementation/tests)*
- **Phase 2 (3D Rig & Procedural Machine):** Build `meshContract.ts`, `ProceduralEnigma.tsx`, `PlugboardCables.tsx`, `EnigmaRig.tsx`, and `EnigmaScene.tsx` with Bloom & camera presets. *(Orchestrator rig + Worker procedural geometry/lighting)*
- **Phase 3 (Audio & HUD):** Build `foley.ts`, `useEnigmaStore.ts`, and dark-glass HUD panels (`Hud`, `EncryptPanel`, `DecryptPanel`, `ZkInspector`) and wire end-to-end. *(Worker + Orchestrator integration)*
- **Phase 4 (Blender `.glb` Drop-In & Final Verification):** Drop in `public/models/enigma_machine.glb`, verify mesh contract validator passes, tune PBR/Bloom, and run full test + build + browser E2E check. *(Orchestrator + Worker)*
