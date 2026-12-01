# Design Document — Enigma ZK

## Overview

Enigma ZK is a single-page, 100% client-side app. A pure TypeScript core (`src/enigma`, `src/crypto`) does the simulation and cryptography. A Zustand store (`src/store`) bridges that core to three consumers: the dark-glass HUD (`src/components`), the React Three Fiber scene (`src/scene`), and the Web Audio synthesizer (`src/audio`). There is no backend. The only artifact that leaves the page is a URL whose fragment carries ciphertext.

The machine plays two distinct roles:

1. **Key factor.** `keyConfig` (rotor order, start positions, plugboard pairs) is canonicalized into a deterministic string. That string plus an optional passphrase feeds PBKDF2-SHA256, and the derived key protects the secret with AES-256-GCM.
2. **Visual simulation.** `livePositions` drive a historically accurate Enigma I / M3 that animates rotors, keys, and lamps. The Enigma cipher output is theatrical only and is never used as cryptography.

This document describes the **implemented** architecture (as of 2026-11-29) and calls out where the code still differs from SPEC.md. Those gaps are tracked as open tasks in `tasks.md`.

**Scope:** this design covers the Classic machine (Gen 0) only. The workstation now also hosts ENIGMA II, ENIGMA Q, and ENIGMA ∞, each with its own rig, mesh contract, and Zustand store (`useEnigmaIIStore`, `useQuantumStore`, `useEnigmaInfinityStore`). `useEnigmaStore` additionally owns `activeMachine` and the shared camera presets. Their designs are in `.kiro/specs/enigma-ii/design.md`, `.kiro/specs/enigma-q/design.md`, and `.kiro/specs/enigma-infinity/design.md`. Where this document says "the store", it means `useEnigmaStore`.

References:

- Source of truth: #[[file:docs/SPEC.md]]
- Family playbook: `docs/ENIGMA_Family_Engineering_Playbook.md`; ENIGMA ∞: `docs/architecture/`
- Requirements: #[[file:.kiro/specs/enigma-zk/requirements.md]]
- Mesh contract rules: #[[file:.kiro/steering/3d-mesh-contract.md]]
- Security invariants: #[[file:.kiro/steering/zero-knowledge-security.md]]

---

## 1. Architecture

### 1.1 Layer Diagram

```mermaid
flowchart TB
  subgraph UI["React UI (src/components + App.tsx)"]
    APP[App.tsx<br/>hashchange + global keydown]
    HUD[Hud.tsx]
    ENC[EncryptPanel.tsx]
    DEC[DecryptPanel.tsx]
    INS[ZkInspector.tsx]
  end

  subgraph SCENE["3D Scene (src/scene)"]
    ES[EnigmaScene.tsx<br/>Canvas, lights, Bloom, CameraRig]
    RIG[EnigmaRig.tsx<br/>name-based bindings + useFrame]
    PROC[ProceduralEnigma.tsx]
    GLB[(public/models/enigma_machine.glb)]
    CAB[PlugboardCables.tsx<br/>Verlet rope tubes]
    MC[meshContract.ts]
  end

  STORE[(useEnigmaStore.ts<br/>Zustand, no middleware)]

  subgraph CORE["Pure Core (no DOM / React / Three)"]
    ENG[enigma/engine.ts<br/>types, stepping, canonicalization]
    ZK[crypto/zk.ts<br/>KDF, AES-GCM, wire, base64url]
  end

  AUDIO[audio/foley.ts<br/>singleton foley]
  WC[[crypto.subtle]]
  FF[[fflate]]

  APP & HUD & ENC & DEC & INS -->|selectors / actions| STORE
  RIG -->|selectors + pointer → actions| STORE
  ES --> RIG
  RIG --> PROC
  RIG -.Suspense / ErrorBoundary.-> GLB
  RIG --> CAB
  RIG & PROC --> MC
  STORE --> ENG
  STORE --> ZK
  STORE --> AUDIO
  INS -->|canonicalizeMachineKey| ENG
  ZK --> ENG
  ZK --> WC
  ZK --> FF
```

### 1.2 Dependency Rules

| Module | May import | Must NOT import |
| --- | --- | --- |
| `src/enigma/*` | nothing outside itself | React, Three, Zustand, DOM, `src/crypto` |
| `src/crypto/*` | `fflate`, Web Crypto globals, `src/enigma` (types + `canonicalizeMachineKey`) | React, Three, Zustand, `src/store`, `src/scene` |
| `src/audio/*` | Web Audio globals | React, Three, `src/crypto`, `src/store` |
| `src/store/*` | `enigma`, `crypto`, `audio`, `zustand` | React components, Three objects |
| `src/scene/*` | `three`, R3F, drei, postprocessing, `src/store`, `src/enigma` | `src/crypto` |
| `src/components/*` | `src/store`, `src/enigma` (types, `canonicalizeMachineKey` for display), `lucide-react` | `encryptSecret` / `decryptSecret` directly (go through the store) |

