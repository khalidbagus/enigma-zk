# Implementation Plan — ENIGMA Q (Generation II, `enigma_q`)

- Spec: #[[file:.kiro/specs/enigma-q/requirements.md]] · #[[file:.kiro/specs/enigma-q/design.md]]
- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §11, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Acceptance: `docs/reports/ENIGMA_Q_Phase_II_Acceptance_Report.md`. Phase I sources (local only): `assets-src/machines/enigma_q_phase1/`.

**Status:** Phase I and Phase II (II-A … II-F) are done and accepted. ENIGMA Q runs in the four-machine workstation at `x = +0.15`. `[x]` marks verified work; `[ ]` marks open gaps.

Verification (run one at a time): `npm run verify:scene`, `npm test`, `npm run build`.

---

## Phase I — Quantum Instrument Construction (done)

- [x] 1.1 Asset research across Sketchfab, BlenderKit, Poly Haven, CGTrader, TurboSquid, GrabCAD, and Open3DModel (`ENIGMA_Q_Asset_Research.md`); prefer original low-poly procedural parts; no purchases
  - _Req: 3.1_
- [x] 1.2 Deterministic Blender 5.2.3 builder `scripts/build_enigma_q.py` + clean-scene validator `scripts/validate_glb.py` + texture generator
  - _Req: 3.2, 3.3_
- [x] 1.3 Build the optical gantry, Alice, Bob, Eve carriage (bypass/intercept), 0.09–0.11 m Bloch Sphere, three quantum selectors, control deck, sifting register + 16-cell key buffer, QRNG chamber, lid architecture plate; blue accents; heritage intact; side wings to 0.3720 m width
  - _Req: 1.1–1.4, 2.1–2.9_
- [x] 1.4 Interaction Manifest + Optical Path Manifest: names, pivots, axes, 12 anchors; Phase II handover
  - _Req: 3.4_
- [x] 1.5 Validate: 1,161,340 B, 338 objects, 66,393 verts, 76,268 tris, 94 materials, 76 textures, 83/83 + 77/77; renders (hero, front, top, side, ZK vs Q, family)
  - _Req: 3.4, 3.5_

## Phase II-A — Audit (done)

- [x] 2.1 Audit the architecture, stores, scene pipeline, contracts, manifests, tests, audio, and camera system; propose the module plan, GLB strategy, BB84 math plan, state transitions, event-log design, UX plan, risks, and test strategy; approved with corrections (320-bit gate, `2p/3`, `--.-%`, sample exclusion, Toeplitz)

## Phase II-B — Pure BB84 Engine (done)

- [x] 3.1 `types.ts`, `random.ts` (CSPRNG + rejection sampling; seeded Mulberry32 for tests), `states.ts` (H/V/D/A, Bloch, math→model mapping)
  - _Req: 5.1, 6.1, 6.2, 14.5_
- [x] 3.2 `measurement.ts` (Born rule, collapse), `channel.ts` (Pauli I/X/Y/Z, `expectedPauliBb84Qber`), `eavesdropping.ts` (intercept-resend, bypass record)
  - _Req: 5.2, 5.3, 7.1, 7.2, 8.1, 8.2_
- [x] 3.3 `sifting.ts`, `parameterEstimation.ts` (ratio 0.25–0.35, min 4, exclusion, `insufficient_data`, 0.11 abort), `privacyAmplification.ts` (`h₂`, secret fraction, Toeplitz, 320-bit gate), `bb84.ts` (round, evaluation, experiment, events)
  - _Req: 9.1, 10.1–10.4, 11.1–11.3_
- [x] 3.4 `crypto/qkdBridge.ts`: `canUseQkdForAes256`, `runQkdAesDemo`, `verifyQkdAesTamperRejection`, `QKD_AES_DISCLAIMER`
  - _Req: 12.1–12.4_
- [x] 3.5 Tests: `bb84.test.ts` (10), `qkdBridge.test.ts` (2)
  - _Req: 22.1_

## Phase II-C — Hardware Integration (done)

