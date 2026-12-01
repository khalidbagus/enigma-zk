# Design Document — ENIGMA II (Generation I, `enigma_ii`)

## Overview

ENIGMA II adds a second, independent machine to the workstation. It shares the Canvas, HUD shell, foley singleton, and `PlugboardCables` with the Classic machine. It owns its own GLB, mesh contract, rig, store, and crypto module. Nothing in the Classic ZK path (`zk.ts`, `engine.ts` canonicalization, `#v1.` hash) is touched.

The machine plays two roles, kept strictly apart:

1. **Real cryptography.** `aesGcm.ts` performs Web Crypto AES-256-GCM with a non-extractable CSPRNG key held in a "cartridge".
2. **Educational visualization.** The round row, GHASH matrix, rotors, lamps, and plugboard animate a *conceptual* picture of AES-GCM. None of them influence key, IV, or AAD material.

This document describes the implemented architecture. Requirements: #[[file:.kiro/specs/enigma-ii/requirements.md]].

---

## 1. Architecture

```mermaid
flowchart TB
  subgraph UI["React UI"]
    APP[App.tsx<br/>keydown → active machine]
    HUD[Hud.tsx<br/>machine switcher, presets]
    PANEL[EnigmaIIPanel.tsx]
  end
  subgraph SCENE["src/scene"]
    ES[EnigmaScene.tsx<br/>ENIGMA_II_X = -0.30]
    RIG[EnigmaIIRig.tsx]
    MC[enigmaIIMeshContract.ts]
    CAB[PlugboardCables.tsx<br/>world-anchored]
    GLB[(public/models/enigma_ii.glb)]
  end
  STORE[(useEnigmaIIStore.ts)]
  subgraph CORE["Pure core"]
    AES[crypto/aesGcm.ts]
    ENG[enigma/engine.ts<br/>stepAndEncipher (visual only)]
  end
  WC[[crypto.subtle]]
  FOLEY[audio/foley.ts]

  APP & HUD & PANEL --> STORE
  RIG -->|pointer → actions; selectors| STORE
  RIG --> MC
  RIG --> GLB
  RIG --> CAB
  STORE --> AES --> WC
  STORE --> ENG
  STORE --> FOLEY
```

### 1.1 Files

| File | Role |
| --- | --- |
| `src/crypto/aesGcm.ts` | `generateAesCartridge`, `encryptAesGcm`, `decryptAesGcm`, `tamperLastByte`, constants `AES_GCM_IV_BYTES = 12`, `AES_GCM_TAG_BYTES = 16`, `AES_GCM_MAX_PLAINTEXT_BYTES = 65_536`. Imports only `bytesToHex` from `zk.ts`. |
| `src/store/useEnigmaIIStore.ts` | Cartridge, crypto results, `AesPhase` / `GhashState` machines, transport, inherited hardware. |
| `src/scene/enigmaIIMeshContract.ts` | `II_AES_ROUND_NAMES`, `II_GCM_CELL_NAMES`, `II_REQUIRED_UPGRADE_NAMES`, `II_REQUIRED_MESH_NAMES` (126), `classifyEnigmaIINodeName`, `resolveEnigmaIITarget`, `validateEnigmaIIMeshContract`. |
| `src/scene/EnigmaIIRig.tsx` | GLB load, bindings, `useFrame` animation, OLED `CanvasTexture`s, pointer handlers, active-lamp `<Text>` overlay. |
| `src/components/EnigmaIIPanel.tsx` | Plaintext/AAD inputs, cartridge controls, Encrypt/Decrypt/Tamper, round buttons 1–14, transport, hex readouts. |
| `src/audio/foley.ts` | `playAesBoot`, `playAesRoundTick`, `playGhashConfirm`, `playCartridgeInsert`, `playAuthSuccess`, `playAuthReject`. |

---

## 2. Cryptographic Data Flow

