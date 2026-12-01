# Implementation Plan — ENIGMA Evolution Workstation (`enigma-zk`)

Hard deadline: **Friday, December 4, 2026, 2:00 PM PT** (Saturday, December 5, 05:00 WIB). Kiroween 2026, Resurrection category.

- Classic spec: #[[file:.kiro/specs/enigma-zk/requirements.md]] · #[[file:.kiro/specs/enigma-zk/design.md]]
- Source of truth (Classic): #[[file:docs/SPEC.md]]
- Family docs: `docs/ENIGMA_Family_Engineering_Playbook.md`, `docs/architecture/`, `docs/reports/`
- Implementation agents treat `.kiro/` as read-only unless the user explicitly asks.

**Status snapshot (post-cleanup, pre-submission):** The project has grown from the single Classic machine into a four-machine workstation: Classic ENIGMA ZK, ENIGMA II, ENIGMA Q, and ENIGMA ∞ (Phase 5, done). Current checks:

- `npm run verify:scene`: 0 TypeScript errors, 83/83 baseline mesh contract.
- `npm test`: 13/13 files, 74/74 tests.
- `npm run build`: clean, 2,231 modules.
- Live Chromium acceptance at 1440×900: all 4 GLBs return HTTP 200, 0 console errors, 0 failed requests.

Phases 1–4 still hold open Classic polish and security items. Phase 6 is the submission. `[x]` marks verified work. `[ ]` marks open gaps. Items marked **⚑ Decision** need the user's call before an agent changes code.

Legend: `_Req: x.y_` points to requirement *x*, criterion *y* in `requirements.md` (Classic only).

## Verification commands (PowerShell-safe, run one at a time)

```powershell
npm run verify:scene
npm test
npm run build
```

- `verify:scene` runs `node .kiro/hooks/scripts/verify-scene.mjs`: `npx --no-install tsc --noEmit -p tsconfig.app.json` plus the 83-name contract check.
- `npm test` runs `vitest run --pool=threads --no-file-parallelism`.
- Run them sequentially. On Windows, parallel runs contend for `.vite` / `tsbuildinfo` locks. `npm run verify` chains all three with `&&`, which Windows PowerShell 5.1 does not support.
- The root `tsconfig.json` is solution-style (`"files": []`), so a bare `npx tsc --noEmit` checks **zero files**. Always pass `-p tsconfig.app.json` (or run `npm run build`, which uses `tsc -b`).

---

## Phase 0 — Skeleton

- [x] 0.1 Scaffold Vite + React 19 + TypeScript (`strict: true`) with scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `test` (`vitest run`)
  - _Req: 24.1_
- [x] 0.2 Install three / R3F 9 / drei 10 / postprocessing / zustand 5 / fflate / lucide-react; Tailwind 4 via `@tailwindcss/vite`; Vitest 3
  - _Req: 24.3_
- [x] 0.3 `vitest.config.ts` with `environment: 'node'` and `include: ['src/**/*.test.ts']`
  - _Req: 24.2, 24.4_
- [x] 0.4 Directory layout per SPEC.md §2.2 (`audio`, `components`, `crypto`, `enigma`, `scene`, `store`, `public/models`, `public/draco`)

**Phase 0 gate:** ✅ tsc / vitest / build green.

---

## Phase 1 — Core Logic

- [x] 1.1 Enigma types, `ROTOR_SPECS` (I–V wiring and notches), private UKW-B, `ALPHABET`, `isLetter`, letter/index helpers
  - _Req: 9.1, 9.2, 9.8_
- [x] 1.2 `stepPositions` with double-stepping and `steppedRotors` flags
  - Verified by Vitest: `ADU → ADV → AEW → BFX`
  - _Req: 10.1–10.6_
- [x] 1.3 `encipherLetter`, `stepAndEncipher`, `encipherText`, `buildPlugboardMap`
  - Verified by Vitest: `AAAAA → BDZGO`, reciprocity, no self-map, plugboard symmetry
  - _Req: 9.3–9.7, 11.1_
- [x] 1.4 `validateMachineConfig` + `canonicalizeMachineKey`
  - Verified by Vitest: deterministic string, invalid configs rejected, order invariance
  - _Req: 1.1–1.8_
- [x] 1.5 Base64url codec, `parseHashPayload`, `inspectHashMetadata`, wire format `0x01 | salt | iv | ct+tag`
  - _Req: 5.1–5.7_