`enigma` and `crypto` are pure, so they run under Vitest `environment: 'node'`. Node ≥ 20 provides `globalThis.crypto.subtle`.

---

## 2. Cryptographic Data Flow

### 2.1 Encrypt Sequence

```mermaid
sequenceDiagram
  actor S as Sender
  participant P as EncryptPanel
  participant St as useEnigmaStore
  participant E as engine.ts
  participant Z as zk.ts
  participant W as crypto.subtle

  S->>P: paste secret, dial machine, (passphrase)
  P->>St: encryptAndBuildLink()
  St->>St: isProcessing = true; livePositions = keyConfig.positions
  par cosmetic keystroke burst (≤10 letters, 95 ms apart)
    St->>St: pressPhysicalKey(...)
  and crypto
    St->>Z: encryptSecret(plaintextInput, keyConfig, passphrase)
    Z->>Z: utf8 = TextEncoder(plaintext); reject 0 B or > 65 536 B
    Z->>E: canonicalizeMachineKey(keyConfig) (validates)
    Z->>Z: compressed = deflateSync(utf8, {level: 6})
    Z->>W: getRandomValues(salt[16]), getRandomValues(iv[12])
    Z->>W: importKey(raw, utf8(passphrase + "\x00" + canonicalKey), PBKDF2, false, ['deriveKey'])
    Z->>W: deriveKey(PBKDF2 SHA-256 × 250 000) → AES-GCM-256, non-extractable, ['encrypt']
    Z->>W: encrypt({AES-GCM, iv, additionalData: utf8("v1|" + canonicalKey)}, compressed)
    Z->>Z: wire = 0x01 | salt | iv | ct+tag → "#v1." + base64url(wire)
    Z-->>St: { hash, telemetry, exceedsSoftUrlLimit }
  end
  St->>St: history.replaceState(null, '', hash); generatedUrl = origin + pathname + hash
  St->>St: foley.playUnlockChime()
  P->>P: navigator.clipboard.writeText(generatedUrl) (failure: URL stays visible in panel)
```

### 2.2 Decrypt Sequence

```mermaid
sequenceDiagram
  actor R as Recipient
  participant A as App.tsx
  participant St as useEnigmaStore
  participant Z as zk.ts
  participant W as crypto.subtle
  participant F as foley

  A->>St: initFromUrlHash(location.hash) on mount + every hashchange
  St->>Z: inspectHashMetadata(hash, keyConfig) → salt/iv/ciphertext telemetry (no key needed)
  St->>St: mode = 'decrypt', incomingHash
  R->>St: dial rotors / positions / plugboard (+ passphrase) → decryptIncomingHash()
  par cosmetic rotor pre-align (−2 → key) + 8-key burst
    St->>St: livePositions animation
  and crypto
    St->>Z: decryptSecret(incomingHash, keyConfig, passphrase)
    Z->>Z: parseHashPayload: prefix → base64url → length ≥ 45 → version 0x01
    Z->>W: deriveKey(PBKDF2, salt) → AES-GCM ['decrypt']
    Z->>W: decrypt({iv, additionalData}, ct+tag)
  end
  alt tag verifies
    Z->>Z: inflate (≤ 1 MiB) → TextDecoder(fatal)
    St->>F: playUnlockChime()
    St->>St: decryptedPlaintext, telemetry
  else any decrypt failure
    Z-->>St: Error("Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match.")
    St->>F: playRejectClunk()
    St->>St: decryptError = err.message
  end
```

### 2.3 Canonicalization (`src/enigma/engine.ts`)

`validateMachineConfig(config)` checks, at runtime:

- exactly 3 rotors, all distinct, each in `ROTOR_IDS`
- exactly 3 positions, each `A`–`Z`
- at most `MAX_PLUGBOARD_PAIRS` (5) pairs, no self-loops, no letter reused

It then returns the pairs normalized: each pair sorted alphabetically, and the list sorted by plain code-unit comparison (never `localeCompare`). Invalid input throws a plain `Error` with a descriptive message.

`canonicalizeMachineKey(config)` produces:

```text
ENIGMA-ZK-V1|R:${rotors.join('-')}|P:${positions.join('')}|S:${pairs.join(',') || 'NONE'}
```

The same string feeds the IKM, the AAD, and the Inspector display.

### 2.4 Inflate Cap (gap)

The current code runs `inflateSync(compressedBytes)` and then checks `byteLength > MAX_INFLATED_BYTES`. The full payload is therefore allocated before the cap is checked. Risk is limited because inflation runs only after GCM authentication, so only someone who holds the key can craft a bomb. SPEC §3.2 still requires a strict guard. The planned fix (task 1.7) uses fflate's streaming `Inflate` and aborts as soon as output crosses the cap:

