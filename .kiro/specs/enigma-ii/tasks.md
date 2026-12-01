# Implementation Plan — ENIGMA II (Generation I, `enigma_ii`)

- Spec: #[[file:.kiro/specs/enigma-ii/requirements.md]] · #[[file:.kiro/specs/enigma-ii/design.md]]
- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §10, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Phase I sources (local only): `assets-src/machines/enigma_ii_phase1_r2/`. R1 archive: `assets-src/archive/enigma_ii_phase1/`.

**Status:** Phase I R2 and Phase II R2 are done and accepted. ENIGMA II runs in the four-machine workstation at `x = -0.30`. `[x]` marks verified work; `[ ]` marks open gaps.

Verification (run one at a time): `npm run verify:scene`, `npm test`, `npm run build`.

---

## Phase I R2 — Baseline-Inherited Blender Construction (done)

- [x] 1.1 Inspect the Classic GLB, reference renders, mesh contract, and R1 project; decide what to salvage
  - Salvaged only the R1 display, schematic, and nameplate textures. R1 geometry rejected and archived unchanged.
  - _Req: 1.1, 2.2, 2.4_
- [x] 1.2 Asset research for compact AES, selector, matrix, cartridge, display, connector, and switch parts (`ENIGMA_II_R2_Asset_Research.md`); build procedurally where nothing suitable is licensed
  - _Req: 2.1, 2.3_
- [x] 1.3 Build in `enigma_ii_phase1_r2/` from the imported baseline: 14-indicator AES row, 4×4 GHASH under smoked glass, compact cartridge + slot + LED, two OLED quads with `[0..1]` UVs, lid schematic + nameplate, restrained `II_Mat_*` gold palette
  - _Req: 1.1–1.10_
- [x] 1.4 Export and validate in a clean scene: 163 objects (160 meshes, 3 empties), 60,858 vertices, 76 materials, 1,044,332 B, Draco level 6; envelope `0.2800 × 0.4814 × 0.4493 m` (≤ 0.009% deviation)
  - _Req: 1.3, 3.3, 3.4_
- [x] 1.5 Deliverables: Master `.blend`, Static `.glb`, Interaction Manifest (83 inherited + 80 `II_*`), Phase I report, 4 renders + side-by-side comparison
  - _Req: 3.1, 3.2_

## Phase II R2 — Application Integration (done)

- [x] 2.1 Byte-for-byte copy to `public/models/enigma_ii.glb` with the dev server stopped; `useGLTF(url, '/draco/')` + `useGLTF.preload`
  - _Req: 4.1, 4.2_
- [x] 2.2 `enigmaIIMeshContract.ts`: 126 required names, exact regex/`Set` classifier, ancestor resolver, DEV validator
  - _Req: 4.3–4.5_
- [x] 2.3 `aesGcm.ts`: non-extractable CSPRNG cartridge, unique 96-bit IVs (`usedNonces`), 128-bit tag, AAD, bounds, `tamperLastByte`
  - Verified by `aesGcm.test.ts` (4 tests)
  - _Req: 6.1–6.7_
- [x] 2.4 `useEnigmaIIStore.ts`: cartridge lifecycle, AES (`aesSystemBoot` … `aesRoundReset`) and GHASH (`ghashActivate` … `ghashReset`) state machines, transport (`runEncrypt`, `runDecrypt`, `runTamperTest`, `replaySequence`, `pauseSequence`, `stepSequence`, `resetAll`), inherited hardware
  - _Req: 7.1–7.3, 8.1–8.3, 9.1, 11.1–11.4, 12.1_
- [x] 2.5 `EnigmaIIRig.tsx`: StrictMode-safe material cloning; 14 rounds, 16 cells + auth LED, cartridge slide between anchors, OLED `CanvasTexture`s, keys/lamps/rotors/sockets, world-anchored 5-cable plugboard
  - _Req: 7.4, 8.4, 9.2, 9.3, 10.1–10.3, 12.2, 12.3_
- [x] 2.6 Staging and cameras: equal scale, presets `overview`, `classic`, `enigmaII`, `rotors`, `plugboard`, `aesEngine`, `ghash`; Windows rendering settings kept
  - Originally staged at `±0.21` (two machines); now `ENIGMA_II_X = -0.30` in the four-machine layout.
  - _Req: 5.1–5.4_
- [x] 2.7 Foley: `playAesBoot`, `playAesRoundTick`, `playGhashConfirm`, `playCartridgeInsert`, `playAuthSuccess`, `playAuthReject` (mute-aware)
  - _Req: 13.1, 13.2_
- [x] 2.8 HUD: machine switcher, ENIGMA II preset bar, `EnigmaIIPanel.tsx`; `App.tsx` routes keys only when `activeMachine === 'enigma_ii'`
  - _Req: 12.4_
- [x] 2.9 Regression: Classic `zk.ts`, `engine.ts`, `#v1.` flow unchanged
  - _Req: 14.1–14.3_
- [x] 2.10 Acceptance: tsc 0 errors; Vitest green; build green; live Chromium shows both GLBs at HTTP 200, cartridge `LOCKED_READY`, `R14/14`, `GHASH 16/16 SUCCESS`, `VERIFIED` decrypt, tamper `REJECTED`, all 7 presets, Classic regression OK. Re-confirmed in the four-machine acceptance (0 console errors, 0 failed requests).
  - _Req: 15.1–15.3_

**Phase II gate:** ✅

---

## Phase III — Open Gaps

- [ ] 3.1 Add `src/store/useEnigmaIIStore.test.ts` (node environment, no new libraries)
  - Cover: insert → encrypt → decrypt `VERIFIED`; eject blocks decrypt (`REJECTED`); re-insert decrypts again; `rotateKeyCartridge` clears ciphertext; `runTamperTest` rejects and leaves `ciphertextWithTag` unchanged; `resetAll` clears timers and visual state.
  - Use fake timers for the AES/GHASH sequences.
  - _Req: 7.1–7.3, 11.2–11.4_
- [ ] 3.2 Fix the stale test title in `enigmaIIMeshContract.test.ts` ("41 ENIGMA II upgrade nodes"). The contract now requires 43 (`II_LID_SCHEMATIC_PLATE` and `II_LID_NAMEPLATE` were added after the Phase II report). Optionally assert `II_REQUIRED_MESH_NAMES.length === 126`.
  - _Req: 4.3_
- [ ] 3.3 (Optional) Copy `ENIGMA_II_R2_Phase_II_Acceptance_Report.md` into `docs/reports/`. Today it exists only in the gitignored `assets-src/`, so ENIGMA II has no acceptance evidence in the public repo, unlike Q and ∞.
- [ ] 3.4 (Optional) Honor the OS `prefers-reduced-motion` setting for the AES/GHASH sweeps, matching the manual Motion toggle that Q and ∞ already have.
