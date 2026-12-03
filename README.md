# ENIGMA Evolution Workstation

> **Kiroween 2026 — Resurrection Category**  
> Resurrecting the WWII Enigma machine into a four-generation interactive 3D cryptographic workstation running 100% client-side in your browser.

![ENIGMA Four-Generation Lineup](docs/renders/enigma_family_lineup.png)

**Live Demo:** https://enigma-zk-2026.web.app | **Demo Video:** https://youtu.be/FAUm9CdvpPs | **Repository:** https://github.com/khalidbagus/enigma-zk

---

## Demo Video (2:32)

- **[Watch the Kiroween 2026 Walkthrough](https://youtu.be/FAUm9CdvpPs)** — Traces all four cryptographic eras live in the browser (Classic ENIGMA ZK, ENIGMA II, ENIGMA Q, and ENIGMA ∞) along with the `.kiro/` spec-driven workflow and automated verification suite (`83/83` mesh contract, `13` Vitest suites, `74` unit tests).

## Illustrated User Guide

With Classic ZK’s default settings, press `A` five times and watch `BDZGO` appear in the cipher stream. Then try the other machines and see their readouts change as you send, verify, and tamper with sample messages.

**[Start the five-minute tour →](docs/guide/index.md)**

| [Send a message through the AES Bridge](docs/guide/enigma-q.md#establish-a-key-and-send-a-message) | [Move the query point in ENIGMA ∞](docs/guide/enigma-infinity.md#explore-math-lab) |
| :---: | :---: |
| [![ENIGMA Q in the browser with its glowing Bloch sphere, AES Bridge, and protocol telemetry](docs/guide/images/enigma-q-walkthrough.jpg)](docs/guide/enigma-q.md#establish-a-key-and-send-a-message) | [![ENIGMA Infinity in the browser with its 3D lattice, Math Lab controls, and Inspector](docs/guide/images/enigma-infinity-math.jpg)](docs/guide/enigma-infinity.md#explore-math-lab) |

- Reproduce rotor double-stepping and unlock a sample `#v1.` link. [Classic ENIGMA ZK walkthrough](docs/guide/classic-zk.md)
- Flip a byte in a copy of an authentication tag, watch AES-GCM reject it, and compare rounds 13 and 14. [ENIGMA II walkthrough](docs/guide/enigma-ii.md)
- Switch on Eve and watch for a rising error rate and key rejection in the Inspector. [ENIGMA Q walkthrough](docs/guide/enigma-q.md)
- Verify a signed envelope, tamper with its signature, then explore the 75-point lattice and patchbay. [ENIGMA ∞ walkthrough](docs/guide/enigma-infinity.md)

---

## The Resurrection Story

Instead of treating the WWII Enigma as a static museum artifact, **ENIGMA Evolution Workstation** resurrects its tactile walnut-and-brass industrial design across **four interactive eras of cryptography** — side by side on one unified 3D bench, with real cryptography, real Verlet cable physics, live hardware displays, and 100% procedural Web Audio mechanical foley:

| Generation | Machine | Era / Paradigm | Real Cryptographic Engine | Interactive 3D Highlights |
| :--- | :--- | :--- | :--- | :--- |
| **Gen 0** | **Classic ENIGMA ZK** | Mechanical Secrecy → Zero-Knowledge Link Sharing | Authentic Enigma I/M3 (`I–V`, `UKW-B`, double-stepping) + Web Crypto `PBKDF2-SHA256` (250k iters) + `AES-256-GCM` + `fflate` (`#v1.<base64url>`) | 83-node interactive machine, 18-segment Verlet plugboard cable physics with collision stacking, HDR incandescent lampboard, 3-stage cinematic decrypt |
| **Gen I** | **ENIGMA II** | Modern Symmetric Authenticated Encryption | Non-extractable Web Crypto `AES-256-GCM` key cartridges, unique 96-bit nonces, 128-bit GCM auth tag + AAD, live tamper rejection | 124-node baseline-inherited upgrade, 14-round AES core, 4×4 GHASH matrix, animated removable key cartridge, live OLED ciphertext & tag displays |
| **Gen II** | **ENIGMA Q** | Quantum Key Distribution (BB84) | Pure-TypeScript BB84 simulator (`crypto.getRandomValues()`), Born-rule collapse, Pauli depolarizing noise, Eve intercept-resend, `11%` QBER abort, GF(2) Toeplitz privacy amplification (`>= 320` bits) → Web Crypto `AES-256-GCM` | 160-node optical instrument, 3D Bloch sphere, photon beam & sliding Eve carriage, guided 2-stage QKD → AES messaging demo, live experiment & QBER displays |
| **Gen III** | **ENIGMA ∞** | Post-Quantum Cryptography (NIST FIPS 203 & 204) | Real standardized **ML-KEM-512/768/1024** & **ML-DSA-44/65/87** via `@noble/post-quantum`, 4-stage `ML-KEM → HKDF-SHA-256 → AES-256-GCM → ML-DSA` envelope with tamper-on-copy tests | 254-node workstation, Live Cipher Stream mode, 4 live displays, plus isolated Educational Math Playground (3D 5×5×3 integer lattice, polynomial rollers, Toy LWE, Voronoi-picked 26-socket patchbay) |

<details>
<summary><strong>View Individual Studio Renders (Gen 0 → Gen III)</strong></summary>

| Classic ENIGMA ZK | ENIGMA II |
| :---: | :---: |
| ![Classic ENIGMA ZK](docs/renders/enigma_zk_hero.png) | ![ENIGMA II](docs/renders/enigma_ii_hero.png) |

| ENIGMA Q | ENIGMA ∞ |
| :---: | :---: |
| ![ENIGMA Q](docs/renders/enigma_q_hero.png) | ![ENIGMA ∞](docs/renders/enigma_infinity_hero.png) |

</details>

---

## Cryptographic Honesty & Zero-Knowledge Posture

- **100% Client-Side, Zero Backend:** No API calls, no analytics, and zero `localStorage` / `sessionStorage` persistence of secrets or plaintext.
- **Zero-Knowledge `#v1.` Links (Classic ZK):** Ciphertext lives strictly in the URL hash fragment (`#v1.<base64url>`), which browsers never transmit to servers.
- **Real Standardized Primitives:**
  - `AES-256-GCM`, `PBKDF2-SHA256`, and `HKDF-SHA-256` run via native browser **Web Crypto API**.
  - `ML-KEM` (FIPS 203) and `ML-DSA` (FIPS 204) run genuinely on client hardware via **`@noble/post-quantum`** (`0.7.1`).
- **Explicit Educational Boundaries:** Non-entropy hardware controls (e.g., ENIGMA II rotors, ENIGMA Q manual 5-bit photon encoding, and ENIGMA ∞'s 3D lattice / Toy LWE / patchbay routing) are strictly isolated from standardized cryptographic key material and explicitly labeled in the UI and telemetry inspectors.

---

## Instrument Interface & Design System

The workstation HUD is engineered as a **machined anodized instrument interface** documented in [`DESIGN.md`](DESIGN.md) so the 3D hardware remains the primary focus:

- **Zero-Dependency Instrument Primitives (`src/components/ui/`):** Built around custom `InstrumentPanel`, `PanelSection`, `SegmentedControl`, `InstrumentButton`, `StatusLed`, and `TelemetryRow` components over matte obsidian surfaces (`#111318`) with tight concentric geometry (`8px / 4px / 3px`).
- **Dynamic Era Identity & Signal Accents:** A single-row top rail updates its active machine badge and accent tokens per generation — **Brass** (`#E2A43B`) for Classic ZK & ENIGMA II, **Cyan** (`#38C6D9`) for ENIGMA Q, and **Violet** (`#9D7BFF`) for ENIGMA ∞.
- **Typography & Tabular Telemetry:** Pairs `IBM Plex Sans` for instrument labels with `IBM Plex Mono` (`tabular-nums`) for rotor states, hex payloads, QBER percentages, and FIPS 203/204 byte counts.
- **3D-First Spatial Budget:** Camera presets live in a compact bottom-center strip, dense machines (`ENIGMA II`, `ENIGMA Q`, `ENIGMA ∞`) organize secondary workflows into tabs, right-side telemetry inspectors start closed, and **`\` (Backslash)** / **Clear View** toggles all panels across all four generations. Also honors OS `prefers-reduced-motion`.

---

## How Kiro Was Used (`.kiro/`)

This repository includes the complete `.kiro/` workspace used to architect, steer, and verify the project across all four generations:

- **Specs (`.kiro/specs/`):** Full `requirements.md`, `design.md`, and `tasks.md` suites for all four machines:
  - [`enigma-zk/`](.kiro/specs/enigma-zk/) · [`enigma-ii/`](.kiro/specs/enigma-ii/) · [`enigma-q/`](.kiro/specs/enigma-q/) · [`enigma-infinity/`](.kiro/specs/enigma-infinity/)
- **Steering (`.kiro/steering/`):** Architectural invariants and security guardrails:
  - [`3d-mesh-contract.md`](.kiro/steering/3d-mesh-contract.md)
  - [`architecture-and-stack.md`](.kiro/steering/architecture-and-stack.md)
  - [`blender-asset-pipeline.md`](.kiro/steering/blender-asset-pipeline.md)
  - [`zero-knowledge-security.md`](.kiro/steering/zero-knowledge-security.md)
- **Hooks (`.kiro/hooks/`):**
  - [`core-logic-vitest.json`](.kiro/hooks/core-logic-vitest.json) — runs Vitest unit tests automatically on core engine edits.
  - [`scene-typecheck-mesh-contract.json`](.kiro/hooks/scene-typecheck-mesh-contract.json) + [`verify-scene.mjs`](.kiro/hooks/scripts/verify-scene.mjs) — enforces TypeScript compilation and exact GLB mesh-contract parity.

---

## Quick Start

### Prerequisites
- Node.js `>= 20` and npm

### Install & Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:5173/` in a WebGL2-capable browser.

### Verify Everything (Scene Contract + 74 Unit Tests + Production Build)
```bash
npm run verify
```
Or run individual checks:
```bash
npm run verify:scene   # TypeScript check + 83-node baseline mesh contract
npm test               # Vitest (13 suites, 74 tests)
npm run build          # TypeScript project build + Vite production bundle
npm run preview        # Preview dist/ locally
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **App Framework** | React 19 (`<StrictMode>`), TypeScript 5.7 (`strict`), Vite 6, Tailwind CSS v4 |
| **UI & Design** | Custom zero-dep primitives (`src/components/ui/`), [`DESIGN.md`](DESIGN.md) tokens, `IBM Plex Sans` & `IBM Plex Mono`, `lucide-react` |
| **3D Engine** | Three.js `0.174`, `@react-three/fiber@9`, `@react-three/drei@10`, `@react-three/postprocessing@3`, local Draco WASM decoders (`public/draco/`) |
| **Cryptography** | Web Crypto API (`PBKDF2-SHA256`, `HKDF-SHA-256`, `AES-256-GCM`), `@noble/post-quantum@0.7.1` (FIPS 203 ML-KEM & FIPS 204 ML-DSA), `fflate` |
| **State & Audio** | Zustand 5 (independent per-machine stores), procedural Web Audio API synthesizer (`src/audio/foley.ts`) |
| **Verification** | Vitest 3 (`13` suites / `74` tests), automated `.kiro/hooks/` |

---

## Project Structure

```text
├── .kiro/                 # Kiro specs, steering docs, and verification hooks
├── docs/                  # Illustrated user guide, specifications, reports, and showcase renders
├── public/
│   ├── draco/             # Local Draco WASM decoders (zero CDN dependency)
│   └── models/            # 4 Draco-compressed runtime GLB models (~4.0 MB total)
├── src/
│   ├── audio/             # Procedural Web Audio foley synthesizer
│   ├── components/        # Machined instrument HUD, zero-dep UI primitives (ui/), panels & inspectors
│   ├── crypto/            # Zero-Knowledge link codec, AES-256-GCM cartridges, QKD→AES bridge
│   ├── enigma/            # Historical Enigma I/M3 cipher engine
│   ├── pqc/               # Standardized ML-KEM / ML-DSA envelope + Educational Math Playground
│   ├── quantum/           # Pure BB84 protocol, Bloch math, noise, Eve & Toeplitz PA engine
│   ├── scene/             # 4 interactive R3F machine rigs, mesh contracts, Verlet cables, displays
│   └── store/             # Isolated Zustand stores per generation
├── DESIGN.md              # Instrument HUD tokens, era accents, typography & layout specification
├── LICENSE                # MIT License
└── THIRD_PARTY_NOTICES.md # Third-party software and 3D hardware attributions
```

---

## Documentation & Licensing

- **Design System:** See [DESIGN.md](DESIGN.md) for the machined instrument HUD tokens, typography, and layout specification.
- **Specifications & Reports:** See [`docs/`](docs/) (starting with [`docs/SPEC.md`](docs/SPEC.md) and [`docs/ENIGMA_Family_Engineering_Playbook.md`](docs/ENIGMA_Family_Engineering_Playbook.md)).
- **License:** Released under the [MIT License](LICENSE).
- **Third-Party Notices:** See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for cryptographic library licenses and 3D asset attributions.
