---
inclusion: always
---

# Zero-Knowledge & Cryptographic Integrity Invariants — ENIGMA Evolution Workstation

These rules are **non-negotiable**. If a requested change would break one, stop and tell the user before writing code. Sections 1 and 5–9 apply to all four machines. Sections 2–4 apply to the Classic `#v1.` wire format (`docs/SPEC.md` §3; requirements 1–8; design §2, §3, §9). Sections 10–13 cover ENIGMA II, Q, and ∞.

## 1. Approved Primitives & Randomness

- Symmetric crypto, KDFs, and randomness use `globalThis.crypto.subtle` and `globalThis.crypto.getRandomValues`: PBKDF2-SHA256, HKDF-SHA-256, AES-256-GCM.
- **The one sanctioned library exception** is `@noble/post-quantum`, pinned at `0.7.1`, for ML-KEM-512/768/1024 (FIPS 203) and ML-DSA-44/65/87 (FIPS 204). Web Crypto has no PQC. Its `@noble/hashes` dependency is used only for `sha256` public-key fingerprints. Do not upgrade, unpin, or swap these without asking.
- No other JavaScript crypto libraries (crypto-js, forge, tweetnacl, sjcl, other noble-* packages), no hand-rolled primitives, and no Node `crypto` polyfills in the bundle.
- `Math.random()` is **forbidden** for anything security-related. The single allowed app-code use is the audio noise buffer in `src/audio/foley.ts`.
- **Deterministic PRNGs** are allowed only where they cannot reach real key material:
  - `createSeededRandomSource` (Mulberry32, `src/quantum/random.ts`) is for Vitest runs only. Production BB84 uses `createCryptoRandomSource` (CSPRNG with unbiased rejection sampling).
  - `createDeterministicToyPrng` (`src/pqc/random.ts`) feeds only `src/pqc/playground/toyLwe.ts`.
  - The deterministic-seed options on `generateKemKeypair` / `generateDsaKeypair` / encapsulation exist for KAT tests. The store never passes them.
- If `crypto.subtle` is missing (insecure context), throw the existing "Web Crypto API … unavailable" error. Never fall back to anything weaker.

## 2. Classic Fixed Parameters (exported from `src/crypto/zk.ts`, never inlined, never configurable at runtime)

| Constant | Value |
| --- | --- |
| `PBKDF2_ITERATIONS` | `250_000` (PBKDF2, hash `SHA-256`) |
| `SALT_BYTES` | `16`, fresh per encryption |
| `IV_BYTES` | `12`, fresh per encryption, never reused |
| Key | `AES-GCM`, `length: 256`, `extractable: false`, usages `['encrypt']` **or** `['decrypt']` (never both); base key `['deriveKey']` only |
| `GCM_TAG_BYTES` | `16` (WebCrypto default 128-bit tag) |
| `MAX_PLAINTEXT_BYTES` | `65_536` UTF-8 bytes, checked **before** deflate or KDF |
| `MAX_INFLATED_BYTES` | `1_048_576`. It must abort *during* inflation (streaming `Inflate`), not after full allocation. Today `decryptSecret` still uses `inflateSync` + a post-check (open item tasks.md 1.7). |
| `SOFT_URL_HASH_WARN_LENGTH` | `8_000` chars, warning only |
| `CRYPTO_VERSION` / `HASH_PREFIX` | `0x01` / `'#v1.'` |

Tests use the shipped constants. Never add an iterations override.

## 3. Classic Constant-Format Canonicalization

- Use exactly one function, `canonicalizeMachineKey(config)` in `src/enigma/engine.ts`, with exactly one format:
  `ENIGMA-ZK-V1|R:${rotors.join('-')}|P:${positions.join('')}|S:${pairs}`
- Pairs: sort the letters inside each pair, sort the pairs with plain `<` / `>` code-unit comparison, and join with `,`. Empty → `NONE`.
- **Never** use `localeCompare`, `Intl`, `toLocaleUpperCase`, `JSON.stringify` of the config, alternate templates, or whitespace in key material.
- `validateMachineConfig` runs at runtime before canonicalizing: 3 distinct rotors from I–V, 3 letters `A`–`Z`, 0–5 disjoint pairs, no self-loops. Invalid input throws. Never "repair" a bad config silently.
- The same canonical string feeds the IKM (`${passphrase}\x00${canonicalKey}`), the AAD (`v1|${canonicalKey}`), and the Inspector. Encode with `TextEncoder` (UTF-8).
- Only `keyConfig` is key material. `livePositions` (animation state) must **never** reach `encryptSecret` / `decryptSecret`.
- Changing the canonical format, the IKM layout, or the AAD breaks every existing link. Doing so requires a new wire version (`0x02`, `#v2.`), not an in-place edit.

## 4. Classic AAD Binding

- Pass `additionalData = utf8("v1|" + canonicalKey)` on **both** encrypt and decrypt.
- Never drop the AAD to "simplify" the code. It binds the ciphertext to the wire version and the mechanical setup.
- On decrypt failure, throw exactly *"Decryption failed: mechanical rotor/plugboard configuration or passphrase does not match."* Do not reveal which factor was wrong.