```ts
function inflateCapped(data: Uint8Array, cap = MAX_INFLATED_BYTES): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const inf = new Inflate((chunk) => {
    total += chunk.length;
    if (total > cap) throw new Error('Decompressed payload exceeds 1 MiB safety limit.');
    chunks.push(chunk);
  });
  inf.push(data, true);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}
```

---

## 3. Binary Wire Format

```text
 0        1                       17               29                       29+N
 +--------+-----------------------+----------------+------------------------+
 | 0x01   | salt (16 B)           | iv (12 B)      | ciphertext ‖ tag (N B) |
 +--------+-----------------------+----------------+------------------------+
   version  CSPRNG                  CSPRNG           AES-256-GCM, N ≥ 16
```

Exported constants in `src/crypto/zk.ts`:

| Constant | Value |
| --- | --- |
| `CRYPTO_VERSION` | `0x01` |
| `SALT_BYTES` | `16` |
| `IV_BYTES` | `12` |
| `GCM_TAG_BYTES` | `16` |
| `HEADER_BYTES` | `29` |
| `PBKDF2_ITERATIONS` | `250_000` |
| `MAX_PLAINTEXT_BYTES` | `65_536` |
| `MAX_INFLATED_BYTES` | `1_048_576` |
| `SOFT_URL_HASH_WARN_LENGTH` | `8_000` |
| `HASH_PREFIX` | `'#v1.'` |

**Base64url** (RFC 4648 §5): `base64UrlEncode` builds the binary string in 32 KiB chunks before calling `btoa`, then maps `+/` → `-_` and strips `=`. `base64UrlDecode` accepts only `^[A-Za-z0-9\-_]+$`, rejects `len % 4 === 1`, and restores padding before `atob`.

### 3.1 Parse Order (`parseHashPayload`, cheap checks first)

1. Normalize the input. A full URL is reduced to its `#…` fragment, and a bare `v1.…` becomes `#v1.…`.
2. The prefix must be `#v1.` → otherwise *"Invalid Enigma ZK link: missing #v1. prefix."*
3. The body must be non-empty → otherwise *"…empty payload."*
4. The body must pass the Base64url check → otherwise *"Malformed base64url payload."*
5. The decoded length must be ≥ `HEADER_BYTES + GCM_TAG_BYTES` (45) → otherwise *"…truncated payload."*
6. `raw[0]` must equal `0x01` → otherwise *"Unsupported Enigma ZK payload version: N."*

`decryptSecret` then canonicalizes (validation error), runs PBKDF2 and AES-GCM decrypt (auth-failure message), inflates (corrupted / 1 MiB messages), and decodes with `TextDecoder('utf-8', { fatal: true })`.

### 3.2 Error Model

The core throws plain `Error`s whose messages contain only non-secret context. The store surfaces `err.message` directly as `encryptError` or `decryptError`. Tests assert on message regexes (`/Decryption failed/`, `/truncated/`, `/64 KiB/`, …). Error messages are therefore part of the public contract: change them only together with the tests.

| Situation | Message (prefix) | Shown as |
| --- | --- | --- |
| Wrong rotor, position, plugboard, or passphrase; tampered bytes | `Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match.` | auth failure |
| Bad prefix, Base64url, truncation | `Invalid Enigma ZK link: …` / `Malformed base64url payload.` | invalid link |
| Version byte | `Unsupported Enigma ZK payload version: N.` | invalid link |
| Empty or oversized plaintext | `Cannot encrypt an empty secret.` / `… (64 KiB).` | encrypt error |
| Inflate | `Decrypted payload is corrupted…` / `Decompressed payload exceeds 1 MiB safety limit.` | decrypt error |
| Invalid config | validation message from `validateMachineConfig` | encrypt or decrypt error |
| No Web Crypto | `Web Crypto API (crypto.subtle) is unavailable in this environment.` | encrypt or decrypt error |

### 3.3 Public API (`src/crypto/zk.ts`)