- [x] 1.6 `encryptSecret` / `decryptSecret`
  - PBKDF2-SHA256 × 250 000, non-extractable single-usage AES-GCM-256, AAD `v1|canonical`, 64 KiB cap, deflate level 6
  - Verified by Vitest: round-trips, key sensitivity, tamper, malformed and truncated input, size cap
  - _Req: 2.1–2.3, 3.1–3.5, 4.1–4.5, 6.5, 8.1_
- [ ] 1.7 Streaming inflate guard
  - Replace `inflateSync` + post-check in `decryptSecret` with the capped streaming `Inflate` from design §2.4. Keep the existing error message text.
  - **Acceptance (Vitest):** a payload encrypted with a known key whose plaintext deflates to more than 1 MiB of output rejects with `/1 MiB/`. All existing tests stay green.
  - _Req: 2.4, 2.5_
- [ ] 1.8 Harden test coverage (no new dependencies)
  - `zk.test.ts`:
    - one-bit flips in salt, IV, ciphertext body, and tag → `/Decryption failed/`
    - version byte `0x02` → `/Unsupported/`
    - exactly 65 536 B accepted
    - a multi-byte UTF-8 string just over the cap rejected
    - two encryptions produce different salt, IV, and hash
    - `JSON.stringify(telemetry)` contains neither plaintext nor passphrase
  - `engine.test.ts`:
    - `steppedRotors` flags for the `ADU` sequence
    - each wiring is a permutation
  - Add `FTZMG` (SPEC §8.1) only after confirming its exact settings with an independent simulator, and cite the source in the test comment.
  - **Acceptance:** `npx --no-install vitest run` is green.
  - _Req: 4.4, 5.7, 8.3, 10.6, 24.2_

**Phase 1 gate:** `npx --no-install vitest run` green; tsc clean.

---

## Phase 2 — 3D Rig & Procedural Machine

Follow #[[file:.kiro/steering/3d-mesh-contract.md]].

- [x] 2.1 `meshContract.ts`: `QWERTZ_ROWS`, `REQUIRED_MESH_NAMES` (83), `PLUG_COLORS`, `validateMeshContract` (DEV warning)
  - Verified by `verify-scene.mjs`: 83/83
  - _Req: 13.1, 13.3, 14.2_
- [x] 2.2 `ProceduralEnigma.tsx`: all 83 contract nodes, QWERTZ rows, metric scale, front +Z
  - _Req: 13.2, 13.5, 14.1_
- [x] 2.3 `EnigmaRig.tsx`
  - name-based bindings with per-node material clones and `toneMapped = false` on lamps
  - ancestor-walk raycasts
  - shortest-path rotor animation, key travel, lamp fade, socket cues
  - Suspense + ErrorBoundary procedural fallback
  - self-hosted Draco at `/draco/`
  - _Req: 13.4, 15.1, 15.3–15.6, 16.5, 17.1, 17.2, 17.4, 23.2, 23.3_
- [ ] 2.4 Enforce mesh-contract fallback
  - When `validateMeshContract(machineRoot).valid` is false for the GLB, switch `modelMode` to `'procedural'`. Log once, show no UI error, and lose no store state.
  - **Acceptance:** temporarily renaming one node in a copy of the GLB (local test only, not committed) makes the procedural machine render and prints one console warning.
  - _Req: 17.3_
- [ ] 2.5 Centralize motion constants in `meshContract.ts`
  - Export `ROTOR_STEP_RAD`, `KEY_TRAVEL_M`, `LAMP_EMISSIVE`, `LAMP_INTENSITY_ON`, `LAMP_INTENSITY_OFF`, and import them in `EnigmaRig.tsx` and `ProceduralEnigma.tsx`. Remove the duplicate private literals.
  - Values depend on **⚑ Decision D1**.
  - **Acceptance:** `grep` shows no `0.012`, `8.5`, or `#ffd055` motion literals left in `EnigmaRig.tsx`; `verify-scene.mjs` passes.
  - _Req: 15.3, 15.5_
- [x] 2.6 `PlugboardCables.tsx`: Verlet-rope tube cables anchored to `Socket_*` world positions, ≤ 5, distinct colors, generated at runtime (see **⚑ Decision D2**)
  - _Req: 16.1, 16.3, 16.4, 16.6_
- [x] 2.7 `EnigmaScene.tsx`
  - `dpr [1, 1.5]`, local Lightformer environment, `Bloom luminanceThreshold={1.0} mipmapBlur`
  - camera presets with damped tween, clamped OrbitControls
  - _Req: 15.7, 15.9, 23.1_