## 5. Zero Persistence (all machines)

Plaintext, passphrases, `keyConfig`, canonical keys, IKM, `CryptoKey`s, QKD key bits, ML-KEM shared secrets, ML-KEM / ML-DSA secret keys, decrypted output, and ciphertext must **never** be written to:

- `localStorage`, `sessionStorage`, `IndexedDB`, Cache Storage, cookies, or Service Workers
- URL query parameters (`?…`) or path segments
- Zustand `persist` middleware or any "remember my settings" feature

The **only** transport is the Classic URL hash fragment `#v1.<base64url>`, written with `history.replaceState` so no extra history entry is created. ENIGMA II, Q, and ∞ never write to the URL. UI preferences (mute, camera, active machine, playback speed) stay in memory.

## 6. Zero Network Leakage

- No `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, or `EventSource` carrying app data.
- Allowed runtime requests are same-origin static assets only: the bundle, `/models/enigma_machine.glb`, `/models/enigma_ii.glb`, `/models/enigma_q.glb`, `/models/enigma_infinity.glb`, `/draco/*`, and self-hosted fonts under `/fonts/`.
- Not allowed: analytics, error reporting, CDN fonts (including troika's default `<Text>` font from `cdn.jsdelivr.net`), CDN HDRIs (`<Environment preset>`), CDN Draco, and remote images.
- `index.html` must have `<meta name="referrer" content="no-referrer">`, and production builds get the CSP from design §9. Both are still open (tasks.md 4.4).

## 7. No Secret Material in Logs, Errors, Telemetry, or Displays

- Never `console.*` plaintext, passphrases, IKM, keys, shared secrets, QKD key bits, or decrypted text in any build mode. The only logs are the DEV-only mesh-contract warnings (`[EnigmaRig]`, `[EnigmaIIRig]`, `[QuantumRig]`, `[InfinityRig]`). Keep it that way.
- Error messages carry only non-secret context (limits, versions, byte counts). Never interpolate a passphrase, plaintext, or config into a crypto-failure message.
- `ZkTelemetry` contains only `version`, `saltHex`, `ivHex`, `canonicalKey`, `ciphertextHex`, `plaintextBytes`, `compressedBytes`, `urlLength`, and `iterations`.
- ENIGMA II, Q, and ∞ inspectors, `CanvasTexture` displays, and event logs show **public** values only: IV, ciphertext, auth tag, KEM ciphertext, public-key fingerprints, signature sizes, QBER, bit counts, and status. The ∞ `KemPublicMetadata` / `DsaPublicMetadata` / `EnvelopePublicSummary` types define what may be shown. Never add secret-key or shared-secret bytes to them.
- `CryptoKey`s stay non-extractable. Never call `exportKey`.

## 8. Input Handling at Trust Boundaries

- `#v1.` parse order: normalize (URL → fragment) → prefix → non-empty → strict Base64url (`^[A-Za-z0-9\-_]+$`, `len % 4 !== 1`) → length ≥ 45 B → version byte → canonicalize → KDF → decrypt → capped inflate → `TextDecoder('utf-8', { fatal: true })`.
- Every decrypt path (Classic, II, Q, ∞) decodes with `TextDecoder('utf-8', { fatal: true })`.
- Render decrypted text as text only (`<pre>{text}</pre>`). Never use `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`.
- Base64 conversion works in bounded chunks (currently 32 KiB). Never spread an entire large `Uint8Array` into one call.
- Binary envelope parsing (∞) is length-prefixed and bounds-checked, and throws on truncation.
- Passphrase inputs: `type="password"`, `autoComplete="off"`, `spellCheck={false}`. `autoComplete="off"` is still missing on the Classic panels (tasks.md 3.7).

## 9. Honest UX

- Do not claim "military-grade", "unbreakable", "quantum-safe network", or "FIPS-validated". The Classic mechanical setup alone gives at most about 2⁵² keys. Encourage a passphrase.
- The Enigma lamp output (all machines) is a visual simulation, not the encryption. Do not present it as ciphertext.
- ENIGMA Q is a classical-computer **simulation** of BB84. Keep `QKD_AES_DISCLAIMER` visible wherever QKD-derived AES output is shown.
- ENIGMA ∞ runs standardized algorithms in a browser JS runtime, which is not a CMVP / FIPS 140-3 validated module. Keep `PQC_IMPLEMENTATION_LIMITATIONS` and `PQC_STANDARDS_REFERENCES` in the Inspector.
- Toy math (lattice, Toy LWE, polynomial rollers, patchbay) is badged as toy/educational everywhere it appears (`TOY_LWE_DISCLAIMER`, "TOY MODULAR ARITHMETIC").
- `ENV_DEMO_SECRET` contains only obviously fake values (`demo`, `DO_NOT_USE`, `localhost`). No `live`, `prod`, or realistic internal hostnames. The current string still violates this (tasks.md 3.6).

## 10. ENIGMA II — AES-256-GCM Cartridge (`src/crypto/aesGcm.ts`)

- Keys come only from `crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])`. One cartridge serves both directions, so both usages are allowed here. This is the one difference from §2.
- Every encryption allocates a fresh 96-bit IV from `getRandomValues` and records it in the cartridge's `usedNonces`. A repeated IV is rejected, never reused.
- 128-bit tag (`AES_GCM_TAG_BYTES = 16`), optional AAD verified on decrypt, `AES_GCM_MAX_PLAINTEXT_BYTES = 65_536`.
- The cartridge badge ID is random and never derived from key material.
- `tamperLastByte()` returns a modified **copy** and must make decryption fail.

## 11. ENIGMA Q — BB84 Simulation (`src/quantum/`, `src/crypto/qkdBridge.ts`)

- The engine stays pure and framework-free, with randomness injected through `RandomSource` (§1).
- Physics constants stay canonical: states `H, V, D, A`; Born rule `P(+) = (1 + r·n) / 2`; projective collapse; symmetric Pauli channel at `0 | 0.05 | 0.15 | 0.25`; Eve intercept-resend.
- Parameter estimation uses Fisher-Yates sampling (`DEFAULT_SAMPLE_RATIO = 0.3`, `MIN_QBER_SAMPLE_SIZE = 4`) and aborts at `DEFAULT_ABORT_THRESHOLD = 0.11`.
- Privacy amplification is a GF(2) Toeplitz hash. `canUseQkdForAes256` allows AES only when the status is `extracted`, `estimatedSecretBits >= MIN_AES256_SECRET_BITS` (`320`), and the key is exactly 32 bytes.
- When QBER aborts or material is insufficient, Stage 2 (AES) stays visibly **locked**. Never fall back to a CSPRNG key or a weaker key to "make the demo work".
- The QKD key is imported non-extractable. Each encryption uses a fresh IV.
- Known gap: the extracted `privacy.keyBytes` currently sits in `useQuantumStore` state (never persisted, logged, or displayed). Do not add new readers of it. Moving it into a module-scope vault is `.kiro/specs/enigma-q/tasks.md` 8.2.

## 12. ENIGMA ∞ — Post-Quantum Envelope (`src/pqc/`)

- Pipeline: `ML-KEM → HKDF-SHA-256 → AES-256-GCM → ML-DSA`.
  - HKDF: Web Crypto, 32-byte shared secret only, `HKDF_SALT_BYTES = 32` fresh per envelope, info `ENIGMA-INFINITY-V1-AES256GCM`, non-extractable AES-256-GCM output key.
  - AES-GCM: 12-byte IV, 16-byte tag, AAD = `buildCanonicalAadBytes` (magic `ENIGMAINF1`, `ENVELOPE_PROTOCOL_VERSION = 1`, KEM/DSA codes, salt, IV, both public-key fingerprints).
  - ML-DSA signs the canonical length-prefixed binary envelope, never JSON.
- `@noble/post-quantum` argument order is `verify(signature, message, publicKey)`. Audit any call against the `.d.ts`.
- Secret keys and shared secrets live only in module-scope session maps inside `kem.ts`, `signatures.ts`, and `messageDemo.ts`. They are released with `release*Session` / `releaseDemoBundle` and wiped with `zeroize()`. They never enter a Zustand store, React state, or props.
- Tamper experiments always mutate a **copy** (`evaluateTamperOnDemoCopy`) and must be rejected. Turning tamper off restores the verified original via `restoreUntamperedDemoResult`.
- Compare secrets with `constantTimeEqual`.
- Changing the envelope layout, AAD, or HKDF info requires bumping `ENVELOPE_PROTOCOL_VERSION`.

## 13. Toy-Math Isolation (`src/pqc/playground/`)

- The playground (5×5×3 lattice, Toy LWE `b = A·s + e (mod q)`, `x⁴ + 1` polynomial rollers, 3-cable patchbay) is educational only.
- It imports only `../types`, `../random` (`createDeterministicToyPrng`), and its own files. It never imports `kem.ts`, `signatures.ts`, `envelope.ts`, or `messageDemo.ts`, and real crypto never imports from it.
- Playground values (toy `q`, toy secrets, lattice points) never feed a KDF, a key, or an IV.

## Pre-Merge Checklist

- [ ] Searching `src/` (excluding `*.test.ts`) for `localStorage|sessionStorage|indexedDB|document\.cookie|dangerouslySetInnerHTML|innerHTML|URLSearchParams|exportKey|persist\(` returns nothing.
- [ ] `Math\.random` appears in code only in `src/audio/foley.ts`. (The guide text in `QuantumGuides.tsx` mentions it in a string; that is fine.)
- [ ] `createSeededRandomSource` appears only in tests; `createDeterministicToyPrng` only in `src/pqc/playground/`.
- [ ] `fetch(` does not appear in app code.
- [ ] `@noble/post-quantum` is still pinned to `0.7.1` in `package.json`.
- [ ] `npm test` is green (round-trip, key sensitivity, tamper, bounds, QBER abort, PQC KATs).
- [ ] The DevTools Network tab shows zero cross-origin requests, and the Application tab shows empty storage after exercising all four machines.