```ts
export interface ZkTelemetry {
  version: number;        // 1
  saltHex: string;        // 32 lowercase hex chars
  ivHex: string;          // 24 lowercase hex chars
  canonicalKey: string;
  ciphertextHex: string;  // lowercase; ciphertext ‖ tag
  plaintextBytes: number; // 0 when only metadata was inspected
  compressedBytes: number;
  urlLength: number;      // length of "#v1.<b64>"
  iterations: number;     // 250000
}
export interface EncryptResult { hash: string; telemetry: ZkTelemetry; exceedsSoftUrlLimit: boolean }
export interface DecryptResult { plaintext: string; telemetry: ZkTelemetry }

export function bytesToHex(bytes: Uint8Array): string;
export function base64UrlEncode(bytes: Uint8Array): string;
export function base64UrlDecode(str: string): Uint8Array;
export function parseHashPayload(hashOrUrl: string): ParsedHashHeader;
export function inspectHashMetadata(hashOrUrl: string, keyConfig: MachineKeyConfig): ZkTelemetry;
export function encryptSecret(plaintext: string, keyConfig: MachineKeyConfig, passphrase?: string): Promise<EncryptResult>;
export function decryptSecret(hashOrUrl: string, keyConfig: MachineKeyConfig, passphrase?: string): Promise<DecryptResult>;
```

---

## 4. Enigma Engine (`src/enigma/engine.ts`)

### 4.1 Types & Tables

```ts
export type RotorId = 'I' | 'II' | 'III' | 'IV' | 'V';
export type Letter = 'A' | … | 'Z';
export interface MachineKeyConfig { rotors: [RotorId, RotorId, RotorId]; positions: [Letter, Letter, Letter]; plugboard: [Letter, Letter][] }

export const ALPHABET: readonly Letter[];          // array of 26 letters
export const ROTOR_IDS: readonly RotorId[];
export const MAX_PLUGBOARD_PAIRS = 5;
export const ROTOR_SPECS: Record<RotorId, { wiring; forward: number[]; inverse: number[]; notch: number; notchLetter: Letter }>;
// UKW-B 'YRUHQSLDPXNGOKMIEBFZCWVJAT' is module-private. Ring settings fixed at A.
```

Wirings and notches (`I`=Q, `II`=E, `III`=V, `IV`=J, `V`=Z) match SPEC §4.1. Forward and inverse tables are precomputed at module load.

### 4.2 Functions

```ts
export function isLetter(value: string): value is Letter;
export function letterToIndex(letter: Letter): number;
export function indexToLetter(index: number): Letter;          // wraps mod 26
export function stepLetter(letter: Letter, delta: number): Letter;
export function validateMachineConfig(config: MachineKeyConfig): [Letter, Letter][];
export function canonicalizeMachineKey(config: MachineKeyConfig): string;
export function buildPlugboardMap(plugboard: [Letter, Letter][]): number[];   // symmetric involution
export function stepPositions(rotors, positions): { nextPositions; steppedRotors: [boolean, boolean, boolean] };
export function encipherLetter(rotors, positions, plugboard, letter): Letter; // no stepping
export function stepAndEncipher(rotors, positions, plugboard, letter): { nextPositions; outputLetter; steppedRotors };
export function encipherText(config, text): { ciphertext: string; finalPositions };
```

- `stepPositions` implements SPEC §4.2 literally: if the middle rotor is at its notch, the left and middle rotors step; otherwise, if the right rotor is at its notch, the middle rotor steps; the right rotor always steps.
- The rotor transform is `(table[(idx + p) % 26] - p + 26) % 26`, run forward through 2→1→0, then UKW-B, then inverse through 0→1→2, with the plugboard applied on both ends.
- `encipherText` uppercases its input. Non-`A`–`Z` characters pass through without stepping the rotors.
- The store uses `steppedRotors` to decide how many ratchet clicks to play.

---

## 5. 3D Scene Graph & Mesh-Binding Architecture

### 5.1 Scene Graph (implemented)

```text
<div absolute inset-0 radial-gradient>
└─ <Canvas shadows dpr={[1,1.5]} camera={{ fov: 38, near: 0.02, far: 10 }}
           gl={{ toneMapping: ACESFilmic, toneMappingExposure: 1.28 }}>
   ├─ background #0c0c0f + fog
   ├─ <Environment resolution={256} frames={1}> 4 × <Lightformer> </Environment>   // local IBL, no CDN
   ├─ ambient + hemisphere + key directional (shadows 1024²) + cool rim + front fill point
   ├─ desk plane + <ContactShadows>
   ├─ <EnigmaRig>
   │   ├─ lamp pointLight + lit-lamp glow disc + drei <Text> letter overlay
   │   ├─ modelMode 'glb':  <GlbErrorBoundary onError→'procedural'>
   │   │                      <Suspense fallback={<ProceduralEnigma/>}>
   │   │                        <LoadedGlbMachine/>  // useGLTF(GLB_URL, '/draco/')
   │   ├─ modelMode 'procedural': <ProceduralEnigma/>
   │   └─ <PlugboardCables machineRoot plugboard pendingPlugSocket/>
   ├─ <CameraRig/>   // exponential lerp to preset, cancelled on user drag; clamped OrbitControls
   └─ <EffectComposer multisampling={0}><Bloom luminanceThreshold={1.0} mipmapBlur intensity={1.15}/></EffectComposer>
```