- [x] 4.1 Hash-checked byte copy to `public/models/enigma_q.glb`; `useGLTF(url, '/draco/')` + preload
  - _Req: 4.1, 4.2_
- [x] 4.2 `quantumMeshContract.ts`: 160 names, exact classifier, ancestor resolver, validator (`quantumMeshContract.test.ts`, 3)
  - _Req: 4.3–4.5_
- [x] 4.3 `useQuantumStore.ts`: lifecycle, scenarios, manual playground, playback cursor, `runToken`, hardware + UX state (`useQuantumStore.test.ts`, 6)
  - _Req: 13.1–13.5_
- [x] 4.4 `QuantumRig.tsx`: StrictMode-safe material cloning; controls and axes per manifest; Eve carriage + switch + LED in sync; glass `depthWrite = false`; inherited keys, lamps, rotors, and 5-cable plugboard
  - _Req: 14.1–14.4, 8.3, 19.4_
- [x] 4.5 `BlochSphere.tsx`: math→model mapping, slerped vector, clickable H/V/D/A markers
  - _Req: 14.5_

## Phase II-D — Photon Animation & Displays (done)

- [x] 5.1 `PhotonAnimation.tsx`: event-driven direct and intercept routes via world-space anchors; basis/Eve/noise colors; detector LEDs from outcomes; refs only
  - _Req: 15.1–15.4_
- [x] 5.2 `QuantumIndicators.tsx`: independent key bits, sifting LEDs, detector LEDs, Eve LEDs, QRNG core, mode ticks, optical beams, lamps
  - _Req: 14.1, 19.3_
- [x] 5.3 `QuantumDisplays.tsx`: artwork-preserving `CanvasTexture` for both displays, `map` + `emissiveMap`, copied UV transform, `--.-%`, 0–50% bar (`quantumDisplays.test.ts`, 3)
  - _Req: 16.1–16.5_

## Phase II-E — UX & Guided Demonstrations (done)

- [x] 6.1 Camera presets `qHero`, `qGantry`, `qBloch`, `qControls`, `qInstruments`, `qTopDown`, `familyOverview`
  - _Req: 17.1, 17.2_
- [x] 6.2 Scenarios A–F (F = 2,048 rounds, configurable batch); two-stage QKD → AES flow with `HELLO` default and Stage 2 locked on abort
  - _Req: 18.1–18.3_
- [x] 6.3 `QuantumExperimentPanel`, `QuantumInspector`, `QuantumGuides` (12 concepts, hover-driven), HUD bar, Motion toggle, Q Inspector toggle
  - _Req: 20.1–20.3, 21.2_
- [x] 6.4 Keyboard: Auto types into AES plaintext with Backspace; Manual streams 5-bit photons; single cyan lamp readout labeled as visual
  - _Req: 19.1–19.3_
- [x] 6.5 Foley: photon emit/transit, detector click, Eve alert, sift confirm, key established, security abort
  - _Req: 21.1_

## Phase II-F — Acceptance (done)

- [x] 7.1 Tests green (40 at Q acceptance, 74 today across 13 files); build green; Chromium 1440×900 with all GLBs at HTTP 200, 0 console errors, 0 failed requests; Classic and ENIGMA II regressions pass
  - _Req: 21.3, 21.4, 22.1–22.3_

**Phase II gate:** ✅

---

## Phase III — Open Gaps

- [ ] 8.1 (Optional) Default the Motion toggle from `window.matchMedia('(prefers-reduced-motion: reduce)')` on first mount, keeping the manual toggle. Today reduced motion is manual only.
  - _Req: 21.2_
- [ ] 8.2 (Optional, ask first) Move the extracted QKD `keyBytes` out of Zustand state into a module-scope session vault with `zeroize` on reset, matching the ∞ pattern. Today `experiment.privacy.keyBytes` lives in store state. It is never persisted, logged, or shown, but it is reachable through `useQuantumStore.getState()`.
  - _Req: 12.2; `zero-knowledge-security.md` §5, §11_
- [ ] 8.3 (Optional) Assert in `bb84.test.ts` that `mathBlochToModelLocal` has determinant +1, so the mapping stays a proper rotation (see requirements 14.5).