```mermaid
sequenceDiagram
  participant U as User
  participant S as useEnigmaIIStore
  participant C as aesGcm.ts
  participant W as crypto.subtle
  U->>S: insertKeyCartridge()
  S->>C: generateAesCartridge() (if none)
  C->>W: generateKey(AES-GCM 256, extractable=false, [encrypt, decrypt])
  U->>S: runEncrypt()
  S->>C: encryptAesGcm(plaintext, cartridge, aad)
  C->>C: allocateUniqueIv() (getRandomValues, usedNonces)
  C->>W: encrypt({iv, additionalData, tagLength 128})
  C-->>S: ciphertext, tag, iv (+ hex)
  S->>S: aesRoundSequence() → ghashCellSequence() → ghashAuthSuccess()
  U->>S: runDecrypt() / runTamperTest()
  S->>C: decryptAesGcm(ct+tag | tamperLastByte(copy), iv, cartridge, aad)
  C->>W: decrypt → throws on tag mismatch
  S->>S: VERIFIED + plaintext, or REJECTED + ghashAuthFailure()
```

- One cartridge key serves both directions, so usages are `['encrypt', 'decrypt']` (see `zero-knowledge-security.md` §10; this differs from Classic §2 on purpose).
- `allocateUniqueIv` retries up to 8 times and throws if no fresh nonce is found. With 96-bit random IVs this never happens in practice; the check makes reuse impossible by construction.
- Decryption uses `TextDecoder('utf-8', { fatal: true })`.
- The cartridge badge ID comes from 4 separate random bytes and is never derived from the key.

---

## 3. Visual State Machines

### 3.1 AES round schedule (conceptual)

| `AesPhase` | `currentRound` | Indicators | Label (`describeAesRound`) |
| --- | --- | --- | --- |
| `IDLE` | 0 | all dim | Standby |
| `BOOTING` | 0 | sweep | `playAesBoot` |
| `ADD_ROUND_KEY_0` | 0 | none lit | Initial AddRoundKey (round 0 whitening) |
| `ROUNDS_1_13` | 1–13 | `II_AES_ROUND_01..13` sequential | SubBytes → ShiftRows → MixColumns → AddRoundKey |
| `FINAL_ROUND_14_NO_MIX` | 14 | `II_AES_ROUND_14` | SubBytes → ShiftRows → AddRoundKey (no MixColumns) |
| `GHASH` | 14 | GHASH sequencing | — |
| `COMPLETE` / `PAUSED` / `ERROR` | — | hold | — |

`aesRoundStep` advances one round; `aesRoundPause` freezes; `aesRoundHighlight(n)` pins one indicator for inspection. Every label carries "Conceptual" because Web Crypto exposes no round state.

### 3.2 GHASH

`GhashState`: `IDLE → ACTIVE → SEQUENCING (ghashActiveCells 1..16) → SUCCESS | FAILURE`. Colors: active gold `#ffc857`, idle `#d6a344`, success `#34d399`, failure `#ef4444`.

### 3.3 Timers

Module-level `aesTimer` and `ghashTimer` are cleared by `clearAesTimer` / `clearGhashTimer` before every new sequence and on `resetAll`. A per-press `iiKeyToken` guards key/lamp release timers.

---

## 4. Scene & Mesh Binding

### 4.1 Contract

- Required: 83 Baseline_Nodes + 43 `II_*` (see requirements 4.3). The GLB contains 80 `II_*` nodes in total. The others (bezels, screws, conduits, trims, `II_KEY_CARTRIDGE_RING`, rotor markers) are decorative or optional.
- `EXACT_UPGRADE_TARGET_SET` = `II_KEY_CARTRIDGE`, `II_KEY_CARTRIDGE_RING`, `II_KEY_CARTRIDGE_SLOT`, `II_CIPHERTEXT_DISPLAY`, `II_AUTH_TAG_DISPLAY`.
- Regexes: `^Key_[A-Z]$`, `^Rotor_[012]$`, `^Socket_[A-Z]$`, `^II_AES_ROUND_(?:0[1-9]|1[0-4])$`, `^II_GCM_CELL_(?:0[1-9]|1[0-6])$`.
- `resolveEnigmaIITarget` walks `parent` until a classification succeeds, which handles GLTFLoader's multi-material primitive splitting (`Key_Q` → `Key_Q_primitive_0`).

### 4.2 Motion & materials