Machine node hierarchy, identical for the GLB and the procedural model:

```text
EnigmaMachineRoot (origin [0,0,0], front +Z, up +Y)
├─ Chassis_Wood
├─ Chassis_TopPlate
├─ Rotor_0  Rotor_1  Rotor_2       // pivot on axle, spin about local X
├─ Lamp_<L> × 26                   // mesh, QWERTZ rows, rear lampboard
├─ Key_<L> × 26                    // group (cap + stem children), front keyboard
└─ Socket_<L> × 26                 // QWERTZ rows, +Z plugboard panel
```

### 5.2 `meshContract.ts` (implemented)

```ts
export const QWERTZ_ROWS: readonly (readonly Letter[])[];        // 9 / 8 / 9
export const ALL_LETTERS: readonly Letter[];                      // = ALPHABET
export const REQUIRED_STATIC_MESHES = ['Chassis_Wood', 'Chassis_TopPlate'] as const;
export const REQUIRED_ROTOR_MESHES = ['Rotor_0', 'Rotor_1', 'Rotor_2'] as const;
export const REQUIRED_KEY_MESHES / REQUIRED_LAMP_MESHES / REQUIRED_SOCKET_MESHES  // generated from ALL_LETTERS
export const REQUIRED_MESH_NAMES: readonly string[];              // 83 names
export const PLUG_COLORS: readonly string[];                      // 5 cable colors
export function validateMeshContract(root): { valid; foundCount; totalRequired; missing };   // DEV console.warn
```

The `scene-typecheck-mesh-contract` hook loads this module through Vite SSR and checks that `REQUIRED_MESH_NAMES` evaluates to exactly the 83 SPEC names, so generating the list from `ALL_LETTERS` is fine.

**Gap (task 2.5):** the motion constants are private literals in `EnigmaRig.tsx`, and two of them differ from SPEC:

| Constant | SPEC | Current code |
| --- | --- | --- |
| Key travel | `0.008` m | `KEY_DEPRESS_METERS = 0.012` |
| Lamp emissive color | `#ffb84d` | `#ffd055` (rig clone); `#ffb84d` in procedural material |
| Lamp intensity on | `4.0` | `8.5` |
| Rotor step | `2π/26` | `STEP_RADIANS = 2π/26` ✓ |

The target is to export `KEY_TRAVEL_M`, `ROTOR_STEP_RAD`, `LAMP_EMISSIVE`, `LAMP_INTENSITY_ON`, and `LAMP_INTENSITY_OFF` from `meshContract.ts`, and have `EnigmaRig` and `ProceduralEnigma` import them. The visual tuning (8.5 intensity, 12 mm travel) was presumably chosen deliberately, so the user must decide whether to restore the SPEC values or keep the tuned ones (task 2.5, decision D1).

### 5.3 Binding by Name

`EnigmaRig` holds `machineRoot` (the wrapping group) and builds `RigBindings` in a `useMemo` keyed on that root:

- `getObjectByName('Rotor_0..2')`, plus `Key_<L>` with its cached `baseY`, `Lamp_<L>`, and `Socket_<L>`, iterated over `ALL_LETTERS`.
- Materials are cloned per node: rotor materials get a hover emissive; lamp materials get `toneMapped = false` and use `emissiveMap = map` when textured; socket materials get `toneMapped = false`. No lit material is shared.
- Raycasts go through `findNamedTarget(e.object)`, which walks ancestors until a name matches `/^(?:Key_[A-Z]|Rotor_[012]|Socket_[A-Z])$/`, then calls `e.stopPropagation()`:
  - `Key_X` → `pressPhysicalKey(X)`
  - `Rotor_n` → `stepKeyPosition(n, shift ? −1 : +1)`
  - `Socket_X` → `clickPlugSocket(X)`
- `validateMeshContract(machineRoot)` runs on every bind. **Gap (task 2.4):** its result is ignored, so a GLB with missing nodes stays mounted instead of falling back to the procedural machine (SPEC §5.1, Req 17.3).

### 5.4 Per-Frame Animation

`useFrame` uses exponential smoothing `1 − e^(−k·dt)` with `dt` clamped to 0.05:

| Node | Target | Rate k |
| --- | --- | --- |
| `Rotor_<i>` | `−letterToIndex(livePositions[i]) × 2π/26`; the difference is wrapped to (−π, π] so `Z → A` moves one step forward | 16 |
| `Key_<L>` | `baseY − travel` while pressed, `baseY − 1.8 mm` on hover, otherwise `baseY` | 35 strike / 16 return |
| `Lamp_<L>` | `emissiveIntensity` → on value while `activeLamp === L`, else 0, plus a color lerp | 28 ignite / 9 decay |
| `Socket_<L>` | pending: amber pulse `1.6 + 0.9·sin(7t)`; paired: cable color 0.6 (1.1 on hover) | 14 |

