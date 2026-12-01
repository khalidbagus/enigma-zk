# ENIGMA ∞ — Cryptography Specification

## 1. Cryptographic Standards & Primitives

**ENIGMA ∞** executes genuine client-side Post-Quantum Cryptography using `@noble/post-quantum` v0.7.1 combined with browser Web Crypto API primitives:

| Layer | Standard | Primitive / Parameters | Role in Pipeline |
|---|---|---|---|
| Key Establishment | NIST FIPS 203 | `ML-KEM-512` (`800 B` ek / `1,632 B` dk / `768 B` CT)<br>`ML-KEM-768` (`1,184 B` ek / `2,400 B` dk / `1,088 B` CT)<br>`ML-KEM-1024` (`1,568 B` ek / `3,168 B` dk / `1,568 B` CT)<br>Shared Secret: `32 B` | Recipient generates `(ek, dk)`; Sender encapsulates against `ek` (`CT, K_S`); Recipient decapsulates (`K_R`) with implicit rejection on invalid CT |
| Key Derivation | RFC 5869 (Web Crypto) | `HKDF-SHA-256`, `32 B` random salt, info `'ENIGMA-INFINITY-V1-AES256GCM'` | Derives unique 256-bit `AES-GCM` `CryptoKey` from established `32 B` ML-KEM secret |
| Payload Confidentiality & Integrity | NIST SP 800-38D (Web Crypto) | `AES-256-GCM`, `12 B` random IV, `16 B` tag, canonical AAD | Encrypts UTF-8 plaintext bytes binding envelope header + salt + IV + PK fingerprints via AAD |
| Digital Signature | NIST FIPS 204 | `ML-DSA-44` (`1,312 B` pk / `2,560 B` sk / `2,420 B` sig)<br>`ML-DSA-65` (`1,952 B` pk / `4,032 B` sk / `3,309 B` sig)<br>`ML-DSA-87` (`2,592 B` pk / `4,896 B` sk / `4,627 B` sig) | Sender signs canonical serialized unsigned envelope (`encodeUnsignedEnvelopeBytes`); verifier checks against bound `trustedPublicKey` |

> **Important Security Verification Note:** `@noble/post-quantum` expects argument order `dsa.verify(signature, message, publicKey)` (signature first, message second, public key third). This order is enforced in `src/pqc/signatures.ts`.

---

## 2. Signed Binary Envelope Framing (`src/pqc/envelope.ts`)

1. **Unsigned Canonical Framing:**
   - 10-byte magic `'ENIGMAINF1'` (`Uint8Array`)
   - `u16` protocol version (`1`)
   - `1 B` KEM algorithm code (`1=ML-KEM-512`, `2=ML-KEM-768`, `3=ML-KEM-1024`)
   - `1 B` DSA algorithm code (`1=ML-DSA-44`, `2=ML-DSA-65`, `3=ML-DSA-87`)
   - Length-prefixed `u32` chunks: `kemCiphertext`, `hkdfSalt`, `iv`, `aesCiphertext`, `authTag`, `recipientKemPkFingerprint`, `senderDsaPkFingerprint`.
2. **Signed Envelope Framing:**
   - `[u32 len][unsignedBytes][u32 len][signature]`.
   - `decodeSignedEnvelopeBytes()` validates magic bytes, algorithm codes, chunk offsets, and rejects trailing bytes or truncated chunks before cryptographic processing.
3. **Canonical AAD:**
   - Encodes protocol version, KEM/DSA codes, HKDF salt, IV, and both sender DSA + recipient KEM public-key fingerprints so header swaps or context mismatches fail AES-GCM authentication immediately.
4. **Total `ML-KEM-768` + `ML-DSA-65` + `"HELLO"` Signed Envelope Size:** `4,530` bytes (verified in automated suite and live browser runs).

---

## 3. Tamper-on-Copy Layer Isolation (`src/pqc/messageDemo.ts`)

Every tamper experiment mutates a fresh copy and preserves the original verified session bundle for clean restoration when Tamper is toggled `OFF`:

| Tamper Target | Mutated Artifact (Copy Only) | Verification Failure Layer | Recovered Message |
|---|---|---|---|
| `message` | Encrypted payload byte inside copied `unsignedBytes` | `signature` (ML-DSA halts before decryption) | `null` (zero plaintext disclosed) |
| `signature` | Bit flip in copied ML-DSA signature | `signature` (ML-DSA verify returns `false`) | `null` |
| `signed_envelope` | Canonical header byte flip in copied `unsignedBytes` | `signature` (and malformed framing rejected by decoder) | `null` |
| `kem_ciphertext` | Valid-length copied ML-KEM CT modified by XOR `0xa5` | `kem` (ML-KEM implicit rejection yields mismatching secret -> downstream AES-GCM fails) | `null` |
| `aes_ciphertext` | Copied `aesCiphertext` byte flipped under valid ML-KEM secret | `aes_gcm` (Web Crypto GCM authentication tag check rejects ciphertext) | `null` |

---

## 4. Secret Zeroization, Boundary & Limitations

- Raw keys (`dk`, `sk`) and raw shared secrets (`K_S`, `K_R`) are stored exclusively inside private closures in `src/pqc/kem.ts` and `src/pqc/signatures.ts`, compared in constant time (`constantTimeEqual`), and explicitly zeroed (`Uint8Array.fill(0)`) on release/cleanup.
- **No secret fields in UI or telemetry:** `KemPublicMetadata`, `DsaPublicMetadata`, `EnvelopePublicSummary`, `InfinityEvent`, and `CanvasTexture` displays contain only byte counts, timings, and truncated SHA-256 fingerprints (`XXXX YYYY`).
- **Explicit Implementation Limitations:** Runs `@noble/post-quantum` v0.7.1 + Web Crypto in client-side browser JavaScript; not a CMVP / FIPS 140-3 validated cryptographic module.
- **Toy Math Isolation Boundary:** The interactive 3D `5×5×3` lattice, 4×4 Toy LWE (`q=17`), and 4-coefficient negacyclic ring `Z_q[x]/(x^4+1)` exist purely for interactive visual intuition and never participate in standardized ML-KEM or ML-DSA key/signature math.