| Part | Motion | Value |
| --- | --- | --- |
| `Rotor_0..2` | local X, `2π/26` per step, shortest path | `STEP_RADIANS` |
| `Key_*` | local −Y press, hover dip | `KEY_DEPRESS_METERS = 0.012`, `HOVER_KEY_DIP_METERS = 0.0018` |
| `Lamp_*` | emissive fade | unlit `#b8b2a6`, lit `#fff4d0` |
| `II_KEY_CARTRIDGE` | lerp between eject/insert anchors | world positions of `II_KEY_EJECT_ANCHOR` / `II_KEY_INSERT_ANCHOR` |
| `II_AES_ROUND_*`, `II_GCM_CELL_*`, LEDs | emissive color/intensity | cloned per node |

Materials for every independently lit node are cloned in `useEffect`, and the originals are restored and the clones disposed on cleanup (StrictMode-safe). Smoothing uses `1 − e^(−k·dt)` with `dt ≤ 0.05`.

### 4.3 OLED displays

Two offscreen canvases render ciphertext hex and tag hex in monospace (`bold 20/26px` and `18/24px`). A `CanvasTexture` replaces the display material's map. It repaints only when the hex strings change and is disposed on unmount.

### 4.4 Staging

The rig receives `position=[ENIGMA_II_X, 0, 0]` on its machine group only. `PlugboardCables` is a sibling at world origin and reads `Socket_*` world positions. Camera presets `overview`, `classic`, `enigmaII`, `rotors`, `plugboard`, `aesEngine`, `ghash` live in `EnigmaScene.tsx` `getCameraPose` and are relative to the active machine X.

---

## 5. Store Contract (abridged)

| Group | State | Actions |
| --- | --- | --- |
| Crypto | `mode`, `plaintext` (default `DEFAULT_ENIGMA_II_PLAINTEXT`), `aad`, `cartridge`, `keyInserted`, `keyCartridgeStatus`, `ciphertextWithTag`, `ivBytes`, `ciphertextHex`, `authTagHex`, `ivHex`, `decryptedText`, `authStatus`, `error`, `isCryptoBusy` | `setMode`, `setPlaintext`, `setAad`, `insertKeyCartridge`, `ejectKeyCartridge`, `rotateKeyCartridge`, `getKeyCartridgeStatus`, `runEncrypt`, `runDecrypt`, `runTamperTest` |
| AES visual | `aesPhase`, `currentRound`, `highlightedRound`, `roundLabel`, `isSequencePlaying`, `isSequencePaused` | `aesSystemBoot`, `aesRoundHighlight`, `aesRoundSequence`, `aesRoundPause`, `aesRoundStep`, `aesRoundReset` |
| GHASH visual | `ghashState`, `ghashActiveCells` | `ghashActivate`, `ghashCellSequence`, `ghashAuthSuccess`, `ghashAuthFailure`, `ghashReset` |
| Transport | — | `replaySequence`, `pauseSequence`, `stepSequence`, `resetAll` |
| Hardware | `rotorPositions`, `rotorRoles`, `pressedKey`, `activeLamp`, `plugboard`, `pendingPlugSocket`, `lastCipherTrace` | `pressPhysicalKey`, `stepRotor`, `clickPlugSocket`, `clearPlugboard` |

The `CryptoKey` lives in store state as an opaque, non-extractable handle. Its bytes cannot be read or serialized.

---

## 6. Security Notes

- Real crypto is in `aesGcm.ts` only. The store is its only caller.
- The rotors run `stepAndEncipher` with fixed rotors `I-II-III` for the lamp trace only. That output is labeled educational and never feeds AES.
- No persistence and no URL writes. Errors carry only guidance text or the Web Crypto failure message.

## 7. Testing Strategy

| Suite | Covers |
| --- | --- |
| `src/crypto/aesGcm.test.ts` (4) | non-extractable 256-bit key + AAD round-trip; 16-run unique IVs; tampered tag/ciphertext, wrong AAD, wrong cartridge rejected; empty and oversized plaintext rejected |
| `src/scene/enigmaIIMeshContract.test.ts` (3) | nested multi-material resolution; broad-prefix / out-of-range rejection; full-root validation |

Store behavior (cartridge lifecycle, timers, tamper-on-copy) is verified only in the browser today (tasks.md 3.1).
