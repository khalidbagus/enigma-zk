# Implementation Plan — ENIGMA ∞ (Generation III, `enigma_infinity`)

- Spec: #[[file:.kiro/specs/enigma-infinity/requirements.md]] · #[[file:.kiro/specs/enigma-infinity/design.md]]
- Steering: `architecture-and-stack.md`, `zero-knowledge-security.md` §12–13, `3d-mesh-contract.md`, `blender-asset-pipeline.md`
- Docs: `docs/architecture/ENIGMA_INFINITY_*.md`, `docs/reports/ENIGMA_INFINITY_*.md`, `THIRD_PARTY_NOTICES.md`. Phase I sources (local only): `assets-src/machines/enigma_infinity_phase1/`.

**Status:** Phase I and Phase II (II-A … II-F) are done and accepted. ENIGMA ∞ runs in the four-machine workstation at `x = +0.67`. `[x]` marks verified work; `[ ]` marks open gaps.

Verification (run one at a time): `npm run verify:scene`, `npm test`, `npm run build`.

---

## Phase I — Workstation Construction (done)

- [x] 1.1 Baseline audit; reuse the Q pipeline techniques in new independent scripts (`build_enigma_infinity.py`, `generate_textures.ps1`, `validate_glb.py`)
  - _Req: 3.3_
- [x] 1.2 Online asset research and licensing (`ENIGMA_INFINITY_Asset_Research.md`); adopted Cherry MX keycap (MIT), MEH01 thumbwheel (MIT), involute gear (CC0-1.0); everything else procedural
  - _Req: 3.1_
- [x] 1.3 Build wings, computation gantry, 5×5×3 lattice, 4-roller polynomial engine with gears and read-head, matrix register, noise chamber + dial, key stations, capsule, signature stamp, guarded tamper switch, control deck, CNC rotor bay, modern QWERTY keyboard, top-right patchbay, front telemetry console, lid plates
  - _Req: 1.1–1.5, 2.1–2.12_
- [x] 1.4 20 deterministic PNG decals and display artwork with neutral idle values
  - _Req: 3.2_
- [x] 1.5 Five manifests: Interaction, Lattice, Data Path, Display, Animation
  - _Req: 3.3_
- [x] 1.6 Clean-scene validation (943,992 B, SHA-256 `A3957DDF…49BC`, 498 objects, 61,737 verts, 97,809 tris, 70 materials, 53 textures) and 11 renders including the four-machine family at true scale
  - _Req: 3.4, 3.5_

## Phase II-A — Audit (done)

- [x] 2.1 Repository, baseline tests, protected hashes, manifests, dependency evaluation (`@noble/post-quantum` pinned `0.7.1`), licensing, hardware and texture mapping

## Phase II-B — Pure Engines (done)

- [x] 3.1 `algorithms.ts`, `random.ts`, `types.ts`, `events.ts`
  - _Req: 5.1, 6.1, 7.1, 17.3_
- [x] 3.2 `kem.ts` (vault, keygen, encaps, decaps, constant-time agreement, implicit-rejection tamper, live letter)
  - _Req: 5.2–5.4, 7.3, 7.4_
- [x] 3.3 `signatures.ts` (vault, keygen, sign, verify with noble argument order)
  - _Req: 6.2_
- [x] 3.4 `envelope.ts` (canonical AAD, binary codec, HKDF, seal/open) and `messageDemo.ts` (four stages, tamper-on-copy, restore)
  - _Req: 8.1–8.6, 9.1–9.4_
- [x] 3.5 Playground: `lattice`, `vectors`, `modularArithmetic`, `polynomials`, `toyLwe`, `patchRouting`
  - _Req: 10.1, 11.2, 11.3, 11.5, 12.2, 12.3, 14.3_
- [x] 3.6 Tests: `pqc.test.ts` (17), `playground.test.ts` (7)
  - _Req: 20.1_

## Phase II-C — Asset & Interaction Integration (done)

- [x] 4.1 Byte copy to `public/models/enigma_infinity.glb`, hash pinned in `infinityMeshContract.test.ts`
  - _Req: 4.1, 4.2_