- [ ] 2.8 Self-host the drei `<Text>` font
  - Add a `.woff` font (open license, e.g. a typewriter or DIN-style face) under `public/fonts/`, export `UI_FONT_URL` from `meshContract.ts` (or a `scene/fonts.ts`), and pass `font={UI_FONT_URL}` to every `<Text>` in `EnigmaRig.tsx` and `ProceduralEnigma.tsx`.
  - **Acceptance:** with a hard reload, the DevTools Network tab (filter: `-domain:localhost`) shows **zero** requests to `cdn.jsdelivr.net` or any other origin.
  - _Req: 7.4_

**Phase 2 gate:** `node .kiro/hooks/scripts/verify-scene.mjs` exits 0; `npm run build` succeeds; zero cross-origin requests.

---

## Phase 3 — Audio, Store & HUD

- [x] 3.1 `foley.ts` singleton: lazy, resumable `AudioContext`, mute, all five SPEC sounds plus `playRejectClunk`, zero audio files
  - _Req: 18.1–18.5_
- [x] 3.2 `useEnigmaStore.ts`
  - full SPEC state and actions, no persist
  - `keyConfig` / `livePositions` separation
  - token-guarded key and lamp timers
  - replay timer with cancellation
  - `history.replaceState` for the hash
  - _Req: 7.5, 11.2–11.5, 12.1–12.6, 21.1, 21.4, 21.5, 22.1–22.3, 22.5_
- [ ] 3.3 Invalidate stale link and telemetry on key change
  - In `setRotorId`, `stepKeyPosition`, `setKeyPosition`, `clickPlugSocket`, `removePlugPair`, and `clearPlugboard`: in encrypt mode, set `generatedUrl = null`, `exceedsSoftUrlLimit = false`, and `telemetry = null`. Do not rewrite `telemetry.canonicalKey` onto old salt/IV/ciphertext. In decrypt mode, keep the header-only telemetry from `inspectHashMetadata`, recomputed for the new key.
  - **Acceptance:** encrypt → change a plug pair → the Encrypt panel no longer shows the old link, and the Inspector shows no ciphertext until you re-encrypt.
  - _Req: 11.7_
- [ ] 3.4 Block manual key input while replaying or processing
  - Early-return in the `App.tsx` keydown handler and in the `EnigmaRig` `Key_*` pointer handler when `isReplaying || isProcessing`. Keep `pressPhysicalKey` itself callable by the replay and burst loops.
  - **Acceptance:** during Auto-Type Replay, typing on the keyboard or clicking keys does not change `livePositions`.
  - _Req: 22.4_
- [ ] 3.5 Show a notice for the 6th plug pair
  - Add a transient `notice: string | null` to the store (auto-clears after about 2.5 s). Set it when `clickPlugSocket` refuses a 6th pair, and render it as a small glass toast in the HUD.
  - **Acceptance:** clicking a free socket with 5 pairs already patched shows "Plugboard supports at most 5 cables" and changes no state.
  - _Req: 11.6_
- [ ] 3.6 Make `ENV_DEMO_SECRET` obviously fake
  - Replace it with values such as `DATABASE_URL="postgres://demo:demo@localhost:5432/enigma_demo"`, `OPENAI_API_KEY="sk-DEMO-NOT-A-REAL-KEY-000000"`, `STRIPE_WEBHOOK_SECRET="whsec_DEMO_DO_NOT_USE_000000"`, `JWT_SIGNING_KEY="demo-only-resurrection-2026"`. Avoid the `_live_`, `prod`, and `db.internal` patterns.
  - **Acceptance:** the demo text contains no `live`, `prod`, or `internal` tokens; round-trip still works.
  - _Req: 20.2_
- [ ] 3.7 Harden the passphrase inputs
  - Add `autoComplete="off"`, `spellCheck={false}`, and `autoCapitalize="off"` to the passphrase fields in `EncryptPanel.tsx` and `DecryptPanel.tsx`. Show a one-line "add a passphrase for real secrets" hint when the passphrase is empty in Encrypt mode.
  - **Acceptance:** the browser does not offer to save the passphrase; the hint toggles with input.
  - Status: `type="password"` and `spellCheck={false}` are in place. `autoComplete="off"`, `autoCapitalize="off"`, and the hint are still missing.
  - _Req: 20.1_