The rig subscribes to `livePositions`, `pressedKey`, and `activeLamp` with selectors. That causes one React render per store change (per keypress), never per frame. Mutation happens on Three objects inside `useFrame`.

### 5.5 GLB Load & Fallback

```mermaid
stateDiagram-v2
  [*] --> GlbLoading: mount (modelMode = 'glb')
  GlbLoading: Suspense fallback = ProceduralEnigma (visible immediately)
  GlbLoading --> GlbMounted: useGLTF resolves → onLoaded → bind
  GlbLoading --> Procedural: ErrorBoundary catches (404 / SPA HTML / parse error)
  GlbMounted --> Procedural: validateMeshContract.valid === false  (planned, task 2.4)
  Procedural --> [*]
  GlbMounted --> [*]
```

- The Draco decoder is self-hosted (`public/draco/draco_decoder.{js,wasm}`, `draco_wasm_wrapper.js`) via `useGLTF(url, '/draco/')`.
- `useGLTF.preload` runs at module load. `LoadedGlbMachine` clones the scene and lightly re-tunes PBR (`envMapIntensity` 1.35, darkest colors lifted, cover material recolored).
- Store state is independent of which machine renders.

### 5.6 Plugboard Cables (deviation from SPEC wording)

SPEC §5.4 specifies `CatmullRomCurve3` + `TubeGeometry`. The implementation instead runs a **Verlet rope simulation**: 18 segments, gravity −2.6, 14 constraint iterations, fixed 1/120 s substeps, and sleep when settled. The rope drives a custom tube `BufferGeometry` (radius 2.8 mm, 8 radial segments) anchored to `Socket_*` world positions. The result is still a Three.js-generated sagging tube in up to 5 distinct `PLUG_COLORS`, with no cables in Blender. This deviation needs a user decision (decision D2): keep the Verlet ropes and treat SPEC's wording as superseded, or switch to the SPEC's curve approach.

### 5.7 Camera Presets (implemented)

| Preset | Position (m) | Target (m) |
| --- | --- | --- |
| `overview` | `[0.04, 0.36, 0.52]` | `[-0.05, 0.04, 0]` |
| `rotors` | `[0, 0.21, 0.04]` | `[0, 0.05, -0.105]` |
| `plugboard` | `[0, 0.03, 0.36]` | `[0, -0.025, 0.165]` |

OrbitControls: damping 0.07, distance 0.16–0.95, `maxPolarAngle = π/2 − 0.02`. A user drag cancels any running preset tween.

### 5.8 Text Rendering (gap)

drei `<Text>` (troika) is used for rotor letters, key and lamp labels, socket labels, and the lit-lamp overlay. No `font` prop is passed anywhere. Without one, troika resolves its default font from `cdn.jsdelivr.net` (`unicode-font-resolver`), which is a cross-origin runtime request and breaks Req 7.4. The fix (task 2.8) is to self-host a `.woff` font under `public/fonts/` and pass `font="/fonts/…"` to every `<Text>`. A shared constant keeps them consistent.

---

## 6. Zustand Store Contract (`src/store/useEnigmaStore.ts`)

`create<EnigmaStoreState>()` is called with no middleware: no `persist`, no `devtools`.

```ts
export type AppMode = 'encrypt' | 'decrypt';
export type CameraPreset = 'overview' | 'rotors' | 'plugboard';
export const ENV_DEMO_SECRET: string;

interface EnigmaStoreState {
  // mode & hash
  mode: AppMode;
  incomingHash: string | null;
  // key factor & live simulation
  keyConfig: MachineKeyConfig;                 // default { rotors: ['I','II','III'], positions: ['A','A','A'], plugboard: [] }
  livePositions: [Letter, Letter, Letter];
  passphrase: string;
  pendingPlugSocket: Letter | null;
  activeLamp: Letter | null;
  pressedKey: Letter | null;
  lastCipherTrace: string;                     // rolling, last 44 chars
  // payload & telemetry
  plaintextInput: string;
  generatedUrl: string | null;
  exceedsSoftUrlLimit: boolean;
  decryptedPlaintext: string | null;
  decryptError: string | null;
  encryptError: string | null;
  isProcessing: boolean;
  telemetry: ZkTelemetry | null;
  // playback, camera & UI
  cameraPreset: CameraPreset;
  isMuted: boolean;
  isInspectorOpen: boolean;
  isReplaying: boolean;

  setMode(mode): void;
  setRotorId(slot: 0|1|2, rotorId: RotorId): void;      // swaps if the wheel is already used
  stepKeyPosition(slot: 0|1|2, delta: number): void;
  setKeyPosition(slot: 0|1|2, letter: Letter): void;
  syncLiveToKey(): void;
  clickPlugSocket(letter: Letter): void;
  removePlugPair(index: number): void;
  clearPlugboard(): void;
  pressPhysicalKey(letter: Letter, holdMs?: number): void; // default 200 ms
  setPlaintextInput(text): void;
  setPassphrase(passphrase): void;
  setIncomingHash(hash): void;                              // accepts a full URL, #v1., or v1.
  pasteEnvDemo(): void;
  encryptAndBuildLink(): Promise<void>;
  decryptIncomingHash(): Promise<void>;
  startAutoTypeReplay(): void;                              // toggles; ≤ 64 letters, 185 ms apart
  stopAutoTypeReplay(): void;
  setCameraPreset(preset): void;
  toggleMute(): void;
  toggleInspector(): void;
  initFromUrlHash(hash: string): void;                      // called by App on mount + hashchange
}
```

