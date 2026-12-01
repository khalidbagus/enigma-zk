# ENIGMA ∞ — Integration Report (Four-Generation App)

## 1. Shared Showroom Staging (`src/scene/EnigmaScene.tsx`)

All four Enigma generations coexist across the interactive tabletop gallery:

| Machine ID | Name | Generation | Accent | World `X` Coordinate | Runtime GLB (`public/models/`) |
|---|---|---|---|---|---|
| `classic` | **ENIGMA ZK** | Original (WWII Mechanical + ZK) | Amber / Gold | `-0.68` | `enigma_machine.glb` |
| `enigma_ii` | **ENIGMA II** | Generation I (AES-256-GCM + GHASH) | Brass / Gold | `-0.30` | `enigma_ii.glb` |
| `enigma_q` | **ENIGMA Q** | Generation II (BB84 Quantum Key Dist.) | Cyan / Blue | `+0.15` | `enigma_q.glb` |
| `enigma_infinity` | **ENIGMA ∞** | Generation III (Post-Quantum Lab) | Violet | `+0.67` | `enigma_infinity.glb` |

---

## 2. Camera Presets & Pointer Isolation (`src/store/useEnigmaStore.ts`)

Added 9 ENIGMA ∞ camera presets while preserving all existing Classic, ENIGMA II, and ENIGMA Q presets plus widening `familyOverview` to span all four tabletop stations:

- `familyOverview`: 4-machine side-by-side comparison gallery.
- `infHero`: Hero 3/4 view framing keyboard, lattice chamber, poly rollers, gantry stations, and front telemetry console.
- `infLattice`: Lattice chamber & pedestal noise dial close-up.
- `infPoly`: 4-stage negacyclic polynomial engine rollers close-up.
- `infMatrix`: Matrix LED cells + `INF_MATRIX_DISPLAY` + Operation/Output monitor close-up.
- `infPatchbay`: Top-right 26-socket mathematical patchbay close-up.
- `infSignature`: Left control deck, KeyCapsule, Signature Stamp, `INF_SECRET_MATCH_LED`, and Recipient/Sender stations.
- `infTelemetry`: Front beveled `INF_FRONT_TELEMETRY_DISPLAY` console close-up.
- `infTopDown`: Overhead inspection of keyboard, patchbay, rotors, and displays.

`orbitControlsEnabled` automatically pauses `OrbitControls` rotation/pan while the user drags `INF_QUERY_POINT` inside the 3D Lattice Chamber, restoring camera control immediately on pointer release.

---

## 3. Input Routing, Audio & HUD Coexistence (`src/App.tsx`, `src/components/Hud.tsx`, `src/audio/foley.ts`)

- **Keyboard Isolation (`App.tsx`):** Global `A–Z` and `Backspace` listeners route strictly by `activeMachine`, ignoring keystrokes when typing inside form inputs or textareas.
- **Audio Continuity (`foley.ts`):** Extended the shared procedural Web Audio synthesizer with 9 Infinity sound profiles respecting the global mute toggle (`isMuted`).
- **HUD Layout (`Hud.tsx`):**
  - Top switcher pairs `Classic ZK`, `ENIGMA II`, `ENIGMA Q`, and `ENIGMA ∞` inside a `flex-wrap`-safe pill container for clean wrapping down to `390px` mobile viewports.
  - `Clear View` (`Panels`) collapse toggle hides the side drawer and inspector simultaneously so the full 3D machine remains unobstructed.
  - Bottom telemetry footer explicitly isolates per-machine status (`ENIGMA ∞ · Scenario F (COMPLETE)` and `MSG: <recovered>`) without leaking stale Classic/ENIGMA II cipher streams.
- **Legacy Non-Regression:** Verified intact `Classic ZK` rotor stepping + typing (`LIVE ROTORS: A A D`), `ENIGMA II` cartridge insertion + AES round stepping (`R1/14`), and `ENIGMA Q` BB84 batch execution (`64/64 rounds`, `46.9%` sifted, `0.00% QBER`).