- [x] 3.8 `Hud.tsx`: brand, mode toggle, camera presets, out-of-sync badge, mute, Inspector toggle
  - _Req: 12.5, 19.1–19.3_
- [x] 3.9 `EncryptPanel.tsx`: rotor selectors, textarea, `.env` demo, Encrypt & Copy, copy fallback, >8 000-char warning, Auto-Type Replay
  - _Req: 2.6, 5.8, 20.3–20.6_
- [x] 3.10 `DecryptPanel.tsx`: `#v1.` auto-detect and paste, dial guide, Unlock, exact auth-failure copy, `<pre>` output, copy
  - _Req: 6.1–6.4, 21.1–21.6_
- [x] 3.11 `ZkInspector.tsx`: live canonical key, KDF and cipher, salt, IV, sizes, height-capped ciphertext hex
  - _Req: 8.1–8.4_
- [x] 3.12 `App.tsx`: `hashchange` listener plus a global keydown that ignores form fields, modifiers, and repeats
  - _Req: 15.2, 21.5_

**Phase 3 gate:** tsc / vitest / build green; manual two-window round-trip succeeds.

---

## Phase 4 — Blender `.glb` Drop-In & Final Verification

- [x] 4.1 Self-hosted Draco decoder in `public/draco/` (`draco_decoder.js`, `.wasm`, `draco_wasm_wrapper.js`)
  - _Req: 17.4_
- [ ] 4.2 Validate the dropped-in `public/models/enigma_machine.glb`
  - Run `npm run dev` (user runs it) and confirm the console shows **no** `[EnigmaRig] Mesh contract incomplete` warning while the GLB is active.
  - Check the Blender checklist in the mesh-contract steering: rotor origins on the axle (no wobble), `A` upright at rotation 0, keys travel straight down, lamps light individually.
  - If any of this fails, fix it in Blender and re-export. The procedural fallback (task 2.4) keeps the demo safe in the meantime.
  - Evidence so far: the GLB (843,916 B, 83 contract nodes) ships and loads with HTTP 200 and 0 console errors in live Chromium acceptance. The user still needs to confirm that no warn-level contract message appears and to complete the visual checks.
  - _Req: 13.1–13.5, 17.2_
- [ ] 4.3 Tune PBR, lighting, and Bloom against the GLB
  - Only lit lamps bloom; rotor letters are readable in the `rotors` preset; key travel and lamp intensity match **⚑ Decision D1**.
  - _Req: 15.7, 15.9_
- [ ] 4.4 Security sweep and headers
  - Add `<meta name="referrer" content="no-referrer">` to `index.html` (still missing). Add the production CSP from design §9, and confirm `npm run preview` still loads all four GLBs, Draco WASM, `@noble/post-quantum`, and troika workers with no CSP violations in the console. If the CSP ends up in host headers (Phase 6.4), keep it identical.
  - Search `src/` excluding tests for `localStorage|sessionStorage|indexedDB|document\.cookie|dangerouslySetInnerHTML|innerHTML|URLSearchParams|exportKey|persist\(`: expect no hits. `Math.random` may appear only in `src/audio/foley.ts`. (Last sweep: clean.)
  - The Application tab is empty after exercising all four machines; the Network tab shows zero cross-origin requests (needs task 2.8).
  - _Req: 7.1–7.6_
- [ ] 4.5 Classic E2E pass (user runs `npm run preview`)
  1. Encrypt the demo `.env` with a plugboard and passphrase.
  2. Open the link in a private window.
  3. A wrong dial shows the exact failure copy and plays the clunk.
  4. The correct dial unlocks and plays the chime.
  5. Copy works.
  6. Auto-Type Replay runs.
  7. Sync/Reset restores the key position.
  - The demo video and submission moved to Phase 6.
  - _Req: 24.1–24.3_

---

## Phase 5 — Family Expansion: ENIGMA II, Q, ∞ (done)

This phase is a summary. Each machine now has its own spec with full requirements, design, and task tracking (including open gaps):

- ENIGMA II: #[[file:.kiro/specs/enigma-ii/tasks.md]]
- ENIGMA Q: #[[file:.kiro/specs/enigma-q/tasks.md]]
- ENIGMA ∞: #[[file:.kiro/specs/enigma-infinity/tasks.md]]

Track new per-machine work in those files. Keep this file for Classic items and the repository-wide submission (Phase 6).

Shared groundwork:

- [x] 5.1 Four-machine staging in `EnigmaScene.tsx`: `classic` −0.68, `enigma_ii` −0.30, `enigma_q` +0.15, `enigma_infinity` +0.67. `activeMachine` lives in `useEnigmaStore`, plus the machine switcher in the HUD and the family / per-machine camera presets (`CameraPreset` union).
- [x] 5.2 Global keyboard routing in `App.tsx` to the active machine (letters; Backspace for Q and ∞; Escape cancels a pending ∞ patch).
- [x] 5.3 Windows WebGL stability settings: `EffectComposer multisampling={0} enableNormalPass={false}`, `Environment resolution={256} frames={1}` with Lightformers, `ContactShadows frames={1} resolution={256}`.
- [x] 5.4 StrictMode-safe material cloning (`useEffect` clone, restore + dispose on cleanup) across all rigs and live `CanvasTexture` displays.
- [x] 5.5 Exact-name picking resolvers per contract (ancestor walk, regex/`Set`, no `startsWith`); `raycast={() => null}` on decorative lines and transient meshes.
- [x] 5.6 World-anchored `PlugboardCables` (machine X offset on the inner group only), reused by Classic, II, and Q.
- [x] 5.7 Procedural Web Audio foley extended to all four machines (no audio files).
- [x] 5.8 Classic polish: HDR `<Text>` + backlit halo active-lamp overlay, 3-stage cinematic decrypt animation, cable-to-cable collision, magnetic preview cable.

ENIGMA II (`enigma_ii`):

- [x] 5.10 `public/models/enigma_ii.glb` (1,044,332 B) derived from the Classic GLB in Blender 5.2.3 LTS: 14-round AES core, 4×4 GHASH matrix, removable key cartridge with insert/eject anchors, 2 OLED displays. Contract `enigmaIIMeshContract.ts`: 83 + 43 = 126 names (Vitest).
- [x] 5.11 `src/crypto/aesGcm.ts`: non-extractable 256-bit `generateKey` cartridge, per-key nonce uniqueness, 128-bit tag + AAD, `tamperLastByte()` rejection test (`aesGcm.test.ts`).
- [x] 5.12 `useEnigmaIIStore`, `EnigmaIIRig.tsx` (live ciphertext / tag `CanvasTexture` OLEDs), `EnigmaIIPanel.tsx`.

ENIGMA Q (`enigma_q`):

- [x] 5.20 `public/models/enigma_q.glb` (1,161,340 B). Contract `quantumMeshContract.ts`: 83 + 77 = 160 names (Vitest).
- [x] 5.21 Pure BB84 engine in `src/quantum/`: CSPRNG with rejection sampling (seeded Mulberry32 for tests), states `H/V/D/A`, Born rule, projective collapse, Pauli channel `0/5/15/25%`, Eve intercept-resend, sifting, Fisher-Yates estimation with an 11% abort, GF(2) Toeplitz privacy amplification with a ≥ 320-bit gate (`bb84.test.ts`).
- [x] 5.22 `src/crypto/qkdBridge.ts`: QKD → AES-256-GCM demo, locked on abort or insufficient bits, `QKD_AES_DISCLAIMER` (`qkdBridge.test.ts`).
- [x] 5.23 `useQuantumStore` (scenarios A–F, Auto/Manual modes, guided 2-stage flow with a `HELLO` default), `QuantumRig.tsx`, `BlochSphere.tsx`, `PhotonAnimation.tsx`, `QuantumDisplays.tsx` / `QuantumIndicators.tsx`, the moving Eve carriage, and the cyan cipher-shifted lamp readout. Panels: `QuantumExperimentPanel`, `QuantumInspector`, `QuantumGuides`. Acceptance: `docs/reports/ENIGMA_Q_Phase_II_Acceptance_Report.md`.

ENIGMA ∞ (`enigma_infinity`):