### 6.1 Action Semantics

| Action | Writes | Side effects |
| --- | --- | --- |
| `setKeyPosition`, `stepKeyPosition` | `keyConfig.positions` **and** `livePositions` | ratchet; ignored while replaying |
| `setRotorId` | `keyConfig.rotors` | ratchet |
| `clickPlugSocket` | `pendingPlugSocket`, `keyConfig.plugboard` | relay tick on first click, plug snap on pair or removal; silently ignores a 6th pair |
| `pressPhysicalKey(L)` | `livePositions`, `pressedKey`, `activeLamp`, `lastCipherTrace` | key clack, ratchet × stepped count, relay; token-guarded timers clear the key (`holdMs`) and the lamp (`max(holdMs + 180, 450)`). **Never touches `keyConfig`.** |
| `syncLiveToKey` | `livePositions = keyConfig.positions`, stops replay | ratchet |
| `encryptAndBuildLink` | `isProcessing`, `generatedUrl`, `exceedsSoftUrlLimit`, `telemetry`, `encryptError` | `history.replaceState`; chime |
| `decryptIncomingHash` | `isProcessing`, `decryptedPlaintext` or `decryptError`, `telemetry` | chime or reject clunk |
| `initFromUrlHash` / `setIncomingHash` | `incomingHash`, `mode`, header-only `telemetry` | none |

**Gaps:**

- **Key changes (task 3.3):** every key-changing action rewrites `telemetry.canonicalKey` to the new key but keeps the old salt, IV, and ciphertext, and leaves `generatedUrl` in place. The Inspector then pairs a key with ciphertext it did not produce. Fix: clear `generatedUrl` and `telemetry` (encrypt mode) on key changes.
- **Manual input during replay (task 3.4):** neither `pressPhysicalKey` nor the global keydown handler checks `isReplaying`, so manual keys can interleave with a replay (Req 22.4).
- **6th plugboard pair (task 3.5):** it is rejected silently, with no notice (Req 11.6).

### 6.2 Store Rules

- No persistence of any kind. All state lives in memory.
- Module-level `replayTimer` and `keyPressToken` handle cancellation. Mode switches and `syncLiveToKey` clear the replay.
- `foley` is a singleton. The store calls `foley.setMuted()`, and foley never imports the store.
- `ENV_DEMO_SECRET` must contain clearly fake values. **Gap (task 3.6):** the current demo uses realistic-looking `whsec_live_…`, `sk-proj-…`, and `…@db.internal:5432/prod` strings, which secret scanners or a judge might flag.

---

## 7. Procedural Foley (`src/audio/foley.ts`)

The module exports one singleton, `foley`. Its public methods are `setMuted`, `isMuted`, `playKeyClack`, `playRotorRatchet(steppedCount = 1)` (clamped 1–3), `playPlugSnap`, `playLampRelay`, `playUnlockChime`, and `playRejectClunk`.

- `ensureContext()` returns `null` while muted or outside a browser. It lazily creates the `AudioContext` on the first play call, which always follows a user gesture, resumes it when suspended, and builds one shared noise buffer.
- The noise buffer is filled with `Math.random()`. This is the **only** allowed `Math.random` use in app code, because it is audio noise and not security material.
- Timbres follow SPEC §6: filtered noise plus a low thump for keys, a high-Q bandpass click for rotors, a double transient plus a body thud for plugs, a short tick for the relay, and a warm chord for unlock.

---

## 8. HUD