- [x] 4.2 `infinityMeshContract.ts`: 254 names, classifier, resolver, validator against the parsed GLB
  - _Req: 4.3, 4.4_
- [x] 4.3 `useEnigmaInfinityStore.ts` with opaque handles, `runToken`, invalidation, events
  - _Req: 7.3, 17.2–17.4_
- [x] 4.4 `InfinityRig.tsx`: StrictMode-safe materials; 4 mm modern keys + single violet lamp; CNC rotor detents with valid-operation gating; buttons; noise dial about local Z
  - _Req: 12.1, 13.1–13.4, 16.1, 16.2_
- [x] 4.5 `InfinityDisplays.tsx`: four artwork-preserving `CanvasTexture` displays
  - _Req: 15.1–15.4_

## Phase II-D — Mathematics & Animation (done)

- [x] 5.1 `LatticePlayground.tsx`: node selection, vector inspection, basis presets/shear, nearest marker, query drag with OrbitControls lock, dynamic edge buffer replacing baked edges
  - _Req: 11.1–11.6_
- [x] 5.2 Noise chamber particles and perturbation visualization
  - _Req: 12.1_
- [x] 5.3 `InfinityPolynomialEngine.tsx`: rollers + gears + sensors per stage; matrix register values
  - _Req: 12.3, 12.4, 13.7_
- [x] 5.4 `InfinityDataFlow.tsx` (public vs local routes), capsule latch + 24 mm travel, 18 mm stamp, tamper switch, `InfinityIndicators.tsx`
  - _Req: 13.5, 13.6, 16.2, 17.1_
- [x] 5.5 `InfinityPatchbay.tsx`: runtime hitbox, arched cables, preview, snapping, 3-cable limit, baked cables hidden and restored, pending cancel (Escape)
  - _Req: 14.1–14.4_

## Phase II-E — User Experience (done)

- [x] 6.1 `InfinityExperimentPanel`, `InfinityInspector` (standards refs, limitations, public metadata), `InfinityGuides` (hover concepts)
  - _Req: 18.3, 18.6_
- [x] 6.2 Scenarios A–G; four-stage demo from the main panel; `0.5× / 1×` playback; Live Cipher Stream mode
  - _Req: 8.7, 18.4, 18.5_
- [x] 6.3 Presets `infHero` … `infTopDown` + `familyOverview`; four-machine staging; HUD collapse; 390×844 check
  - _Req: 18.1, 18.2_
- [x] 6.4 Foley: modern key switch, encoder detent, lattice ping, noise burst, gear tick, capsule slide, signature stamp, verify chime, tamper reject; Motion toggle
  - _Req: 19.1_
- [x] 6.5 `THIRD_PARTY_NOTICES.md` with noble, Cherry MX, MEH01, involute gear, and baseline provenance
  - _Req: 19.3_

## Phase II-F — Acceptance (done)

- [x] 7.1 Sequential `npm test` (13 files / 74 tests) and `npm run build` (2,231 modules) green; Chromium 1440×900 and 390×844 with all four GLBs at HTTP 200, 0 console errors, 0 failed requests; earlier machines regress cleanly; reports in `docs/reports/`
  - _Req: 19.2, 20.1–20.3_

**Phase II gate:** ✅

---

## Phase III — Open Gaps

- [ ] 8.1 (Ask first) Declare `@noble/hashes` in `package.json`. `envelope.ts` and `random.ts` import `@noble/hashes/sha2.js`, but it arrives only transitively through `@noble/post-quantum`. Pin the version already in `package-lock.json`.
  - _Req: 19.3; `architecture-and-stack.md` stack table_
- [ ] 8.2 (Optional) Default the Motion toggle from `prefers-reduced-motion` on first mount.
  - _Req: 19.1_
- [ ] 8.3 (Optional) Record the measured per-operation crypto durations and draw-call counts from the acceptance run in `docs/reports/ENIGMA_INFINITY_Acceptance_Report.md`. This is the evidence for not adding a Web Worker.
  - _Req: 19.2_