- [x] 5.30 `public/models/enigma_infinity.glb` (943,992 B, SHA-256 `a3957ddf…49bc` pinned in test). Contract `infinityMeshContract.ts`: 83 + 171 = 254 names (Vitest).
- [x] 5.31 `src/pqc/`: ML-KEM-512/768/1024 + ML-DSA-44/65/87 via `@noble/post-quantum@0.7.1`; 4-stage `ML-KEM → HKDF-SHA-256 → AES-256-GCM → ML-DSA` envelope with canonical binary AAD; tamper-on-copy; public-metadata-only telemetry; session vaults with `zeroize` (`pqc.test.ts`, KATs on fixed seeds).
- [x] 5.32 Educational playground in `src/pqc/playground/`: 5×5×3 lattice (75 nodes, 170 edges, canonical/sheared bases, draggable query point, noise offset), Toy LWE, `x⁴+1` polynomial rollers, 3-cable patchbay (`A–I → J–R → S–Z`) with the `INF_PATCHBAY_HITBOX` Voronoi plane, 2D companion matrix, and pending-patch cancellation (`playground.test.ts`).
- [x] 5.33 `useEnigmaInfinityStore` (scenarios A–G, live per-keystroke AES-GCM Cipher Stream mode, `0.5× / 1×` playback), `InfinityRig.tsx`, `LatticePlayground.tsx`, `InfinityPatchbay.tsx`, `InfinityPolynomialEngine.tsx`, `InfinityDisplays.tsx`, `InfinityIndicators.tsx`, `InfinityDataFlow.tsx`, 9 HUD-cleared camera presets. Reports: `docs/reports/ENIGMA_INFINITY_*`.

Repository cleanup:

- [x] 5.40 Docs moved under `docs/` (`SPEC.md`, playbook, `architecture/`, `reports/`, `renders/` with 5 Cycles renders, about 7.4 MB). Blender sources moved to gitignored `assets-src/` (`machines/`, `shared/`, `archive/`). `.gitignore` hardened. `THIRD_PARTY_NOTICES.md` added. `package.json` set to v1.0.0, MIT, with the `verify:scene` / `verify` scripts.

**Phase 5 gate:** ✅ `npm run verify:scene`, `npm test` (13 files / 74 tests), and `npm run build` green; live Chromium acceptance clean.

---

## Phase 6 — Submission

- [ ] 6.1 Root `README.md`
  - Hero image `docs/renders/enigma_family_lineup.png`, the Resurrection story across all four machines, a cryptographic honesty table (what is real crypto, what is simulation, what is toy math), quick-start commands, an architecture overview, a Kiro usage summary (specs, steering, hooks), and slots for the live demo and video links.
  - Follow `zero-knowledge-security.md` §9: no "military-grade", "unbreakable", or "FIPS-validated" claims.
- [ ] 6.2 Root `LICENSE` (MIT, matching `package.json`).
- [ ] 6.3 Git initialization and publishing
  - `git init`. Then `git status` must show `.kiro/` **tracked** and `assets-src/`, `dist/`, `node_modules/` ignored.
  - Total tracked size < 15 MB, and no file > 5 MB (largest expected: the four GLBs at about 1 MB each, plus renders in `docs/renders/`).
  - Recommended before the first public commit: task 3.6 (the demo `.env` text currently looks like real production secrets).
  - Create a clean initial commit and push to a public GitHub repository (the user confirms the remote).
- [ ] 6.4 (Optional) Deploy `dist/` to static hosting (Vercel / Netlify / Cloudflare Pages / GitHub Pages) for a live judge URL. HTTPS is required (Web Crypto needs a secure context). Ship the referrer policy and CSP from task 4.4.
- [ ] 6.5 (Optional) Record a < 3 min demo video showing all four machines end to end.
- [ ] 6.6 (Optional, ask first) Declare `@noble/hashes` in `package.json`. `src/pqc/envelope.ts` and `src/pqc/random.ts` import it, but it only arrives transitively through `@noble/post-quantum`.

---

## ⚑ Decisions Needed (do not change code until the user answers)

- **D1: Key travel and lamp intensity.** SPEC §5.2 says `Key_*` travel 8 mm and lamp `emissiveIntensity` 0 → 4.0 with emissive `#ffb84d`. The code uses 12 mm, 8.5, and `#ffd055` (rig clone), presumably tuned for looks. Options:
  - (a) restore the SPEC values exactly
  - (b) keep the tuned values and treat SPEC as superseded (the user updates `docs/SPEC.md`)
- **D2: Cable technique.** SPEC §5.4 says `CatmullRomCurve3` + `TubeGeometry`. The code uses a Verlet rope simulation with a custom tube geometry, which behaves more physically and settles over time. Options:
  - (a) keep Verlet and have the user update `docs/SPEC.md` §5.4
  - (b) rewrite to CatmullRom per SPEC
  - Context: the Verlet solver has since gained cable-to-cable collision and is reused by ENIGMA II and Q, so option (b) now touches three machines.