- `App.tsx` lays out a full-bleed `EnigmaScene` with `Hud` on top. It also registers the `hashchange` → `initFromUrlHash` listener and the global `keydown` → `pressPhysicalKey` listener, which ignores modifier keys, repeats, `INPUT`, `TEXTAREA`, `SELECT`, and contenteditable targets.
- `Hud.tsx` provides the brand, the mode toggle, camera presets, an out-of-sync badge (`Sync (live → key)`), mute, and the Inspector toggle.
- `EncryptPanel.tsx` provides rotor selectors (wheel, position, ±), the secret textarea, the `.env` demo, a password input, Encrypt & Copy, a copy-only action, the >8,000-character warning, and Auto-Type Replay.
- `DecryptPanel.tsx` provides hash input, a dial guide, a password input, Unlock, the decrypted output in a `<pre>`, and a copy action.
- `ZkInspector.tsx` shows the live canonical key (computed from `keyConfig`), KDF and cipher, salt, IV, plaintext / deflate / URL sizes, and ciphertext + tag in a height-capped scroll box.
- **Gap (task 3.7):** the passphrase inputs lack `autoComplete="off"` (Req 20.1), so browsers may offer to save the passphrase.

---

## 9. Security Design Notes

- **Threat model:** someone who sees the link (chat logs, history) sees only ciphertext. Browsers never send fragments in HTTP requests or `Referer` headers. **Gap (task 4.4):** `index.html` has no `<meta name="referrer" content="no-referrer">` and no production CSP.
- **Key-space honesty:** a uniformly random machine setup gives about 60 × 26³ × ~5.2·10⁹ ≈ 2⁵² keys. Default setups give close to zero entropy without a passphrase. PBKDF2 at 250k iterations raises the cost per guess but does not add entropy. The UI should encourage a passphrase.
- **Visual leakage:** Auto-Type Replay and the encrypt burst press plaintext letters on screen. Present them with the demo `.env`. The lamp trace is Enigma output, labeled as a visual effect, and never leaves memory.
- **Recommended production CSP:** `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'`. Troika creates its workers from blob URLs, and `connect-src` must allow `blob:` / `data:` for GLTF buffers.
- Full invariants: #[[file:.kiro/steering/zero-knowledge-security.md]]

---

## 10. Testing Strategy

### 10.1 Tooling

- Vitest 3, `environment: 'node'`, `include: ['src/**/*.test.ts']`. Tests set their own per-test timeouts (20–30 s) because each PBKDF2 run at 250k iterations takes about 100–400 ms. Iterations are never lowered for tests.
- The `core-logic-vitest` hook runs `npx --no-install vitest run` when files in `src/crypto/` or `src/enigma/` are saved.
- The `scene-typecheck-mesh-contract` hook runs `tsc --noEmit -p tsconfig.app.json` (the root `tsconfig.json` is solution-style, so a bare `tsc --noEmit` checks zero files) and then evaluates `REQUIRED_MESH_NAMES`.

### 10.2 Existing Coverage (11 tests, all passing)

`src/enigma/engine.test.ts`:
- historical vector `AAAAA` → `BDZGO` (I-II-III, AAA, UKW-B)
- reciprocity
- no self-encryption
- double-step `ADU → ADV → AEW → BFX`
- plugboard symmetry
- canonicalization and invalid configs

`src/crypto/zk.test.ts`:
- round-trip with passphrase (canonical key `…|P:QWE|S:AM,BT`, hex lengths, iterations)
- round-trip with an empty passphrase
- plugboard order invariance
- key sensitivity (rotor, position, plugboard, passphrase)
- tamper, malformed, and truncated hashes, plus the 64 KiB limit

### 10.3 Planned Additions (tasks 1.7, 1.8)

| Test | Expectation |
| --- | --- |
| Inflate guard | deflated (1 MiB + 1) zeros, encrypted with a known key → rejects with `/1 MiB/`, via the streaming path |
| Bit-flip tamper | flipping one bit in each of salt, IV, ciphertext body, and tag → `/Decryption failed/` |
| Version byte | byte 0 = `0x02` → `/Unsupported/` |
| Size boundary | exactly 65 536 B accepted; multi-byte UTF-8 counted in bytes |
| Freshness | two encryptions of the same input → different salt, IV, and hash |
| Telemetry hygiene | `JSON.stringify(telemetry)` contains neither the plaintext nor the passphrase |
| Stepped flags | `ADU` presses report `steppedRotors` `[F,F,T]`, `[F,T,T]`, `[T,T,T]` |
| Further historical vectors | SPEC §8.1 mentions `FTZMG`. Add it only after confirming its exact settings with an independent Enigma I simulator, and cite the source in the test. |

### 10.4 Static & Manual Checks

- `npx tsc --noEmit -p tsconfig.app.json`, `npx vitest run`, `npm run build` (currently clean; there is a >500 kB chunk warning that can be ignored for a hackathon).
- The dev console shows no mesh-contract warning for either machine.
- Browser E2E: encrypt → open the link in a private window → dial → unlock. A wrong dial shows the exact auth-failure copy. DevTools Network shows zero cross-origin requests (after task 2.8), and the Application tab shows empty storage.
